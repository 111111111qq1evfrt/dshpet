import { formatTokenAmount } from './token-amount.js'

const number = new Intl.NumberFormat('zh-CN')
const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })
const chartColors = ['#5876de', '#168775', '#aa62c1', '#aa6e19', '#cc5378', '#367eb2', '#798597']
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
  .chart-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 12px; color: var(--pet-muted); font-size: 12px; }
  #trend-caption { flex: 1 0 90px; margin: 0; }
  .chart-bar select { font-size: 12px; padding: 4px 6px; }
  #trend-chart { display: grid; grid-template-columns: minmax(32px, auto) minmax(0, 1fr); gap: 5px 10px; margin-top: 12px; }
  .trend-scale { position: relative; }
  .trend-scale, .trend-ticks { color: var(--pet-muted); font-size: 10px; font-variant-numeric: tabular-nums; }
  .trend-scale span { position: absolute; right: 0; transform: translateY(50%); white-space: nowrap; }
  .trend-plot { position: relative; height: 132px; margin-inline: 5px; }
  .trend-gridline { position: absolute; left: 0; right: 0; border-top: 1px solid var(--pet-border); opacity: .65; pointer-events: none; }
  .trend-series { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); }
  .trend-slot { position: relative; min-width: 0; }
  .trend-segment { position: absolute; inset: 0 -50% 0 50%; width: 100%; background: var(--usage-accent); pointer-events: none; }
  .trend-mark { position: absolute; z-index: 1; left: 50%; bottom: var(--height); width: min(6px, 100%); height: 6px; border-radius: 50%; background: var(--usage-accent); transform: translate(-50%, 50%); }
  .trend-mark[data-partial], .rank-fill[data-partial] { background: var(--usage-partial); }
  [data-chart="bars"] .trend-mark { bottom: 0; width: min(20px, 80%); height: max(2px, var(--height)); transform: translateX(-50%); border-radius: 3px 3px 0 0; }
  .trend-slot:hover::before { content: ''; position: absolute; left: 50%; height: 100%; border-left: 1px dashed var(--pet-muted); opacity: .55; pointer-events: none; }
  .trend-slot:hover .trend-mark { box-shadow: 0 0 0 2px var(--usage-line); }
  .trend-ticks { position: relative; margin: 4px 5px 0; height: 15px; }
  .trend-ticks span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .usage-chart-summary { margin: 10px 0 0; color: var(--pet-muted); font-size: 12px; }
  .analytics summary { font-size: 12px; color: var(--pet-muted); }
  .analytics details { padding: 6px 8px; margin: 6px 0 0; }
  .model-chart { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-top: 12px; }
  .model-ring { position: relative; flex: 0 0 104px; width: 104px; height: 104px; margin: 0 auto; }
  .model-ring svg { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
  .model-ring circle { fill: none; stroke-width: 16; }
  .model-ring circle:hover { stroke-width: 19; }
  .ring-total { position: absolute; inset: 24px; display: grid; place-items: center; font-size: 13px; font-weight: 700; }
  .model-legend, .session-chart { list-style: none; padding: 0; margin: 0; }
  .model-legend { flex: 1 1 175px; min-width: 0; display: grid; gap: 7px; }
  .model-legend li, .rank-label { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }
  .model-legend strong, .rank-label strong { flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .legend-name, .rank-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .legend-name::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-inline-end: 6px; background: var(--swatch); border-radius: 50%; }
  .session-chart { display: grid; gap: 8px; margin-top: 12px; }
  .rank-track { height: 5px; margin-top: 4px; overflow: hidden; border-radius: 999px; background: var(--usage-wash); }
  .rank-fill { display: block; height: 100%; border-radius: inherit; background: var(--usage-accent); }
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
          <p id="trend-caption" aria-live="polite">Token 总量</p>
          <label><span class="sr-only">历史粒度</span><select id="period"><option value="daily">按天</option><option value="hourly">今日按小时</option></select></label>
          <label><span class="sr-only">趋势图类型</span><select id="trend-type"><option value="line">折线图</option><option value="bars">柱状图</option></select></label>
        </div>
        <div id="trend-chart" role="group" aria-label="历史 Token 用量趋势"></div>
        <details><summary>查看用量明细</summary><div class="table" id="history"></div></details>
      </div>
      <div id="model-analysis" hidden>
        <p class="usage-chart-summary" id="model-caption"></p>
        <div class="model-chart" id="model-chart"></div>
        <details><summary>查看模型明细</summary><div class="table" id="models"></div></details>
      </div>
      <div id="session-analysis" hidden>
        <p class="usage-chart-summary" id="session-caption"></p>
        <ol class="session-chart" id="session-chart"></ol>
        <details><summary>查看会话明细</summary><div class="table" id="sessions"></div></details>
      </div>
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
  if (hourly) return Array.from({ length: new Date(snapshot.generatedAt).getHours() + 1 }, (_, hour) => {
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

export function trendTicks(peak) {
  const rough = Math.max(1, peak / 3)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const interval = [1, 2, 2.5, 5, 10].map(factor => Math.ceil(factor * magnitude))
    .find(step => step >= rough)
  const count = Math.max(2, Math.ceil(peak / interval))
  return Array.from({ length: count + 1 }, (_, index) => index * interval)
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

  function chartElement(tag, className, label) {
    const node = document.createElement(tag)
    node.className = className
    if (label !== undefined) node.textContent = label
    return node
  }

  function exactAmount(node, amount) {
    if (amount == null) node.removeAttribute('title')
    else node.title = `${number.format(amount)} Token`
  }

  function pointLabel(label, row) {
    return `${label} · ${row?.amounts.totalTokens == null ? '暂无可用总量' : value(row, 'totalTokens') + ' Token'}`
  }

  function partial(row) {
    return row.reported.totalTokens < row.calls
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
    const totals = series.map(entry => entry.row?.amounts.totalTokens ?? null)
    const caption = element('#trend-caption')
    chart.replaceChildren()
    chart.hidden = totals.every(total => total === null)
    caption.textContent = chart.hidden ? '所选范围暂无趋势数据'
      : data.failedSessions || series.some(({ row }) => row && partial(row))
        ? 'Token 总量 · 部分数据' : 'Token 总量'
    if (chart.hidden) return

    const axis = trendTicks(Math.max(0, ...totals))
    const maximum = axis.at(-1)
    const heights = totals.map(total => total === null ? null : total / maximum * 100)
    const scale = chartElement('div', 'trend-scale')
    const plot = chartElement('div', 'trend-plot')
    for (const tick of axis) {
      const position = `${tick / maximum * 100}%`
      const label = chartElement('span', '', formatTokenAmount(tick))
      const gridline = chartElement('div', 'trend-gridline')
      label.style.bottom = position
      gridline.style.bottom = position
      scale.append(label)
      plot.append(gridline)
    }
    const columns = chartElement('div', 'trend-series')
    const ticks = chartElement('div', 'trend-ticks')
    const mode = element('#trend-type').value
    columns.dataset.chart = mode
    columns.style.setProperty('--columns', String(series.length))
    const tickCount = series.length <= 7 ? series.length : 5
    const tickIndices = new Set(Array.from({ length: tickCount }, (_, index) =>
      Math.round(index * (series.length - 1) / Math.max(1, tickCount - 1))))

    for (const [index, { label, short, row }] of series.entries()) {
      const slot = chartElement('div', 'trend-slot')
      slot.title = pointLabel(label, row)
      slot.setAttribute('aria-label', slot.title)
      const height = heights[index]
      if (height !== null) {
        const mark = chartElement('span', 'trend-mark')
        mark.style.setProperty('--height', `${height}%`)
        mark.toggleAttribute('data-partial', partial(row))
        slot.append(mark)
        const nextHeight = heights[index + 1]
        if (mode === 'line' && nextHeight != null) {
          const start = 100 - height
          const end = 100 - nextHeight
          const segment = chartElement('span', 'trend-segment')
          segment.style.clipPath = `polygon(0 calc(${start}% - 1px), 100% calc(${end}% - 1px), 100% calc(${end}% + 1px), 0 calc(${start}% + 1px))`
          slot.prepend(segment)
        }
      }
      columns.append(slot)
      if (tickIndices.has(index)) {
        const tick = chartElement('span', '', short)
        tick.style.left = `${(index + 0.5) / series.length * 100}%`
        ticks.append(tick)
      }
    }
    plot.append(columns)
    chart.append(scale, plot, chartElement('div', ''), ticks)
  }

  function renderModels(rows) {
    const chart = element('#model-chart')
    const caption = element('#model-caption')
    chart.replaceChildren()
    const measured = rows.filter(row => row.amounts.totalTokens > 0)
    const total = measured.reduce((sum, row) => sum + row.amounts.totalTokens, 0)
    const incomplete = data.failedSessions || rows.some(row => partial(row) || row.amounts.totalTokens === null)
    caption.textContent = total > 0 ? `模型占比 · ${incomplete ? '按已知总量' : '所选范围'}`
      : rows.some(row => row.amounts.totalTokens === 0) ? '已知用量为 0 Token，暂无占比' : '所选范围暂无模型用量'
    if (!total) return

    const segments = measured.slice(0, 6).map(row => ({
      name: row.label, amount: row.amounts.totalTokens, label: pointLabel(row.label, row),
    }))
    if (measured.length > 6) {
      const rest = measured.slice(6)
      const amount = rest.reduce((sum, row) => sum + row.amounts.totalTokens, 0)
      segments.push({ name: `其他 ${rest.length} 个模型`, amount, label: `其他模型 · ${number.format(amount)} Token` })
    }

    const svgNode = name => document.createElementNS('http://www.w3.org/2000/svg', name)
    const ring = chartElement('div', 'model-ring')
    const svg = svgNode('svg')
    svg.setAttribute('viewBox', '0 0 104 104')
    svg.setAttribute('aria-hidden', 'true')
    const legend = chartElement('ul', 'model-legend')
    let offset = 0
    for (const [index, { name, amount, label }] of segments.entries()) {
      const share = amount / total
      const color = chartColors[index]
      const arc = svgNode('circle')
      for (const [key, value] of Object.entries({ cx: 52, cy: 52, r: 42, stroke: color, pathLength: 100,
        'stroke-dasharray': `${share * 100} 100`, 'stroke-dashoffset': -offset })) arc.setAttribute(key, value)
      const tip = svgNode('title')
      tip.textContent = `${label} · ${percent.format(share)}`
      arc.append(tip)
      svg.append(arc)
      offset += share * 100

      const item = chartElement('li', '')
      item.title = tip.textContent
      const legendName = chartElement('span', 'legend-name', name)
      legendName.style.setProperty('--swatch', color)
      item.append(legendName, chartElement('strong', '', percent.format(share)))
      legend.append(item)
    }
    const ringTotal = chartElement('span', 'ring-total', formatTokenAmount(total))
    exactAmount(ringTotal, total)
    ring.append(svg, ringTotal)
    chart.append(ring, legend)
  }

  function renderSessions(rows) {
    const chart = element('#session-chart')
    const measured = rows.filter(row => row.amounts.totalTokens !== null)
    const shown = measured.slice(0, 8)
    const maximum = Math.max(1, shown[0]?.amounts.totalTokens ?? 0)
    const incomplete = data.failedSessions || rows.some(row => partial(row) || row.amounts.totalTokens === null)
    element('#session-caption').textContent = shown.length
      ? `用量前 ${shown.length} 个会话${incomplete ? ' · 按已知总量' : ''}`
      : '所选范围暂无会话用量'
    chart.replaceChildren(...shown.map(row => {
      const item = chartElement('li', '')
      item.title = pointLabel(row.label, row)
      const label = chartElement('div', 'rank-label')
      const amount = `${formatTokenAmount(row.amounts.totalTokens)}${partial(row) ? '（部分）' : ''}`
      label.append(chartElement('span', 'rank-name', row.label), chartElement('strong', '', amount))
      const track = chartElement('div', 'rank-track')
      const fill = chartElement('span', 'rank-fill')
      fill.style.width = `${row.amounts.totalTokens / maximum * 100}%`
      fill.toggleAttribute('data-partial', partial(row))
      track.append(fill)
      item.append(label, track)
      return item
    }))
  }

  function renderView() {
    if (!data) return
    element('#series-chart').hidden = view !== 'history'
    element('#model-analysis').hidden = view !== 'models'
    element('#session-analysis').hidden = view !== 'sessions'
    const { rows, label } = displayed()
    if (view === 'history') renderChart()
    if (view === 'models') renderModels(rows)
    if (view === 'sessions') renderSessions(rows)
    renderTable(`#${view}`, rows, label)
    element('#export-usage').disabled = rows.length === 0
  }

  function renderBudget() {
    const result = budgetPosition(data?.today, budget, data?.failedSessions)
    const label = element('#budget-value')
    const meta = element('#budget-meta')
    const progress = element('#budget-progress')
    const evaluated = result.state === 'active' || result.state === 'reached'
    exactAmount(label, evaluated ? result.remaining : null)
    meta.removeAttribute('title')
    label.toggleAttribute('data-empty', !evaluated)
    progress.hidden = !evaluated
    element('#budget-settings').textContent = result.state === 'unset' ? '设置预算' : '编辑预算'
    if (!evaluated) {
      label.textContent = result.state === 'unset' ? '未设置' : '等待用量'
      meta.textContent = result.state === 'unknown' ? `每日上限 ${formatTokenAmount(result.limit)} Token` : ''
      exactAmount(meta, result.limit)
      return
    }
    label.textContent = result.state === 'reached' ? '已达预算' : `${result.partial ? '最多剩余' : '剩余'} ${formatTokenAmount(result.remaining)}`
    const ratio = result.used / result.limit
    progress.value = Math.min(100, ratio * 100)
    progress.toggleAttribute('data-over', result.state === 'reached')
    meta.textContent = `${result.partial ? '至少已用' : '已用'} ${percent.format(ratio)} · ${formatTokenAmount(result.used)} / ${formatTokenAmount(result.limit)} Token`
    meta.title = `${number.format(result.used)} / ${number.format(result.limit)} Token`
  }

  for (const tab of root.querySelectorAll('#usage-tabs button')) {
    tab.addEventListener('click', () => {
      view = tab.dataset.view
      for (const button of root.querySelectorAll('#usage-tabs button')) button.setAttribute('aria-pressed', String(button === tab))
      renderView()
    })
  }
  element('#period').addEventListener('change', renderView)
  element('#trend-type').addEventListener('change', renderView)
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
      hero.textContent = total === null ? '暂无可用总量' : `${formatTokenAmount(total)} Token`
      exactAmount(hero, total)
      hero.toggleAttribute('data-empty', total === null)
      const incomplete = data.failedSessions > 0 || data.today.reported.totalTokens < data.today.calls
      element('#today-meta').textContent = data.today.calls === 0
        ? '今日暂无结算记录'
        : `${incomplete ? '部分数据 · ' : ''}${number.format(data.today.calls)} 次结算`
      const today = element('#today')
      today.replaceChildren(...fields.slice(1).map(([field, label]) => {
        const item = document.createElement('div')
        const term = document.createElement('dt')
        const description = document.createElement('dd')
        term.textContent = label
        const amount = data.today.amounts[field]
        description.textContent = amount === null ? '—'
          : `${formatTokenAmount(amount)}${data.today.reported[field] < data.today.calls ? '（部分）' : ''}`
        exactAmount(description, amount)
        item.append(term, description)
        return item
      }))
      const recent = element('#recent')
      recent.textContent = data.recent
        ? `最近结算 ${data.recent.model ?? '未知模型'} · ${data.recent.totalTokens == null ? '总量未报告' : formatTokenAmount(data.recent.totalTokens) + ' Token'} · ${new Date(data.recent.time).toLocaleString('zh-CN')}`
        : '所选范围暂无已结算用量。'
      exactAmount(recent, data.recent?.totalTokens)
      renderBudget()
      renderView()
    },
  }
}
