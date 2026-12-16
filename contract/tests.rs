use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MuxedAddress as _},
    token::StellarAssetClient,
};

struct Fixture {
    env: Env,
    router: Address,
    asset: Address,
    merchant: Address,
    payer: Address,
}

impl Fixture {
    fn new() -> Self {
        let env = Env::default();
        env.ledger().set_timestamp(1_000);
        let asset = env
            .register_stellar_asset_contract_v2(Address::generate(&env))
            .address();
        let router = env.register(OrbitReceipts, (&asset,));
        let merchant = Address::generate(&env);
        let payer = Address::generate(&env);
        Self {
            env,
            router,
            asset,
            merchant,
            payer,
        }
    }

    fn client(&self) -> OrbitReceiptsClient<'_> {
        OrbitReceiptsClient::new(&self.env, &self.router)
    }

    fn reference(&self) -> String {
        String::from_str(&self.env, "Studio invoice")
    }

    fn create(&self, id: u64) -> Invoice {
        self.client()
            .create(&self.merchant, &id, &50, &self.reference())
    }

    fn route(&self, id: u64) -> MuxedAddress {
        MuxedAddress::new(self.router.clone(), id)
    }
}

#[test]
fn creates_distinct_routes_for_equal_amounts_and_checks_out_atomically() {
    let f = Fixture::new();
    f.env.mock_all_auths();
    let c = f.client();
    let token = token::TokenClient::new(&f.env, &f.asset);
    StellarAssetClient::new(&f.env, &f.asset).mint(&f.payer, &150);
    let first = f.create(42);
    f.create(u64::MAX);
    let route = f.route(u64::MAX);
    assert_eq!(route.address(), f.router);
    assert_eq!(route.id(), Some(u64::MAX));
    assert_ne!(route, f.route(42));
    assert_eq!(first.created_at, 1_000);
    f.env.ledger().set_timestamp(1_005);
    let receipt = c.pay(&f.payer, &route);
    assert_eq!(receipt.paid_at, Some(1_005));
    assert_eq!(receipt.payer, Some(f.payer.clone()));
    assert_eq!(c.get(&u64::MAX), receipt);
    assert_eq!(c.get(&42), first);
    assert_eq!(token.balance(&f.payer), 100);
    assert_eq!(token.balance(&f.merchant), 50);
    assert_eq!(token.balance(&f.router), 0);
    assert_eq!(c.try_pay(&f.payer, &route), Err(Ok(Error::AlreadyPaid)));
    assert_eq!(token.balance(&f.merchant), 50);
}

#[test]
fn rejects_invalid_invoice_data_and_duplicate_ids() {
    let f = Fixture::new();
    f.env.mock_all_auths();
    let c = f.client();
    assert_eq!(
        c.try_create(&f.merchant, &0, &1, &f.reference()),
        Err(Ok(Error::InvalidId))
    );
    for amount in [-1, 0, i128::MAX] {
        assert_eq!(
            c.try_create(&f.merchant, &1, &amount, &f.reference()),
            Err(Ok(Error::InvalidAmount))
        );
    }
    for reference in ["", "x".repeat(81).as_str()] {
        assert_eq!(
            c.try_create(&f.merchant, &1, &1, &String::from_str(&f.env, reference)),
            Err(Ok(Error::InvalidReference))
        );
    }
    let invoice = f.create(1);
    assert_eq!(
        c.try_create(&f.payer, &1, &1, &f.reference()),
        Err(Ok(Error::AlreadyExists))
    );
    assert_eq!(c.get(&1), invoice);
}

#[test]
fn rejects_wrong_route_missing_invoice_and_self_payment() {
    let f = Fixture::new();
    f.env.mock_all_auths();
    let c = f.client();
    f.create(42);
    let foreign = MuxedAddress::new(Address::generate(&f.env), 42);
    assert_eq!(c.try_pay(&f.payer, &foreign), Err(Ok(Error::WrongRoute)));
    assert_eq!(
        c.try_pay(&f.payer, &MuxedAddress::from(f.router.clone())),
        Err(Ok(Error::WrongRoute))
    );
    let missing = MuxedAddress::new(f.router.clone(), 43);
    assert_eq!(c.try_pay(&f.payer, &missing), Err(Ok(Error::NotFound)));
    assert_eq!(
        c.try_pay(&f.merchant, &f.route(42)),
        Err(Ok(Error::SelfPayment))
    );
}

#[test]
fn failed_transfer_rolls_back_paid_state() {
    let f = Fixture::new();
    f.env.mock_all_auths();
    let invoice = f.create(42);
    let c = f.client();
    assert!(c.try_pay(&f.payer, &f.route(42)).is_err());
    assert_eq!(c.get(&42), invoice);
    assert_eq!(
        token::TokenClient::new(&f.env, &f.asset).balance(&f.merchant),
        0
    );
}

#[test]
fn requires_merchant_and_payer_authorization() {
    let f = Fixture::new();
    let c = f.client();
    assert!(c.try_create(&f.merchant, &42, &50, &f.reference()).is_err());
    assert_eq!(c.try_get(&42), Err(Ok(Error::NotFound)));
    f.env.mock_all_auths();
    StellarAssetClient::new(&f.env, &f.asset).mint(&f.payer, &50);
    let invoice = f.create(42);
    let route = f.route(42);
    f.env.set_auths(&[]);
    assert!(c.try_pay(&f.payer, &route).is_err());
    assert_eq!(c.get(&42), invoice);
    assert_eq!(
        token::TokenClient::new(&f.env, &f.asset).balance(&f.payer),
        50
    );
}
