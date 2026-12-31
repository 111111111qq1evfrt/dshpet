import { createReadStream } from 'node:fs'
import { mkdir, opendir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const periods = ['day', 'week', 'month']
const rolloutName = /^rollout-.*-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i
const units = { K: 1000n, M: 1000000n, B: 1000000000n }
const count = value => Number.isSafeInteger(value) && value >= 0

export function parseBudget(value) {
  if (typeof value !== 'string') return null
  const text = value.normalize('NFKC').trim().toUpperCase()
  if (!text || text.length > 32) return null
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,9}))?\s*([KMB])?$/.exec(text)
  if (!match) return null
  const [, whole, decimals = '', unit] = match
  const divisor = 10n ** BigInt(decimals.length)
  const amount = BigInt(whole.replaceAll(',', '') + decimals) * (units[unit] ?? 1n)
  if (amount % divisor !== 0n) return null
  const total = amount / divisor
  return total > 0n && total <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(total) : null
}

function dateLabel(time) {
  const date = new Date(time)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value =>
    String(value).padStart(2, '0')).join('-')
}

function periodStarts(now, days) {
  const day = new Date(now)
  day.setHours(0, 0, 0, 0)
  const week = new Date(day)
  week.setDate(week.getDate() - (week.getDay() + 6) % 7)
  const month = new Date(day)
  month.setDate(1)
  const history = new Date(day)
  history.setDate(history.getDate() - days + 1)
  return { day: +day, week: +week, month: +month, history: +history }
}

function budgetDirectory(home) {
  return join(home, 'dshpet-usage')
}

async function readBudgets(home) {
  return Object.fromEntries(await Promise.all(periods.map(async period => {
    try {
      const budget = JSON.parse(await readFile(join(budgetDirectory(home), `${period}.json`), 'utf8'))
      if (budget !== null && (!count(budget) || budget === 0)) throw new Error(`本地 ${period} 预算格式有误。`)
      return [period, budget]
    } catch (error) {
      if (error.code === 'ENOENT') return [period, null]
      throw error
    }
  })))
}

export async function saveBudget(home, period, value) {
  if (!periods.includes(period)) throw new Error('预算周期只能是 day、week 或 month。')
  const amount = value === 'clear' ? null : parseBudget(value)
  if (amount === null && value !== 'clear') throw new Error('请输入正整数 Token，例如 500K、1.5M 或 2B。')
  const folder = budgetDirectory(home)
  await mkdir(folder, { recursive: true })
  const temporary = join(folder, `${period}-${randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(amount) + '\n', { flag: 'wx' })
  try {
    await rename(temporary, join(folder, `${period}.json`))
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  return readBudgets(home)
}

async function listRollouts(directory, paths, quality) {
  try {
    for await (const entry of await opendir(directory)) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) await listRollouts(path, paths, quality)
      else if (entry.isFile() && rolloutName.test(entry.name)) paths.push(path)
    }
  } catch (error) {
    if (error.code !== 'ENOENT') quality.unreadable += 1
  }
}

async function scanRollout(file, now, ranges, report, threadId) {
  const input = createReadStream(file.path)
  const lines = createInterface({ input, crlfDelay: Infinity })
  let readError
  lines.on('error', error => {
    readError = error
    lines.close()
  })
  let cumulative = 0
  let cumulativeCachedInput = 0
  let model = '未知模型'
  let sessionStart = -Infinity
  let turn
  const currentThread = file.id === threadId

  for await (const line of lines) {
    if (!line.includes('"token_count"') && !line.includes('"session_meta"') && !line.includes('"turn_context"')
      && !(currentThread && (line.includes('"task_started"') || line.includes('"task_complete"')
        || line.includes('"turn_aborted"')))) continue
    let record
    try { record = JSON.parse(line) } catch {
      if (line.includes('"token_count"')) report.quality.unreadable += 1
      continue
    }
    const { type, payload } = record
    if (!payload) continue
    const time = Date.parse(record.timestamp)
    if (type === 'session_meta' && sessionStart === -Infinity) {
      sessionStart = Date.parse(payload.timestamp) || time || -Infinity
    } else if (type === 'turn_context') {
      model = typeof payload.model === 'string' && payload.model ? payload.model : '未知模型'
    } else if (type === 'event_msg') {
      if (currentThread && payload.type === 'task_started') {
        turn = { id: payload.turn_id, tokens: 0, samples: 0 }
      } else if (currentThread && turn && payload.turn_id === turn.id
        && ['task_complete', 'turn_aborted'].includes(payload.type)) {
        if (payload.type === 'task_complete') {
          report.latestCompletedTurn = { totalTokens: turn.samples ? turn.tokens : null, completedAt: Number.isFinite(time) ? time : null }
        }
        turn = undefined
      } else if (payload.type === 'token_count') {
        const usage = payload.info?.total_token_usage
        const total = usage?.total_tokens
        if (!count(total)) continue
        const delta = total - cumulative
        cumulative = total
        const cachedInput = count(usage.cached_input_tokens) ? usage.cached_input_tokens : null
        const cachedDelta = cachedInput !== null && cumulativeCachedInput !== null
          ? cachedInput - cumulativeCachedInput
          : null
        cumulativeCachedInput = cachedInput
        if (delta < 0) {
          if (time >= ranges.begin) report.quality.counterResets += 1
          continue
        }
        if (!Number.isFinite(time) || time < sessionStart || time > now) continue
        if (currentThread) report.currentThreadTokens = (report.currentThreadTokens ?? 0) + delta
        if (turn && delta > 0) {
          turn.tokens += delta
          turn.samples += 1
        }
        if (time < ranges.begin) continue
        report.quality.samples += 1
        for (const period of periods) {
          if (time < ranges[period]) continue
          const row = report.periods[period]
          row.usedTokens += delta
          if (delta === 0 || row.cachedInputTokens === null) continue
          row.cachedInputTokens = count(cachedDelta) && cachedDelta <= delta
            ? row.cachedInputTokens + cachedDelta
            : null
        }
        if (delta > 0 && time >= ranges.history) {
          const day = dateLabel(time)
          report.history.set(day, (report.history.get(day) ?? 0) + delta)
          report.models.set(model, (report.models.get(model) ?? 0) + delta)
        }
      }
    }
  }
  if (readError) throw readError
}

function rows(map, key) {
  return Array.from(map, ([label, totalTokens]) => ({ [key]: label, totalTokens }))
}

export async function usageSummary(home, { days = 7, now = Date.now(), threadId = '' } = {}) {
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error('历史范围须为 1 到 90 天。')
  const ranges = periodStarts(now, days)
  ranges.begin = Math.min(...Object.values(ranges))
  const budgets = await readBudgets(home)
  const quality = { files: 0, unreadable: 0, counterResets: 0, samples: 0 }
  const paths = []
  const report = {
    scope: '本机 Codex 会话记录',
    generatedAt: now,
    periods: Object.fromEntries(periods.map(period => [period, {
      from: dateLabel(ranges[period]), usedTokens: 0, cachedInputTokens: 0, budget: budgets[period],
    }])),
    history: new Map(),
    models: new Map(),
    currentThreadTokens: null,
    latestCompletedTurn: null,
    quality,
  }
  await Promise.all(['sessions', 'archived_sessions'].map(folder => listRollouts(join(home, folder), paths, quality)))
  const unique = new Map()
  for (const path of paths) {
    try {
      const id = basename(path).match(rolloutName)[1].toLowerCase()
      const { mtimeMs, size } = await stat(path)
      if (mtimeMs < ranges.begin && id !== threadId.toLowerCase()) continue
      const previous = unique.get(id)
      if (!previous || size > previous.size || (size === previous.size && mtimeMs > previous.mtimeMs)) {
        unique.set(id, { id, path, size, mtimeMs })
      }
    } catch {
      quality.unreadable += 1
    }
  }
  const current = threadId.toLowerCase()
  for (const file of unique.values()) {
    quality.files += 1
    try {
      await scanRollout(file, now, ranges, report, current)
    } catch {
      quality.unreadable += 1
      if (file.id === current) report.currentThreadTokens = null
    }
  }
  for (const row of Object.values(report.periods)) {
    if (!quality.samples) {
      row.usedTokens = null
      row.cachedInputTokens = null
    }
    row.remainingTokens = row.budget === null || row.usedTokens === null ? null : Math.max(0, row.budget - row.usedTokens)
    row.overBudgetTokens = row.budget === null || row.usedTokens === null ? null : Math.max(0, row.usedTokens - row.budget)
  }
  report.history = rows(report.history, 'date').sort((a, b) => b.date.localeCompare(a.date))
  report.models = rows(report.models, 'model').sort((a, b) => b.totalTokens - a.totalTokens)
  return report
}

async function main([command = 'summary', first, second, ...rest]) {
  const home = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'))
  if (rest.length) throw new Error('请使用 summary [天数] 或 budget [day|week|month 数值|clear]。')
  if (command === 'summary' && second === undefined) {
    return usageSummary(home, { days: first === undefined ? 7 : Number(first), threadId: process.env.CODEX_THREAD_ID ?? '' })
  }
  if (command === 'budget' && first === undefined) return readBudgets(home)
  if (command === 'budget' && second !== undefined) return saveBudget(home, first, second)
  throw new Error('请使用 summary [天数] 或 budget [day|week|month 数值|clear]。')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(await main(process.argv.slice(2))))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
