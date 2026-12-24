import assert from 'node:assert/strict'
import test from 'node:test'
import { createActivityChannel } from '../src/activity.js'
import { evaluateAlerts } from '../src/alerts.js'
import { validatePreferences } from '../src/preferences.js'

test('activity follows approval, tools and the terminal state across sessions', async () => {
  const activity = createActivityChannel()
  const controller = new AbortController()
  const read = activity.stream(controller.signal).getReader()
  const phase = async () => JSON.parse(new TextDecoder().decode((await read.read()).value)).phase

  assert.equal(await phase(), 'idle')
  activity.observe('a', { type: 'turn/start' })
  assert.equal(await phase(), 'working')
  activity.observe('a', { type: 'approval/asked' })
  activity.observe('b', { type: 'tool/call' })
  assert.equal(await phase(), 'waiting')
  activity.remove('a')
  assert.equal(await phase(), 'tool')
  activity.observe('b', { type: 'turn/end', data: { reason: { kind: 'error' } } })
  assert.equal(await phase(), 'failed')
  controller.abort()
  assert.equal((await read.read()).done, true)
})

test('budgets count by local period and only rearm below the limit with complete reads', () => {
  const preferences = validatePreferences({ thresholds: [20, 20], budget: { week: 30, month: 40 } })
  const snapshot = {
    generatedAt: new Date(2026, 11, 24, 12).getTime(),
    failedSessions: 0,
    daily: [
      { label: '2026-12-20', calls: 1, amounts: { totalTokens: 22 }, reported: { totalTokens: 1 } },
      { label: '2026-12-21', calls: 1, amounts: { totalTokens: 11 }, reported: { totalTokens: 1 } },
      { label: '2026-12-24', calls: 1, amounts: { totalTokens: 21 }, reported: { totalTokens: 1 } },
    ],
  }

  const initial = evaluateAlerts(snapshot, preferences, [])
  assert.deepEqual(initial.alerts.map(alert => [alert.period, alert.total]), [['day', 21], ['week', 32], ['month', 54]])
  assert.deepEqual(evaluateAlerts(snapshot, preferences, initial.triggered).alerts, [])
  const partial = evaluateAlerts({ ...snapshot, daily: [], failedSessions: 1 }, preferences, initial.triggered)
  assert.deepEqual(partial.triggered, initial.triggered)
  const lowered = evaluateAlerts({ ...snapshot, daily: [] }, preferences, initial.triggered)
  assert.deepEqual(lowered.triggered, [])
  assert.equal(evaluateAlerts(snapshot, preferences, lowered.triggered).alerts.length, 3)
})
