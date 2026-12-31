import assert from 'node:assert/strict'
import test from 'node:test'
import { budgetPosition, trendTicks, usageCSV } from '../src/dashboard.js'

test('trend axes use round Token ticks and preserve an axis for all-zero data', () => {
  assert.deepEqual(trendTicks(283800000), [0, 100000000, 200000000, 300000000])
  assert.deepEqual(trendTicks(0), [0, 1, 2])
  assert.deepEqual(trendTicks(7), [0, 3, 6, 9])
})

test('a partial total gives an upper bound on remaining budget', () => {
  const today = { calls: 2, amounts: { totalTokens: 40 }, reported: { totalTokens: 1 } }
  assert.deepEqual(budgetPosition(today, 100, 0), {
    state: 'active', used: 40, limit: 100, remaining: 60, partial: true,
  })
  assert.deepEqual(budgetPosition(today, 40, 0), {
    state: 'reached', used: 40, limit: 40, remaining: 0, partial: true,
  })
  assert.deepEqual(budgetPosition({ amounts: { totalTokens: null } }, 100, 0), { state: 'unknown', limit: 100 })
})

test('CSV writes measured zero as a value and writes spreadsheet formulas as text', () => {
  const text = usageCSV([{
    label: '=1+1', amounts: { totalTokens: 0, inputTokens: 0, outputTokens: 0 },
    calls: 1, reported: { totalTokens: 1 },
  }], '模型')
  assert.ok(text.startsWith('\uFEFF'))
  assert.ok(text.includes('\r\n"\'=1+1","0","0","0","","","","1","1"'))
})
