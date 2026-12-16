import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatAmount, newInvoiceId, parseAmount, parseInvoiceId, validReference } from '../web/model'

test('converts decimal XLM to exact stroops and back without floating point', () => {
  for (const input of ['0.0000001', '12.5', '100', '922337203685.4775807']) {
    assert.equal(formatAmount(parseAmount(input)), input)
  }
  assert.equal(parseAmount(' 0012.5000 '), 125_000_000n)
  for (const invalid of ['0', '-1', '1e4', '1.00000001', '922337203685.4775808', '1,000', '']) {
    assert.throws(() => parseAmount(invalid))
  }
})

test('validates invoice IDs as full-range unsigned 64-bit integers', () => {
  assert.equal(parseInvoiceId('18446744073709551615'), 2n ** 64n - 1n)
  for (const invalid of ['0', '01', '-1', '1.5', '18446744073709551616']) {
    assert.throws(() => parseInvoiceId(invalid))
  }
  const ids = Array.from({ length: 16 }, () => newInvoiceId())
  assert.ok(ids.every(id => id > 0n && id < 2n ** 64n))
  assert.equal(new Set(ids).size, ids.length)
})

test('validates references using UTF-8 bytes rather than character counts', () => {
  assert.equal(validReference('  Orbit ✦  '), 'Orbit ✦')
  assert.equal(validReference('é'.repeat(40)).length, 40)
  assert.throws(() => validReference('é'.repeat(41)))
  assert.throws(() => validReference('  '))
})
