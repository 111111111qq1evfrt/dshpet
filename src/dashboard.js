const number = new Intl.NumberFormat('zh-CN')
const fields = [
  ['totalTokens', '合计'], ['inputTokens', '输入'], ['outputTokens', '输出'],
  ['cacheReadTokens', '缓存读'], ['cacheWriteTokens', '缓存写'], ['reasoningTokens', '推理'],
]

export const dashboardStyles = `
  #results { display: grid; gap: 14px; }
  .overview { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(215px, 100%), 1fr)); gap: 10px; }
  .hero, .budget-tile, .breakdown, .analytics {
    min-width: 0;
    border: 1px solid var(--pet-border);
    border-radius: 12px;
    padding: 12px 14px;
  }
  .hero {
    background: linear-gradient(150deg, var(--usage-wash), var(--pet-panel) 88%);
    border-color: var(--usage-line);
  }
  .hero-label, .budget-label { margin: 0; color: var(--pet-muted); font-size: 12px; font-weight: 600; }
  .hero strong, .budget-tile strong {
    display: block;
    margin-top: 5px;
    color: var(--pet-text);
    font-size: 24px;
    font-weight: 720;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .hero strong[data-empty], .budget-tile strong[data-empty] { font-size: 18px; }
  .hero-meta, .budget-meta { margin: 6px 0 0; color: var(--pet-muted); font-size: 12px; }
  progress { appearance: none; display: block; width: 100%; height: 6px; margin-top: 10px; border: 0; border-radius: 999px; overflow: hidden; }
  progress::-webkit-progress-bar { background: var(--usage-wash); }
  progress::-webkit-progress-value { background: var(--usage-accent); border-radius: 999px; }
  progress[data-over]::-webkit-progress-value { background: var(--usage-warning); }
  #budget-settings { margin-top: 7px; padding: 3px 0; background: transparent; border: 0; color: var(--usage-accent); font-size: 12px; }
  .breakdown h3 { margin: 0 0 9px; }
  #today { display: grid; grid-template-columns: repeat(auto-fit, minmax(76px, 1fr)); gap: 11px 8px; margin: 0; }
  #today div { padding: 0; border: 0; }
  #today dt { font-size: 11px; }
  #today dd { font-weight: 630; }
  #recent { margin: 0; color: var(--pet-muted); font-size: 12px; overflow-wrap: anywhere; }
  .analytics-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .analytics-title h3 { margin: 0; }
  .analytics-title > button { padding-block: 5px; font-size: 12px; }
  #usage-tabs { display: flex; gap: 4px; margin-top: 11px; padding: 4px; border-radius: 9px; background: var(--usage-wash); }
  #usage-tabs button { flex: 1; border: 0; padding: 6px 5px; border-radius: 6px; background: transparent; font-size: 12px; }
  #usage-tabs button[aria-pressed='true'] { background: var(--pet-panel); color: var(--usage-accent); font-weight: 650; }
  .chart-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; color: var(--pet-muted); font-size: 12px; }
  .chart-bar select { font-size: 12px; padding: 4px 6px; }
  #trend-chart { display: grid; min-height: 102px; grid-auto-flow: column; grid-auto-columns: minmax(3px, 1fr); align-items: stretch; gap: max(2px, min(6px, calc(45px / var(--columns, 7)))); margin: 10px 0 0; }
  .day-bar { display: grid; grid-template-rows: 76px 18px; min-width: 0; align-items: end; text-align: center; }
  .day-bar span { display: block; min-width: 2px; height: var(--height); border-radius: 3px 3px 0 0; background: var(--usage-accent); }
  .day-bar[data-partial] span { background: var(--usage-partial); }
  .day-bar[data-empty] span { background: var(--pet-border); }
  .day-bar small { color: var(--pet-muted); font-size: 10px; white-space: nowrap; }
  #series-chart summary { font-size: 12px; color: var(--pet-muted); }
  #series-chart details { padding: 6px 8px; margin: 6px 0 0; }
  .analytics .table { margin-top: 8px; }
  .analytics .table td:first-child { min-width: 88px; }
  .analytics tbody tr:nth-child(even) { background: var(--usage-wash); }
`

export const dashboardMarkup = `
  <div id="results" hidden>
    <div class="overview">
      <div class="hero">
        <p class="hero-label">今日总用量</p>
        <strong id="today-total">—</strong>
        <p class="hero-meta" id="today-meta"></p>
      </div>
      <div class="budget-tile">
        <p class="budget-label">今日预算</p>
        <strong id="budget-value">—</strong>
        <progress id="budget-progress" max="100" value="0" aria-label="今日预算使用比例" hidden></progress>
        <p class="budget-meta" id="budget-meta"></p>
        <button id="budget-settings" type="button">设置预算</button>
      </div>
    </div>
    <section class="breakdown" aria-label="今日用量构成">
      <h3>用量构成</h3>
      <dl id="today"></dl>
    </section>
    <p id="recent"></p>
    <section class="analytics" aria-label="历史分析">
      <div class="analytics-title"><h3>历史分析</h3><button id="export-usage" type="button">导出 CSV</button></div>
      <div id="usage-tabs" aria-label="统计视图">
        <button type="button" data-view="history" aria-pressed="true">趋势</button>
        <button type="button" data-view="models" aria-pressed="false">模型</button>
        <button type="button" data-view="sessions" aria-pressed="false">会话</button>
      </div>
      <div id="series-chart">
        <div class="chart-bar">
          <span id="trend-caption">Token 总量</span>
          <label><span class="sr-only">历史粒度</span><select id="period"><option value="daily">按天</option><option value="hourly">今日按小时</option></select></label>
        </div>
        <div id="trend-chart" role="img" aria-label="历史 Token 用量趋势"></div>
        <details><summary>查看用量明细</summary><div class="table" id="history"></div></details>
      </div>
      <div class="table" id="models" hidden></div>
      <div class="table" id="sessions" hidden></div>
    </section>
    <p class="muted">套餐额度 · DSH 未提供</p>
  </div>
`

export function budgetPosition(today, limit, failedSessions) {
  const used = today?.amounts.totalTokens ?? null
  if (limit === null || limit === undefined) return { state: 'unset' }
  if (used === null) return { state: 'unknown', limit }
  return {
    state: used >= limit ? 'reached' : 'active', used, limit,
    remaining: Math.max(0, limit - used),
    partial: today.reported.totalTokens < today.calls || failedSessions > 0,
  }
}

function csvCell(value) {
  let content = String(value ?? '')
  if (typeof value === 'string' && /^[\t\r\n ]*[=+\-@]/.test(content)) content = `'${content}`
  return `"${content.replaceAll('"', '""')}"`
}

export function usageCSV(rows, label) {
  const header = [label, ...fields.map(([, text]) => text), '调用次数', '总量覆盖调用数']
  const values = rows.map(row => [row.label, ...fields.map(([field]) => row.amounts[field]), row.calls, row.reported.totalTokens])
  return '\uFEFF' + [header, ...values].map(row => row.map(csvCell).join(',')).join('\r\n')
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function seriesFor(snapshot, mode, days) {
  const hourly = mode === 'hourly'
  const source = new Map((hourly ? snapshot.hourly : snapshot.daily).map(row => [row.label, row]))
  if (hourly) return Array.from({ length: 24 }, (_, hour) => {
    const label = `${String(hour).padStart(2, '0')}:00`
    return { label, short: label.slice(0, 2), row: source.get(label) }
  })
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(snapshot.generatedAt)
    date.setDate(date.getDate() - days + index + 1)
    const label = dateKey(date)
    return { label, short: `${date.getMonth() + 1}/${date.getDate()}`, row: source.get(label) }
  })
}

export function connectDashboard(root, openBudgetSettings) {
  const element = selector => root.querySelector(selector)
  const rank = rows => rows.slice().sort((left, right) =>
    (right.amounts.totalTokens ?? -1) - (left.amounts.totalTokens ?? -1))
  let data
  let budget
  let days = 7
  let view = 'history'

  function value(row, field) {
    const count = row.amounts[field]
    if (count === null) return '—'
    return number.format(count) + (row.reported[field] < row.calls ? '（部分）' : '')
  }

  function renderTable(selector, rows, label) {
    const container = element(selector)
    container.replaceChildren()
    if (!rows.length) {
      const empty = document.createElement('p')
      empty.className = 'muted'
      empty.textContent = '所选范围暂无用量记录。'
      container.append(empty)
      return
    }
    const table = document.createElement('table')
    table.setAttribute('aria-label', `${label}用量`)
    const columns = [fields[0], fields[1], fields[2]]
    const head = table.createTHead().insertRow()
    for (const title of [label, ...columns.map(([, text]) => text)]) {
      const cell = document.createElement('th')
      cell.scope = 'col'
      cell.textContent = title
      head.append(cell)
    }
    const body = table.createTBody()
    for (const row of rows) {
      const line = body.insertRow()
      line.insertCell().textContent = row.label
      for (const [field] of columns) line.insertCell().textContent = value(row, field)
    }
    container.append(table)
  }

  function displayed() {
    if (view === 'models') return { rows: rank(data.models), label: '模型' }
    if (view === 'sessions') return { rows: rank(data.sessions), label: '会话' }
    if (element('#period').value === 'hourly') return { rows: data.hourly, label: '时段' }
    return { rows: data.daily, label: '日期' }
  }

  function renderChart() {
    const chart = element('#trend-chart')
    const series = seriesFor(data, element('#period').value, days)
    const maximum = Math.max(1, ...series.map(entry => entry.row?.amounts.totalTokens ?? 0))
    const step = Math.ceil(series.length / 7)
    chart.style.setProperty('--columns', String(series.length))
    chart.replaceChildren(...series.map(({ label, short, row }, index) => {
      const bar = document.createElement('div')
      const total = row?.amounts.totalTokens ?? null
      bar.className = 'day-bar'
      bar.title = `${label} · ${row ? value(row, 'totalTokens') + ' Token' : '暂无用量'}`
      bar.toggleAttribute('data-empty', total === null)
      bar.toggleAttribute('data-partial', Boolean(row && row.reported.totalTokens < row.calls))
      const fill = document.createElement('span')
      fill.style.setProperty('--height', `${Math.max(4, ((total ?? 0) / maximum) * 100)}%`)
      const tick = document.createElement('small')
      if (index % step === 0 || index === series.length - 1) tick.textContent = short
      bar.append(fill, tick)
      return bar
    }))
    element('#trend-caption').textContent = series.some(entry => entry.row?.amounts.totalTokens != null)
      ? 'Token 总量' : '所选范围暂无趋势数据'
  }

  function renderView() {
    if (!data) return
    element('#series-chart').hidden = view !== 'history'
    element('#models').hidden = view !== 'models'
    element('#sessions').hidden = view !== 'sessions'
    const { rows, label } = displayed()
    if (view === 'history') renderChart()
    renderTable(`#${view}`, rows, label)
    element('#export-usage').disabled = rows.length === 0
  }

  function renderBudget() {
    const result = budgetPosition(data?.today, budget, data?.failedSessions)
    const label = element('#budget-value')
    const meta = element('#budget-meta')
    const progress = element('#budget-progress')
    const evaluated = result.state === 'active' || result.state === 'reached'
    label.toggleAttribute('data-empty', !evaluated)
    progress.hidden = !evaluated
    element('#budget-settings').textContent = result.state === 'unset' ? '设置预算' : '编辑预算'
    if (!evaluated) {
      label.textContent = result.state === 'unset' ? '未设置' : '等待用量'
      meta.textContent = result.state === 'unknown' ? `每日上限 ${number.format(result.limit)} Token` : ''
      return
    }
    label.textContent = result.state === 'reached' ? '已达预算' : `${result.partial ? '最多剩余' : '剩余'} ${number.format(result.remaining)}`
    progress.value = Math.min(100, (result.used / result.limit) * 100)
    progress.toggleAttribute('data-over', result.state === 'reached')
    meta.textContent = `${result.partial ? '已知用量' : '已用'} ${number.format(result.used)} / ${number.format(result.limit)} Token`
  }

  for (const tab of root.querySelectorAll('#usage-tabs button')) {
    tab.addEventListener('click', () => {
      view = tab.dataset.view
      for (const button of root.querySelectorAll('#usage-tabs button')) button.setAttribute('aria-pressed', String(button === tab))
      renderView()
    })
  }
  element('#period').addEventListener('change', renderView)
  element('#budget-settings').addEventListener('click', openBudgetSettings)
  element('#export-usage').addEventListener('click', () => {
    if (!data) return
    const { rows, label } = displayed()
    if (!rows.length) return
    const url = URL.createObjectURL(new Blob([usageCSV(rows, label)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `DSH-Token-${label}-${dateKey(new Date(data.generatedAt))}.csv`
    root.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  })

  return {
    setBudget(limit) {
      budget = limit
      renderBudget()
    },
    render(snapshot, range) {
      data = snapshot
      days = Number(range)
      const total = data.today.amounts.totalTokens
      const hero = element('#today-total')
      hero.textContent = total === null ? '暂无可用总量' : number.format(total)
      hero.toggleAttribute('data-empty', total === null)
      const incomplete = data.failedSessions > 0 || data.today.reported.totalTokens < data.today.calls
      element('#today-meta').textContent = data.today.calls === 0
        ? '今日暂无结算记录'
        : `${incomplete ? '已知用量 · ' : ''}${number.format(data.today.calls)} 次结算 · Token`
      const today = element('#today')
      today.replaceChildren(...fields.slice(1).map(([field, label]) => {
        const item = document.createElement('div')
        const term = document.createElement('dt')
        const description = document.createElement('dd')
        term.textContent = label
        description.textContent = value(data.today, field)
        item.append(term, description)
        return item
      }))
      element('#recent').textContent = data.recent
        ? `最近结算 ${data.recent.model ?? '未知模型'} · ${data.recent.totalTokens == null ? '总量未报告' : number.format(data.recent.totalTokens) + ' Token'} · ${new Date(data.recent.time).toLocaleString('zh-CN')}`
        : '所选范围暂无已结算用量。'
      renderBudget()
      renderView()
    },
  }
}
