function startOf(now, period) {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  if (period === 'week') date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  if (period === 'month') date.setDate(1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function evaluateAlerts(snapshot, preferences, previous) {
  const byPeriod = ['day', 'week', 'month'].map(period => {
    const firstDay = startOf(snapshot.generatedAt, period)
    const rows = snapshot.daily.filter(row => row.label >= firstDay)
    const total = rows.reduce((sum, row) => sum + (row.amounts.totalTokens ?? 0), 0)
    const complete = snapshot.failedSessions === 0 && rows.every(row =>
      row.reported.totalTokens === row.calls && row.amounts.totalTokens !== null)
    const rules = period === 'day' ? preferences.thresholds.map(limit => ({ kind: 'threshold', limit })) : []
    if (preferences.budget[period] !== null) rules.push({ kind: 'budget', limit: preferences.budget[period] })
    return { period, firstDay, total, complete, rules }
  })

  const triggered = []
  const alerts = []
  const past = new Set(previous)
  for (const { period, firstDay, total, complete, rules } of byPeriod) {
    for (const { kind, limit } of rules) {
      const key = `${kind}:${period}:${firstDay}:${limit}`
      if (total >= limit) {
        triggered.push(key)
        if (!past.has(key)) alerts.push({ kind, period, limit, total, complete })
      } else if (!complete && past.has(key)) {
        triggered.push(key)
      }
    }
  }
  return { triggered, alerts }
}
