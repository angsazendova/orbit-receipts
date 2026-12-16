import { expect, test } from '@playwright/test'
import { Address, rpc, scValToNative } from '@stellar/stellar-sdk'

test('creates equal invoices, pays the shared muxed checkout, and verifies the live receipt without console errors', async ({ page, browser }, info) => {
  const errors: string[] = []
  const watch = (tab: typeof page) => {
    tab.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    tab.on('pageerror', error => errors.push(error.message))
  }
  watch(page)
  await page.goto('/')
  await expect(page.getByText('STELLAR TESTNET', { exact: true })).toBeVisible()
  await page.getByLabel('Invoice reference').fill('Studio North · June retainer')
  await page.getByRole('button', { name: 'Create testnet invoice' }).click()
  await expect(page.getByText('AWAITING PAYMENT')).toBeVisible()
  const firstRoute = await page.locator('dd[title^=W]').getAttribute('title')
  expect(firstRoute && new Address(firstRoute).type).toBe('muxedContract')
  await page.getByLabel('Invoice reference').fill('Studio North · July retainer')
  await page.getByRole('button', { name: 'Create testnet invoice' }).click()
  await expect(page.locator('.ticket-label')).toHaveText('Studio North · July retainer')
  const route = await page.locator('dd[title^=W]').getAttribute('title')
  expect(route && new Address(route).type).toBe('muxedContract')
  expect(route).not.toBe(firstRoute)
  await expect(page.getByRole('button', { name: /Copy payment route/ }).locator('svg')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy checkout link' }).locator('svg')).toBeVisible()
  await page.getByRole('button', { name: 'Open checkout' }).click()
  const link = page.url()
  const id = new URL(link).searchParams.get('invoice')!
  expect(id).toMatch(/^\d+$/)

  const buyer = await browser.newPage()
  watch(buyer)
  try {
    await buyer.goto(link)
    await expect(buyer.getByText('AWAITING PAYMENT')).toBeVisible()
    await buyer.getByRole('button', { name: 'Pay 12.5 XLM' }).click()
    const verification = buyer.getByRole('link', { name: 'Verify payment transaction' })
    await expect(verification).toHaveAttribute('href', /^https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[a-f0-9]{64}$/)
    const href = (await verification.getAttribute('href'))!
    const hash = href.split('/').at(-1)!
    const server = new rpc.Server('https://soroban-testnet.stellar.org')
    const tx = await server.getTransaction(hash)
    expect(tx.status).toBe(rpc.Api.GetTransactionStatus.SUCCESS)
    if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error('Expected a successful Testnet transaction')
    const events = tx.events.contractEventsXdr.flat().map(event => {
      const { topics, data } = event.body.value
      return { topics: topics.map(scValToNative), data: scValToNative(data) }
    })
    const router = new URL((await buyer.getByRole('link', { name: 'View Testnet contract' }).getAttribute('href'))!).pathname.split('/').at(-1)
    const receipt = events.find(event => event.topics[0] === 'paid' && event.topics[1] === BigInt(id))
    expect(receipt?.data).toEqual({ amount: 125_000_000n, merchant: expect.stringMatching(/^G/), payer: expect.stringMatching(/^G/) })
    expect(events).toContainEqual({
      topics: ['transfer', receipt?.data.payer, router, 'native'],
      data: { amount: 125_000_000n, to_muxed_id: BigInt(id) },
    })
    expect(events).toContainEqual({
      topics: ['transfer', router, receipt?.data.merchant, 'native'],
      data: 125_000_000n,
    })
    await buyer.reload()
    await expect(verification).toHaveAttribute('href', href)
    await expect(buyer.getByTestId('paid-status')).toHaveText('● PAID')
    await expect(buyer.getByRole('button', { name: 'Pay 12.5 XLM' })).toHaveCount(0)
    await info.attach('testnet-evidence', { body: JSON.stringify({ id, route, hash, href, ledger: tx.ledger }), contentType: 'application/json' })
    console.log(`Testnet invoice ${id} | route ${route} | payment ${href} | ledger ${tx.ledger}`)
  } finally { await buyer.close() }

  await page.getByRole('button', { name: 'Merchant' }).click()
  await page.getByRole('button', { name: /June retainer/ }).click()
  await expect(page.getByText('AWAITING PAYMENT')).toBeVisible()
  expect(errors).toEqual([])
})

test('rejects an invalid invoice ID without a wallet or console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?invoice=18446744073709551616')
  await expect(page.getByRole('alert')).toHaveText('This invoice ID is not valid.')
  await expect(page.getByText('No invoice selected')).toBeVisible()
  expect(errors).toEqual([])
})
