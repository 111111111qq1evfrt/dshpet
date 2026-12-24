import assert from 'node:assert/strict'
import test from 'node:test'
import { buildUsageSnapshot, collectSessionUsage } from '../src/usage.js'

const now = new Date(2026, 11, 24, 12).getTime()
const sample = {
  inputTokens: 10, outputTokens: 8, totalTokens: 23,
  cacheReadTokens: 5, cacheWriteTokens: 0, reasoningTokens: 3,
}

function message(time, usage, step = 1) {
  return {
    type: 'assistant/message', time,
    data: { turn: 1, step, usage, message: { source: { provider: 'deepseek', model: 'test-model' } } },
  }
}

test('a final sample replaces its attempt and a retry counts separately', () => {
  const attempt = {
    type: 'assistant/attempt', time: now - 500,
    data: { turn: 1, step: 1, stream: [{ type: 'chunk', chunk: { type: 'usage', usage: sample } }] },
  }
  const retry = { type: 'llm/retry-started', time: now - 300, data: { turn: 1, step: 1 } }
  const snapshot = {
    inheritedEventCount: 1,
    events: [message(now - 600, sample), attempt, retry, attempt, message(now - 100, sample)],
  }

  const records = collectSessionUsage(snapshot, 0, now)
  assert.deepEqual(records.map(record => record.totalTokens), [23, 23])
  assert.deepEqual(records.map(record => record.time), [now - 500, now - 100])
  assert.equal(records[1].inputTokens, 15)
  assert.equal(records[1].reasoningTokens, 3)
  assert.equal(records[1].model, 'test-model')
})

test('zero counters survive, absent fields stay absent and incomplete totals are not derived', () => {
  const snapshot = {
    inheritedEventCount: 0,
    events: [
      message(now - 400, { inputTokens: 0, outputTokens: 0, totalTokens: 0 }),
      message(now - 300, { inputTokens: 10, outputTokens: 2, cacheReadTokens: 4 }, 2),
      message(now - 200, { inputTokens: 10, outputTokens: 2, cacheReadTokens: 4, cacheWriteTokens: 1 }, 3),
      message(now - 100, { ...sample, reasoningTokens: 20, totalTokens: 1 }, 4),
    ],
  }

  const records = collectSessionUsage(snapshot, 0, now)
  assert.deepEqual(records.map(record => record.totalTokens), [0, null, 17, null])
  assert.deepEqual(records.map(record => record.inputTokens), [0, null, 15, 15])
  assert.deepEqual(records.map(record => record.reasoningTokens), [null, null, null, null])
})

test('snapshot reports partial coverage, excludes expired calls and tolerates one failed session', async () => {
  const expired = new Date(2026, 11, 17, 23, 59).getTime()
  const snapshot = {
    inheritedEventCount: 0,
    events: [
      message(expired, sample),
      message(now - 3000, sample, 2),
      message(now - 2000, { inputTokens: 1, outputTokens: 0 }, 3),
    ],
  }
  const query = {
    listSessions: async () => [{ header: { id: 'a' } }, { header: { id: 'b' } }],
    async readSession(id) {
      if (id === 'a') return snapshot
      throw new Error('unavailable')
    },
  }

  const data = await buildUsageSnapshot(query, 7, undefined, now)
  assert.equal(data.failedSessions, 1)
  assert.equal(data.today.calls, 2)
  assert.equal(data.today.amounts.totalTokens, 23)
  assert.equal(data.today.reported.totalTokens, 1)
  assert.equal(data.today.amounts.outputTokens, 8)
  assert.equal(data.today.reported.outputTokens, 2)
  assert.equal(data.recent.sessionId, 'a')
  assert.equal(data.recent.totalTokens, null)
  assert.deepEqual(data.daily.map(row => row.label), ['2026-12-24'])
  assert.deepEqual(data.hourly.map(row => row.label), ['11:00'])
  assert.equal(data.models[0].label, 'deepseek / test-model')
})
