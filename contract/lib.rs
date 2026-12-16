#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, symbol_short, token,
    Address, Env, MuxedAddress, String,
};

const RETAIN_LEDGERS: u32 = 518_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub merchant: Address,
    pub amount: i128,
    pub reference: String,
    pub created_at: u64,
    pub payer: Option<Address>,
    pub paid_at: Option<u64>,
    pub paid_ledger: Option<u32>,
}

#[contracttype]
enum Key {
    Invoice(u64),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    InvalidId = 1,
    InvalidAmount = 2,
    InvalidReference = 3,
    AlreadyExists = 4,
    NotFound = 5,
    AlreadyPaid = 6,
    WrongRoute = 7,
    SelfPayment = 8,
}

#[contractevent(topics = ["paid"])]
pub struct Paid {
    #[topic]
    pub id: u64,
    pub payer: Address,
    pub merchant: Address,
    pub amount: i128,
}

#[contract]
pub struct OrbitReceipts;

#[contractimpl]
impl OrbitReceipts {
    pub fn __constructor(env: Env, asset: Address) {
        env.storage()
            .instance()
            .set(&symbol_short!("asset"), &asset);
        env.storage()
            .instance()
            .extend_ttl(RETAIN_LEDGERS / 2, RETAIN_LEDGERS);
    }

    pub fn create(
        env: Env,
        merchant: Address,
        id: u64,
        amount: i128,
        reference: String,
    ) -> Result<Invoice, Error> {
        if id == 0 {
            return Err(Error::InvalidId);
        }
        if amount <= 0 || amount > i64::MAX as i128 {
            return Err(Error::InvalidAmount);
        }
        if reference.is_empty() || reference.len() > 80 {
            return Err(Error::InvalidReference);
        }
        merchant.require_auth();
        let key = Key::Invoice(id);
        if env.storage().persistent().has(&key) {
            return Err(Error::AlreadyExists);
        }
        let invoice = Invoice {
            merchant,
            amount,
            reference,
            created_at: env.ledger().timestamp(),
            payer: None,
            paid_at: None,
            paid_ledger: None,
        };
        Self::save(&env, &key, &invoice);
        Ok(invoice)
    }

    pub fn get(env: Env, id: u64) -> Result<Invoice, Error> {
        env.storage()
            .persistent()
            .get(&Key::Invoice(id))
            .ok_or(Error::NotFound)
    }

    pub fn asset(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&symbol_short!("asset"))
            .unwrap()
    }

    pub fn pay(env: Env, payer: Address, route: MuxedAddress) -> Result<Invoice, Error> {
        let router = env.current_contract_address();
        if route.address() != router {
            return Err(Error::WrongRoute);
        }
        let id = route.id().ok_or(Error::WrongRoute)?;
        let mut invoice = Self::get(env.clone(), id)?;
        if invoice.paid_at.is_some() {
            return Err(Error::AlreadyPaid);
        }
        if payer == invoice.merchant || payer == router {
            return Err(Error::SelfPayment);
        }
        payer.require_auth();
        invoice.paid_at = Some(env.ledger().timestamp());
        invoice.paid_ledger = Some(env.ledger().sequence());
        invoice.payer = Some(payer.clone());
        Self::save(&env, &Key::Invoice(id), &invoice);
        let asset = token::TokenClient::new(&env, &Self::asset(env.clone()));
        asset.transfer(&payer, route, &invoice.amount);
        asset.transfer(&router, &invoice.merchant, &invoice.amount);
        Paid {
            id,
            payer,
            merchant: invoice.merchant.clone(),
            amount: invoice.amount,
        }
        .publish(&env);
        Ok(invoice)
    }

    fn save(env: &Env, key: &Key, invoice: &Invoice) {
        env.storage().persistent().set(key, invoice);
        env.storage()
            .persistent()
            .extend_ttl(key, RETAIN_LEDGERS / 2, RETAIN_LEDGERS);
        env.storage()
            .instance()
            .extend_ttl(RETAIN_LEDGERS / 2, RETAIN_LEDGERS);
    }
}

#[cfg(test)]
mod tests;
