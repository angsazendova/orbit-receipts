const STROOPS = 10_000_000n
const MAX_AMOUNT = (1n << 63n) - 1n
const MAX_ID = (1n << 64n) - 1n

export function parseAmount(value: string): bigint {
  const text = value.trim()
  if (!/^\d{1,12}(\.\d{1,7})?$/.test(text)) throw new Error('Enter an XLM amount with up to 7 decimal places.')
  const [whole, fraction = ''] = text.split('.')
  const amount = BigInt(whole) * STROOPS + BigInt(fraction.padEnd(7, '0'))
  if (amount <= 0n || amount > MAX_AMOUNT) throw new Error('Enter a positive XLM amount within the Stellar limit.')
  return amount
}

export function formatAmount(amount: bigint): string {
  const fractional = String(amount % STROOPS).padStart(7, '0').replace(/0+$/, '')
  return `${amount / STROOPS}${fractional ? '.' + fractional : ''}`
}

export function parseInvoiceId(value: string): bigint {
  if (!/^[1-9]\d{0,19}$/.test(value) || BigInt(value) > MAX_ID) throw new Error('This invoice ID is not valid.')
  return BigInt(value)
}

export function newInvoiceId(): bigint {
  let id = 0n
  while (id === 0n) id = crypto.getRandomValues(new BigUint64Array(1))[0]
  return id
}

export function validReference(value: string): string {
  const text = value.trim()
  if (!text || new TextEncoder().encode(text).length > 80) throw new Error('Enter a reference of 1–80 UTF-8 bytes.')
  return text
}

export function short(value: string): string {
  return value.length > 20 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value
}
