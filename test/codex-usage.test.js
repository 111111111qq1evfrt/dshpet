import assert from 'node:assert/strict'
import { appendFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { parseBudget, saveBudget, usageSummary } from '../codex/plugins/dshpet-codex/skills/dshpet-usage/scripts/usage.mjs'

test('counts cumulative Codex usage increments, removes archive duplicates and reports the completed turn', async t => {
  const home = await mkdtemp(join(tmpdir(), 'dshpet-codex-usage-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const sessions = join(home, 'sessions', '2026', '12', '24')
  const archives = join(home, 'archived_sessions')
  await Promise.all([mkdir(sessions, { recursive: true }), mkdir(archives)])
  const id = '81001234-1000-4000-8000-123456789abc'
  const filename = `rollout-2026-12-24T11-00-00-${id}.jsonl`
  const now = new Date(2026, 11, 24, 12).getTime()
  const iso = offset => new Date(now + offset).toISOString()
  const event = (offset, payload) => ({ type: 'event_msg', timestamp: iso(offset), payload })
  const tokens = (offset, total_tokens, cached_input_tokens) => event(offset, {
    type: 'token_count', info: { total_token_usage: { total_tokens, cached_input_tokens } },
  })
  const records = [
    { type: 'session_meta', timestamp: iso(-100000000), payload: { timestamp: iso(-100000000) } },
    tokens(-86400000, 100, 50),
    event(-4500, { type: 'task_started', turn_id: 'finished' }),
    { type: 'turn_context', timestamp: iso(-4000), payload: { model: 'Example test model' } },
    tokens(-3500, 130, 60),
    tokens(-3000, 130, 60),
    tokens(-2500, 145, 70),
    event(-2000, { type: 'task_complete', turn_id: 'finished' }),
    event(-1000, { type: 'task_started', turn_id: 'in-progress' }),
    tokens(-100, 160, 80),
  ].map(record => JSON.stringify(record)).join('\n') + '\n'
  await Promise.all([writeFile(join(sessions, filename), records), writeFile(join(archives, filename), records)])
  assert.equal(parseBudget('1.5M'), 1500000)
  assert.equal(parseBudget('0.0001K'), null)
  await saveBudget(home, 'day', '120')
  await saveBudget(home, 'month', '2M')
  const report = await usageSummary(home, { now, threadId: id })
  assert.equal(report.quality.files, 1)
  assert.equal(report.periods.day.usedTokens, 60)
  assert.equal(report.periods.day.cachedInputTokens, 30)
  assert.equal(report.periods.day.remainingTokens, 60)
  assert.equal(report.periods.month.usedTokens, 160)
  assert.equal(report.periods.month.cachedInputTokens, 80)
  assert.equal(report.periods.month.budget, 2000000)
  assert.equal(report.currentThreadTokens, 160)
  assert.equal(report.latestCompletedTurn.totalTokens, 45)
  await appendFile(join(sessions, filename), JSON.stringify(tokens(-50, 175)) + '\n')
  const partialCacheReport = await usageSummary(home, { now, threadId: id })
  assert.equal(partialCacheReport.periods.day.usedTokens, 75)
  assert.equal(partialCacheReport.periods.day.cachedInputTokens, null)
  assert.deepEqual(await saveBudget(home, 'day', 'clear'), { day: null, week: null, month: 2000000 })
})
