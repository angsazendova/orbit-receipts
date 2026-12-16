import './style.css'
import type { Keypair } from '@stellar/stellar-sdk'
import { formatAmount, newInvoiceId, parseAmount, parseInvoiceId, short, validReference } from './model'
import { contractId, createInvoice, explorer, fundDemo, payInvoice, readInvoice, receiptHash, routeFor, type Invoice } from './stellar'

const app = document.querySelector<HTMLDivElement>('#app')!
const linkTo = (id: bigint) => new URL(`?invoice=${id}`, location.href).href
const esc = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
const log: { id: bigint; invoice: Invoice }[] = []
let merchant: Keypair | undefined
let buyer: Keypair | undefined
let active: { id: bigint; invoice: Invoice; hash: string | null } | undefined
let busy = false
let status = ''
let error = ''
let reference = ''
let amount = '12.50'
let loadId = ''
let view: 'merchant' | 'checkout' = new URLSearchParams(location.search).has('invoice') ? 'checkout' : 'merchant'

const arrow = '<span aria-hidden="true">↗</span>'
const copyIcon = '<svg class="copy-icon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true" focusable="false"><rect x="5.5" y="5.5" width="8" height="8" rx="1.4"/><path d="M3.5 10.5h-.25a1.25 1.25 0 0 1-1.25-1.25v-6A1.25 1.25 0 0 1 3.25 2h6a1.25 1.25 0 0 1 1.25 1.25v.25"/></svg>'
const orbit = `<svg class="orbital" viewBox="0 0 420 225" aria-hidden="true">
  <defs><pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#d7ff75" opacity=".24"/></pattern><radialGradient id="glow"><stop stop-color="#5c7829" stop-opacity=".8"/><stop offset="1" stop-color="#25351c" stop-opacity="0"/></radialGradient></defs>
  <rect width="420" height="225" fill="url(#dots)"/><ellipse cx="248" cy="118" rx="163" ry="107" fill="url(#glow)"/>
  <g fill="none" transform="rotate(-22 232 113)" stroke="#b2d07a"><ellipse cx="232" cy="113" rx="157" ry="50" opacity=".35"/><ellipse cx="232" cy="113" rx="132" ry="43" opacity=".55"/><ellipse cx="232" cy="113" rx="103" ry="34" opacity=".65"/><ellipse cx="232" cy="113" rx="60" ry="20" opacity=".55"/><circle cx="389" cy="113" r="6" fill="#d7ff75"/><circle cx="100" cy="113" r="4" fill="#d7ff75"/><circle cx="232" cy="113" r="23" fill="#d7ff75" stroke="none"/></g>
  <g fill="#131b15" font-size="21" font-family="system-ui" font-weight="700"><text x="222" y="121">✦</text></g>
  <path d="M318 165h61m-19-9h38M62 53h72m-54 9h27" stroke="#a2b77a" opacity=".45" stroke-dasharray="2 5"/>
</svg>`

function render() {
  const invoice = active?.invoice
  const route = active && routeFor(active.id)
  const paid = Boolean(invoice?.paid_at)
  app.innerHTML = `
    <header class="shell top"><a href="./" class="brand"><img src="/orbit.svg" alt="" />Orbit<span>Receipts</span></a><span class="network"><i></i> STELLAR TESTNET</span></header>
    <main class="shell">
      <section class="hero">
        <div><div class="eyebrow"><span>✦</span> PAYMENT ROUTING / 01</div><h1>Every payment<br />finds its <em>orbit.</em></h1><p>Give every invoice a unique route. Match payments to the right job, then verify the receipt on Stellar.</p></div>
        ${orbit}<span class="hero-tag">CAP–84 <b> / </b> PROTOCOL 30</span>
      </section>
      <nav class="tabs" aria-label="Workspace"><button data-view="merchant" aria-pressed="${view === 'merchant'}" ${busy ? 'disabled' : ''}>01 <span>Merchant</span></button><button data-view="checkout" aria-pressed="${view === 'checkout'}" ${busy ? 'disabled' : ''}>02 <span>Checkout</span></button></nav>
      <div class="workspace">
        ${view === 'merchant' ? `<section class="panel">
          <div class="panel-kicker">01 / ISSUE</div><h2>Create an invoice</h2><p class="muted">Set the reference and amount, then share a checkout link.</p>
          <form id="create-form"><label for="reference">Invoice reference</label><input id="reference" name="reference" placeholder="e.g. Studio North · July retainer" value="${esc(reference)}" maxlength="80" required ${busy ? 'disabled' : ''} />
          <label for="amount">Amount</label><div class="money-input"><input id="amount" name="amount" value="${esc(amount)}" inputmode="decimal" required ${busy ? 'disabled' : ''} /><span>XLM</span></div>
          <button class="primary" ${busy ? 'disabled' : ''}>${busy ? 'Working on Testnet…' : 'Create testnet invoice'} <span aria-hidden="true">→</span></button></form>
          <p class="hint">No wallet extension needed. Your browser creates a disposable merchant account funded by Friendbot.</p>
          ${log.length ? `<div class="history"><h3>Session invoices</h3>${log.map(item => `<button class="history-row" data-invoice="${item.id}" ${busy ? 'disabled' : ''}><span>${esc(item.invoice.reference)}</span><span>${formatAmount(item.invoice.amount)} XLM →</span></button>`).join('')}</div>` : ''}
        </section>` : `<section class="panel">
          <div class="panel-kicker">02 / SETTLE</div><h2>Pay an invoice</h2><p class="muted">Open an invoice by ID. Checkout uses a separate, Friendbot-funded buyer and sends only test XLM.</p>
          <form id="open-form"><label for="invoice-id">Invoice ID</label><input id="invoice-id" name="invoiceId" inputmode="numeric" value="${esc(loadId)}" placeholder="Paste an invoice ID" maxlength="20" required ${busy ? 'disabled' : ''} /><button class="secondary" ${busy ? 'disabled' : ''}>Look up on Testnet <span aria-hidden="true">→</span></button></form>
          ${invoice && !paid ? `<button class="primary pay" id="pay" ${busy ? 'disabled' : ''}>${busy ? 'Working on Testnet…' : `Pay ${formatAmount(invoice.amount)} XLM`} <span aria-hidden="true">→</span></button>` : ''}
          <p class="hint">Testnet only. The disposable accounts are kept in memory; no private keys are displayed or stored by the app.</p>
        </section>`}
        <section class="panel receipt" aria-labelledby="receipt-title">
          <div class="panel-kicker">03 / VERIFY</div><h2 id="receipt-title">Invoice receipt</h2>
          ${active && invoice && route ? `<div class="ticket"><div class="ticket-header"><span class="ticket-label">${esc(invoice.reference)}</span><span class="badge ${paid ? 'paid' : 'pending'}" data-testid="paid-status">${paid ? '● PAID' : '○ AWAITING PAYMENT'}</span></div><div class="total">${formatAmount(invoice.amount)} <span>XLM</span></div><dl>
            <div><dt>Invoice ID</dt><dd>${active.id}</dd></div><div><dt>Payment route</dt><dd title="${route}"><button class="inline" id="copy-route" title="Copy payment route" aria-label="Copy payment route: ${short(route)}">${short(route)} ${copyIcon}</button></dd></div>
            <div><dt>Merchant</dt><dd><a href="${explorer}/account/${invoice.merchant}" target="_blank" rel="noreferrer">${short(invoice.merchant)} ${arrow}</a></dd></div>
            ${invoice.payer ? `<div><dt>Payer</dt><dd><a href="${explorer}/account/${invoice.payer}" target="_blank" rel="noreferrer">${short(invoice.payer)} ${arrow}</a></dd></div>` : ''}
            ${invoice.paid_ledger ? `<div><dt>Paid ledger</dt><dd>${invoice.paid_ledger}</dd></div>` : ''}
          </dl></div><div class="actions">
            ${paid ? (active.hash ? `<a class="text-link" href="${explorer}/tx/${active.hash}" target="_blank" rel="noreferrer">Verify payment transaction ${arrow}</a>` : `<a class="text-link" href="${explorer}/ledger/${invoice.paid_ledger}" target="_blank" rel="noreferrer">View paid ledger ${arrow}</a>`) :
              `<button class="secondary compact" id="copy-link" ${busy ? 'disabled' : ''}>Copy checkout link ${copyIcon}</button>${view === 'merchant' ? '<button class="text-link" id="open-checkout">Open checkout →</button>' : ''}`}
          </div><p class="hint">${paid ? 'Payment matched on-chain and forwarded to the merchant in one transaction.' : 'Use this checkout link; a raw token transfer will not update the invoice.'}</p>` :
            '<div class="placeholder"><span aria-hidden="true">✳</span><strong>No invoice selected</strong><p>Create or open an invoice to see its route and payment status.</p></div>'}
        </section>
      </div>
      <div class="notice ${error ? 'error' : ''}" role="${error ? 'alert' : 'status'}" aria-live="polite">${esc(error || status)}</div>
    </main>
    <footer class="shell"><span>ORBIT RECEIPTS <b>/</b> NO REAL FUNDS</span><a href="${explorer}/contract/${contractId}" target="_blank" rel="noreferrer">View Testnet contract ${arrow}</a></footer>`
}

async function run(message: string, action: () => Promise<void>) {
  if (busy) return
  busy = true
  status = message
  error = ''
  render()
  try { await action() } catch (reason) {
    status = ''
    error = reason instanceof Error ? reason.message : 'Something went wrong on Testnet.'
  } finally { busy = false; render() }
}

async function open(id: string) {
  const parsed = parseInvoiceId(id)
  const invoice = await readInvoice(parsed)
  if (!invoice) throw new Error('No invoice was found for this ID on Testnet.')
  active = { id: parsed, invoice, hash: null }
  if (invoice.paid_ledger !== null) {
    active.hash = await receiptHash(parsed, invoice.paid_ledger).catch(() => null)
  }
  loadId = id
  history.replaceState(null, '', linkTo(parsed))
  status = 'Invoice loaded from Stellar Testnet.'
}

app.addEventListener('submit', event => {
  event.preventDefault()
  const form = event.target as HTMLFormElement
  const data = new FormData(form)
  if (form.id === 'create-form') {
    reference = String(data.get('reference'))
    amount = String(data.get('amount'))
    void run('Preparing your merchant and confirming the invoice on Testnet…', async () => {
      const clean = validReference(reference)
      const value = parseAmount(amount)
      merchant ??= await fundDemo()
      const id = newInvoiceId()
      const { invoice } = await createInvoice(merchant, id, value, clean)
      active = { id, invoice, hash: null }
      log.unshift({ id, invoice })
      loadId = String(id)
      status = 'Invoice confirmed. Its checkout link is ready to share.'
    })
  } else if (form.id === 'open-form') {
    loadId = String(data.get('invoiceId'))
    void run('Looking up the invoice on Stellar Testnet…', () => open(loadId))
  }
})

app.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest('button')
  if (!button || busy) return
  if (button.dataset.view || button.id === 'open-checkout') {
    view = button.dataset.view === 'merchant' ? 'merchant' : 'checkout'
    if (view === 'checkout' && active) history.replaceState(null, '', linkTo(active.id))
    if (view === 'merchant') history.replaceState(null, '', location.pathname)
    error = status = ''
    render()
  } else if (button.dataset.invoice) {
    const id = button.dataset.invoice
    void run('Refreshing the invoice from Testnet…', () => open(id))
  } else if (button.id === 'pay' && active) {
    const id = active.id
    void run('Funding the demo buyer and broadcasting payment on Testnet…', async () => {
      buyer ??= await fundDemo()
      const { invoice, hash } = await payInvoice(buyer, id)
      active = { id, invoice, hash }
      status = 'Payment confirmed. The merchant received the exact invoice amount.'
    })
  } else if (active && (button.id === 'copy-link' || button.id === 'copy-route')) {
    const value = button.id === 'copy-link' ? linkTo(active.id) : routeFor(active.id)
    const isLink = button.id === 'copy-link'
    void navigator.clipboard.writeText(value).then(() => { status = isLink ? 'Checkout link copied.' : 'Checkout route copied.'; error = ''; render() },
      () => { error = 'Clipboard access was denied by the browser.'; render() })
  }
})

render()
const fromLink = new URLSearchParams(location.search).get('invoice')
if (fromLink !== null) {
  loadId = fromLink
  void run('Loading the shared invoice from Stellar Testnet…', () => open(fromLink))
}
