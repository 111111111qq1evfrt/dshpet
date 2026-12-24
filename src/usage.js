const fields = [
  'inputTokens', 'outputTokens', 'totalTokens',
  'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens',
]

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null
}

function localDate(timestamp) {
  const date = new Date(timestamp)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function modelOf(source) {
  return typeof source?.model === 'string' && source.model.trim()
    ? { model: source.model, provider: typeof source.provider === 'string' ? source.provider : null }
    : null
}

function usageOf(event) {
  if (event.data.usage != null) return event.data.usage
  const sample = event.data.stream?.findLast(record =>
    record.type === 'chunk' && record.chunk?.type === 'usage')
  return sample?.chunk.usage
}

function normalizeUsage(usage) {
  const uncached = count(usage.inputTokens)
  const outputTokens = count(usage.outputTokens)
  const cacheReadTokens = count(usage.cacheReadTokens)
  const cacheWriteTokens = count(usage.cacheWriteTokens)
  let reasoningTokens = count(usage.reasoningTokens)
  if (outputTokens !== null && reasoningTokens > outputTokens) reasoningTokens = null

  const knownPrompt = uncached === null ? null
    : count(uncached + (cacheReadTokens ?? 0) + (cacheWriteTokens ?? 0))
  const cachesComplete = cacheReadTokens !== null && cacheWriteTokens !== null
  let totalTokens = count(usage.totalTokens)
  let inputTokens = cachesComplete ? knownPrompt : null

  if (totalTokens !== null && outputTokens !== null) {
    const prompt = count(totalTokens - outputTokens)
    if (prompt === null || (knownPrompt !== null && prompt < knownPrompt)
      || (inputTokens !== null && prompt !== inputTokens)) {
      totalTokens = null
    } else {
      inputTokens = prompt
    }
  } else if (usage.totalTokens === undefined && inputTokens !== null && outputTokens !== null) {
    totalTokens = count(inputTokens + outputTokens)
  }

  return { inputTokens, outputTokens, totalTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens }
}

function trackCalls(onFinish) {
  const pending = new Map()

  function finish(key) {
    onFinish(pending.get(key))
    pending.delete(key)
  }

  function observe(event, route) {

    if (!['assistant/message', 'assistant/attempt', 'llm/retry-started'].includes(event.type)) return
    const { turn, step, message } = event.data
    if (!Number.isSafeInteger(turn) || !Number.isSafeInteger(step)) return
    const key = `${turn}:${step}`

    if (event.type === 'llm/retry-started') {
      finish(key)
      return
    }

    if (!pending.has(key)) pending.set(key, null)
    const sample = usageOf(event)
    if (!sample || !Number.isSafeInteger(event.time)) return
    const amounts = normalizeUsage(sample)
    if (fields.every(field => amounts[field] === null)) return
    const attribution = modelOf(message?.source) ?? route
    if (pending.get(key) === null) pending.delete(key)
    pending.set(key, { time: event.time, ...attribution, ...amounts })
  }

  return {
    observe,
    flush() {
      for (const key of pending.keys()) finish(key)
    },
  }
}

export function createTurnUsage() {
  let calls = 0
  let total = 0
  const tracker = trackCalls(record => {
    calls += 1
    total = total === null || record?.totalTokens == null ? null : count(total + record.totalTokens)
  })
  return {
    observe: tracker.observe,
    total() {
      tracker.flush()
      return calls ? total : null
    },
  }
}

export function collectSessionUsage(snapshot, start, end) {
  const records = []
  const tracker = trackCalls(record => {
    if (record && record.time >= start && record.time <= end) records.push(record)
  })
  let route = null
  for (const [index, event] of snapshot.events.entries()) {
    if (event.type === 'request/header') route = modelOf(event.data.header?.config)
    if (event.type === 'request/context') route = modelOf(event.data)
    if (index < snapshot.inheritedEventCount) continue
    tracker.observe(event, route)
  }
  tracker.flush()
  return records
}

function bucket() {
  return {
    calls: 0,
    amounts: Object.fromEntries(fields.map(field => [field, null])),
    reported: Object.fromEntries(fields.map(field => [field, 0])),
  }
}

function add(bucket, record) {
  bucket.calls += 1
  for (const field of fields) {
    if (record[field] === null) continue
    bucket.reported[field] += 1
    bucket.amounts[field] = bucket.amounts[field] === null && bucket.reported[field] > 1
      ? null
      : count((bucket.amounts[field] ?? 0) + record[field])
  }
}

function addGroup(groups, label, record) {
  if (!groups.has(label)) groups.set(label, bucket())
  add(groups.get(label), record)
}

function rows(groups) {
  return Array.from(groups, ([label, totals]) => ({ label, ...totals }))
}

export async function buildUsageSnapshot(sessionQuery, days, signal, now = Date.now()) {
  const today = localDate(now)
  const since = new Date(now)
  since.setHours(0, 0, 0, 0)
  since.setDate(since.getDate() - (days - 1))
  const daily = new Map()
  const hourly = new Map()
  const models = new Map()
  const sessions = new Map()
  const todayTotals = bucket()
  let recent = null
  let failedSessions = 0
  const listed = await sessionQuery.listSessions(signal)
  const sessionIds = new Set(listed.map(record => record.header.id))

  for (const sessionId of sessionIds) {
    signal?.throwIfAborted()
    let log
    try {
      log = await sessionQuery.readSession(sessionId)
    } catch {
      signal?.throwIfAborted()
      failedSessions += 1
      continue
    }
    signal?.throwIfAborted()

    for (const record of collectSessionUsage(log, since.getTime(), now)) {
      const date = localDate(record.time)
      addGroup(daily, date, record)
      if (date === today) {
        add(todayTotals, record)
        const hour = String(new Date(record.time).getHours()).padStart(2, '0')
        addGroup(hourly, `${hour}:00`, record)
      }
      const model = record.provider && record.model ? `${record.provider} / ${record.model}` : record.model
      addGroup(models, model ?? '未知模型', record)
      addGroup(sessions, sessionId, record)
      if (recent === null || record.time > recent.time) recent = { ...record, sessionId }
    }
  }

  return {
    generatedAt: now,
    sessionCount: sessionIds.size,
    failedSessions,
    today: todayTotals,
    recent,
    daily: rows(daily).sort((left, right) => right.label.localeCompare(left.label)),
    hourly: rows(hourly).sort((left, right) => left.label.localeCompare(right.label)),
    models: rows(models),
    sessions: rows(sessions),
  }
}
