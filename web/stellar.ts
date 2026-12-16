import { Address, BASE_FEE, Contract, Keypair, Networks, TransactionBuilder, encodeMuxedContractAddress, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk'

export const contractId: string = import.meta.env.VITE_ORBIT_CONTRACT_ID || 'CAQ4FIBCO63W2D6ZZ4NSNM7NLLHLHNGJOXDXTXB25FXFQNE4MREMR3EM'
export const rpcUrl = 'https://soroban-testnet.stellar.org'
export const explorer = 'https://stellar.expert/explorer/testnet'
const server = new rpc.Server(rpcUrl, { timeout: 25_000 })
const contract = new Contract(contractId)
const address = (value: string) => new Address(value).toScVal()
const idValue = (id: bigint) => nativeToScVal(id, { type: 'u64' })

export type Invoice = {
  amount: bigint
  merchant: string
  reference: string
  created_at: bigint
  payer: string | null
  paid_at: bigint | null
  paid_ledger: number | null
}

export function routeFor(id: bigint) {
  return encodeMuxedContractAddress(contractId, String(id))
}

export async function fundDemo(): Promise<Keypair> {
  const account = Keypair.random()
  const response = await fetch(`https://friendbot.stellar.org/?addr=${account.publicKey()}`, { signal: AbortSignal.timeout(25_000) })
  if (!response.ok) throw new Error('Friendbot could not fund a demo account. Please try again in a moment.')
  await response.json()
  return account
}

async function invoke(signer: Keypair, method: string, ...args: xdr.ScVal[]) {
  const source = await server.getAccount(signer.publicKey())
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(contract.call(method, ...args)).setTimeout(90).build()
  const simulation = await server.simulateTransaction(tx)
  if (!rpc.Api.isSimulationSuccess(simulation)) throw new Error('Testnet rejected this operation. Check the invoice and the demo balance.')
  const prepared = rpc.assembleTransaction(tx, simulation).build()
  prepared.sign(signer)
  const sent = await server.sendTransaction(prepared)
  if (sent.status !== 'PENDING' && sent.status !== 'DUPLICATE') throw new Error('Testnet did not accept this transaction. Please retry.')
  const result = await server.pollTransaction(sent.hash, { attempts: 15 })
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS || !result.returnValue) {
    throw new Error(`The transaction was not confirmed in time or failed. Check Testnet for ${sent.hash} before retrying.`)
  }
  return { hash: sent.hash, invoice: scValToNative(result.returnValue) as Invoice }
}

export function createInvoice(signer: Keypair, id: bigint, amount: bigint, reference: string) {
  return invoke(signer, 'create', address(signer.publicKey()), idValue(id), nativeToScVal(amount, { type: 'i128' }), nativeToScVal(reference, { type: 'string' }))
}

export function payInvoice(signer: Keypair, id: bigint) {
  return invoke(signer, 'pay', address(signer.publicKey()), address(routeFor(id)))
}

export async function readInvoice(id: bigint): Promise<Invoice | null> {
  const key = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Invoice'), idValue(id)])
  try {
    const res = await server.getContractData(contractId, key, rpc.Durability.Persistent)
    if (res.val.type !== 'contractData') return null
    return scValToNative(res.val.value.val) as Invoice
  } catch (reason) {
    if (typeof reason === 'object' && reason !== null && 'code' in reason && reason.code === 404) return null
    throw reason
  }
}

export async function receiptHash(id: bigint, ledger: number): Promise<string | null> {
  const health = await server.getHealth()
  if (ledger < health.oldestLedger) return null
  const { events } = await server.getEvents({
    startLedger: ledger,
    endLedger: ledger + 1,
    filters: [{ type: 'contract', contractIds: [contractId], topics: [[xdr.ScVal.scvSymbol('paid').toXDR('base64'), idValue(id).toXDR('base64')]] }],
    limit: 5,
  })
  return events.find(event => event.ledger === ledger)?.txHash ?? null
}
