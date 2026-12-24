import assert from 'node:assert/strict'
import test from 'node:test'
import { parseTokenAmount, tokenInput } from '../src/token-amount.js'

test('accepts compact, grouped and full-width Token budgets', () => {
  assert.equal(parseTokenAmount('500k'), 500000)
  assert.equal(parseTokenAmount('1.5 M'), 1500000)
  assert.equal(parseTokenAmount('２Ｂ'), 2000000000)
  assert.equal(parseTokenAmount('1,235K'), 1235000)
  assert.equal(parseTokenAmount('0.002K'), 2)
  assert.equal(parseTokenAmount('1,500'), 1500)
})

test('rejects fractional Tokens, unsupported units and unsafe integer magnitudes', () => {
  for (const invalid of ['0', '0.0001K', '1.5', '-2M', '1r', '1e9', '1,2K', '9007199254740992', '1.2345678901M', '', null]) {
    assert.equal(parseTokenAmount(invalid), null)
  }
  assert.equal(parseTokenAmount('9007199254740991'), Number.MAX_SAFE_INTEGER)
})

test('editing an existing amount round-trips without rounding the stored budget', () => {
  assert.equal(tokenInput(500000), '500K')
  assert.equal(tokenInput(1500000), '1.5M')
  assert.equal(tokenInput(2000000000), '2B')
  for (const value of [400, 1001, 1000001, 2498135, 2500000123, Number.MAX_SAFE_INTEGER]) {
    assert.equal(parseTokenAmount(tokenInput(value)), value)
  }
})
