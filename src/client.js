import { connectModels } from './client-models.js'

window.__ModuleLoader__.load({
  id: 'dshpet',
  factory() {
    function mountPet() {
      const host = document.createElement('div')
      host.setAttribute('data-dshpet', '')
      const root = host.attachShadow({ mode: 'open' })
      root.innerHTML = `
        <style>
          :host {
            color-scheme: light dark;
            --pet-panel: light-dark(#fff, #24272a);
            --pet-text: light-dark(#17333c, #f2f7f7);
            --pet-muted: light-dark(#4d6268, #b4c3c7);
            --pet-border: light-dark(#d0e0e2, #465156);
            --pet-accent: light-dark(#e7f6f5, #294447);
            position: fixed;
            right: 20px;
            bottom: 24px;
            z-index: 1000;
            color: var(--pet-text);
            font: 14px system-ui, sans-serif;
          }
          [hidden] { display: none !important; }
          button, select {
            border: 1px solid var(--pet-border);
            border-radius: 8px;
            padding: 7px 12px;
            background: var(--pet-panel);
            color: inherit;
            font: inherit;
            cursor: pointer;
          }
          button:focus-visible, select:focus-visible {
            outline: 2px solid #256769;
            outline-offset: 3px;
          }
          #pet { border-radius: 18px; padding: 10px 16px; background: var(--pet-accent); }
          #pet[data-compact] { border-radius: 8px; padding: 6px 10px; }
          #activity-label { font-size: 12px; color: var(--pet-muted); margin-left: 5px; }
          #pet-model {
            position: absolute;
            right: 0;
            bottom: calc(100% + 5px);
            width: min(190px, 45vw);
            height: min(225px, 50vh);
            cursor: pointer;
          }
          #pet-model canvas { display: block; pointer-events: none; }
          :host([data-live2d]:not([data-pet-hidden])) output { bottom: calc(100% + min(225px, 50vh) + 12px); }
          output {
            position: absolute;
            right: 0;
            bottom: calc(100% + 8px);
            width: max-content;
            max-width: min(240px, 75vw);
            border: 1px solid var(--pet-border);
            border-radius: 12px;
            padding: 8px 12px;
            background: var(--pet-panel);
          }
          #menu {
            position: absolute;
            right: 0;
            bottom: calc(100% + 8px);
            white-space: nowrap;
            display: grid;
            gap: 4px;
            z-index: 1;
          }
          #notice {
            position: fixed;
            top: 16px;
            right: 16px;
            width: min(340px, calc(100vw - 32px));
            box-sizing: border-box;
            padding: 12px 14px;
            border: 1px solid var(--pet-border);
            border-radius: 10px;
            background: var(--pet-panel);
            box-shadow: 0 10px 28px #0003;
            z-index: 1;
          }
          #monitor {
            box-sizing: border-box;
            position: fixed;
            right: 20px;
            bottom: 76px;
            width: min(600px, calc(100vw - 40px));
            height: min(620px, calc(100vh - 98px));
            min-width: min(340px, calc(100vw - 16px));
            min-height: min(270px, calc(100vh - 88px));
            max-width: calc(100vw - 16px);
            max-height: calc(100vh - 16px);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            resize: both;
            border: 1px solid var(--pet-border);
            border-radius: 14px;
            background: var(--pet-panel);
            box-shadow: 0 12px 38px #0004;
          }
          header, .filters {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 8px;
            padding: 12px 16px;
          }
          header { justify-content: space-between; border-bottom: 1px solid var(--pet-border); }
          h2 { margin: 0; font-size: 16px; }
          h3 { margin: 16px 0 7px; font-size: 14px; }
          .drag { flex: 1; cursor: move; touch-action: none; user-select: none; }
          .filters label { display: flex; align-items: center; gap: 8px; }
          .main { padding: 0 16px 16px; overflow: auto; }
          p { margin: 8px 0; }
          .muted, dt { color: var(--pet-muted); }
          dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin: 8px 0; }
          dl div { border: 1px solid var(--pet-border); border-radius: 8px; padding: 8px 10px; }
          dd { margin: 4px 0 0; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
          table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
          th, td { padding: 6px; border-bottom: 1px solid var(--pet-border); text-align: right; }
          th:first-child, td:first-child { text-align: left; overflow-wrap: anywhere; }
          button:disabled { opacity: .65; cursor: progress; }
          .table { overflow-x: auto; }
          .table th:not(:first-child), .table td:not(:first-child) { white-space: nowrap; }
          details { margin: 12px 0; padding: 8px 10px; border: 1px solid var(--pet-border); border-radius: 8px; }
          summary { cursor: pointer; }
          form { display: grid; gap: 8px; margin-top: 12px; }
          form label { display: grid; gap: 4px; }
          input {
            min-width: 0;
            padding: 6px 8px;
            border: 1px solid var(--pet-border);
            border-radius: 6px;
            background: var(--pet-panel);
            color: inherit;
            font: inherit;
          }
          .budgets { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); }
          .save { justify-self: start; }
          .model-controls { display: grid; gap: 9px; margin-top: 10px; }
          .model-controls label { display: grid; gap: 4px; }
          .model-controls > button { justify-self: start; }
          .heading { display: flex; align-items: baseline; gap: 10px; }
          .heading h3 { margin-bottom: 0; }
          .sr-only {
            clip-path: inset(50%);
            height: 1px;
            width: 1px;
            overflow: hidden;
            position: absolute;
          }
        </style>
        <div id="pet-model" role="button" tabindex="0" aria-label="Live2D 角色" hidden></div>
        <button id="pet" type="button" aria-label="桌宠" aria-haspopup="true" aria-expanded="false" aria-controls="menu">桌宠<span id="activity-label" aria-hidden="true"></span></button>
        <output hidden aria-live="polite"></output>
        <div id="menu" hidden>
          <button id="open-monitor" type="button">Token 监控</button>
          <button id="toggle-pet" type="button">隐藏桌宠</button>
        </div>
        <div id="notice" role="status" hidden></div>
        <section id="monitor" aria-labelledby="monitor-title" hidden>
          <header>
            <div class="drag"><h2 id="monitor-title">Token 监控</h2></div>
            <button id="close-monitor" type="button" aria-label="关闭 Token 监控">关闭</button>
          </header>
          <div class="main">
            <div class="filters">
              <label>历史范围 <select id="range"><option value="7">近 7 天</option><option value="30">近 30 天</option><option value="90">近 90 天</option></select></label>
              <button id="refresh" type="button">刷新</button>
            </div>
            <p id="status" class="muted" role="status"></p>
            <details>
              <summary>Live2D 角色</summary>
              <div class="model-controls">
                <label>当前角色 <select id="model-select"><option value="">文字入口</option></select></label>
                <label>导入模型文件夹 <input id="model-folder" type="file" webkitdirectory multiple></label>
                <button type="button" id="install-live2d">安装官方 Live2D 运行库</button>
                <label>从本机选择官方 Core 文件 <input id="core-file" type="file" accept=".js"></label>
                <p id="model-status" class="muted" role="status"></p>
              </div>
            </details>
            <details>
              <summary>预算与预警</summary>
              <form id="preferences">
                <label>今日用量阈值 <input name="thresholds" placeholder="多个数值用逗号分隔" maxlength="400"></label>
                <div class="budgets">
                  <label>每日预算 <input name="day" type="number" min="1" step="1"></label>
                  <label>每周预算 <input name="week" type="number" min="1" step="1"></label>
                  <label>每月预算 <input name="month" type="number" min="1" step="1"></label>
                </div>
                <label>点击问候语 <input name="greeting" maxlength="150"></label>
                <button class="save" type="submit">保存设置</button>
                <p id="preferences-status" class="muted" role="status"></p>
              </form>
            </details>
            <div id="results" hidden>
              <h3>今日用量</h3>
              <dl id="today"></dl>
              <p id="recent" class="muted"></p>
              <p class="muted">套餐额度、剩余额度和重置时间暂不可获取。</p>
              <div class="heading">
                <h3>历史用量</h3>
                <label><span class="sr-only">历史粒度</span><select id="period"><option value="daily">按天</option><option value="hourly">今日按小时</option></select></label>
              </div>
              <div class="table" id="history"></div>
              <h3>模型用量</h3>
              <div class="table" id="models"></div>
              <h3>会话用量</h3>
              <div class="table" id="sessions"></div>
            </div>
          </div>
        </section>
      `

      const button = root.querySelector('#pet')
      const bubble = root.querySelector('output')
      const menu = root.querySelector('#menu')
      const open = root.querySelector('#open-monitor')
      const toggle = root.querySelector('#toggle-pet')
      const monitor = root.querySelector('#monitor')
      const close = root.querySelector('#close-monitor')
      const refresh = root.querySelector('#refresh')
      const range = root.querySelector('#range')
      const period = root.querySelector('#period')
      const status = root.querySelector('#status')
      const results = root.querySelector('#results')
      const settings = root.querySelector('#preferences')
      const saveButton = settings.querySelector('button')
      const settingsStatus = root.querySelector('#preferences-status')
      const activityLabel = root.querySelector('#activity-label')
      const notice = root.querySelector('#notice')
      const lifetime = new AbortController()
      const number = new Intl.NumberFormat('zh-CN')
      const metrics = [
        ['inputTokens', '输入'], ['outputTokens', '输出'], ['totalTokens', '合计'],
        ['cacheReadTokens', '缓存读取'], ['cacheWriteTokens', '缓存写入'], ['reasoningTokens', '推理'],
      ]
      let bubbleTimeout
      let noticeTimeout
      let phaseTimeout
      let reconnect
      let geometryTimer
      let request
      let snapshot
      let snapshotRange
      let preferences = { hidden: false, greeting: '你好，我在这里。' }
      let lastGeometry
      const models = connectModels(root, host, savePreferences, lifetime)

      function applyPreferences(value) {
        preferences = value
        button.toggleAttribute('data-compact', value.hidden)
        activityLabel.hidden = value.hidden
        toggle.textContent = value.hidden ? '显示桌宠' : '隐藏桌宠'
        host.toggleAttribute('data-pet-hidden', value.hidden)
        models.update(value)
      }

      async function savePreferences(patch) {
        const response = await fetch('api/dshpet.preferences', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch),
          signal: lifetime.signal,
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        applyPreferences(await response.json())
      }

      async function loadPreferences() {
        saveButton.disabled = true
        try {
          const response = await fetch('api/dshpet.preferences', { signal: lifetime.signal })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const value = await response.json()
          applyPreferences(value)
          settings.elements.thresholds.value = value.thresholds.join(', ')
          settings.elements.greeting.value = value.greeting
          for (const period of ['day', 'week', 'month']) settings.elements[period].value = value.budget[period] ?? ''
          if (value.panel && !lastGeometry) restoreGeometry(value.panel)
        } catch {
          if (!lifetime.signal.aborted) settingsStatus.textContent = '无法读取本地设置。'
        } finally {
          saveButton.disabled = false
        }
      }

      function restoreGeometry(panel) {
        const width = Math.min(panel.width, window.innerWidth - 16)
        const height = Math.min(panel.height, window.innerHeight - 16)
        const left = Math.max(0, Math.min(panel.left, window.innerWidth - width))
        const top = Math.max(0, Math.min(panel.top, window.innerHeight - height))
        Object.assign(monitor.style, {
          width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto',
        })
        lastGeometry = JSON.stringify({ left, top, width, height })
      }

      function rememberGeometry() {
        if (monitor.hidden) return
        const bounds = monitor.getBoundingClientRect()
        const panel = Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, Math.max(0, Math.round(bounds[key]))]))
        const signature = JSON.stringify(panel)
        if (signature === lastGeometry) return
        lastGeometry = signature
        void savePreferences({ panel }).catch(() => {
          if (lastGeometry === signature) lastGeometry = undefined
        })
      }

      function showBubble(text, duration) {
        window.clearTimeout(bubbleTimeout)
        bubble.textContent = text
        bubble.hidden = false
        bubbleTimeout = window.setTimeout(() => { bubble.hidden = true }, duration)
      }

      function showNotice(text) {
        window.clearTimeout(noticeTimeout)
        notice.textContent = text
        notice.hidden = false
        noticeTimeout = window.setTimeout(() => { notice.hidden = true }, 7000)
      }

      function handleActivity(message) {
        if (message.type === 'activity') {
          const phases = { idle: '', working: '工作中', tool: '执行工具', waiting: '等待确认', completed: '已完成', failed: '执行失败' }
          activityLabel.textContent = phases[message.phase] ?? ''
          models.react(message.phase)
          window.clearTimeout(phaseTimeout)
          if (message.phase === 'completed' || message.phase === 'failed') {
            phaseTimeout = window.setTimeout(() => { activityLabel.textContent = '' }, 4000)
          }
        } else if (message.type === 'alerts') {
          const periods = { day: '每日', week: '每周', month: '每月' }
          const labels = message.alerts.map(alert => {
            const kind = alert.kind === 'threshold' ? '今日用量阈值' : `${periods[alert.period]}预算`
            return `${kind} ${number.format(alert.limit)} Token`
          })
          applyPreferences({ ...preferences, hidden: false })
          showMenu(false)
          models.react('alerts')
          showBubble(`已达到 ${labels[0]}${labels.length > 1 ? `（另有 ${labels.length - 1} 项）` : ''}。`, 6500)
          showNotice(`已达到 ${labels.join('、')}。`)
        } else if (message.type === 'alert-error') {
          settingsStatus.textContent = '预警暂时无法计算，后续任务结算时会重试。'
        }
      }

      async function listenForActivity() {
        try {
          const response = await fetch('api/dshpet.activity', { signal: lifetime.signal })
          if (!response.ok || !response.body) throw new Error('activity unavailable')
          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          while (!lifetime.signal.aborted) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop()
            for (const line of lines) if (line) handleActivity(JSON.parse(line))
          }
        } catch {
          if (!lifetime.signal.aborted) activityLabel.textContent = ''
        } finally {
          if (!lifetime.signal.aborted) reconnect = window.setTimeout(listenForActivity, 2500)
        }
      }

      function showMenu(visible) {
        menu.hidden = !visible
        button.setAttribute('aria-expanded', String(visible))
        if (visible) {
          bubble.hidden = true
          open.focus()
        }
      }

      function closeMonitor() {
        rememberGeometry()
        monitor.hidden = true
        request?.abort()
        button.focus()
      }

      function amount(row, field) {
        const value = row.amounts[field]
        if (value === null) return '—'
        return number.format(value) + (row.reported[field] < row.calls ? '（部分）' : '')
      }

      function renderTable(target, rows, firstColumn, emptyMessage) {
        const container = root.querySelector(target)
        container.replaceChildren()
        if (rows.length === 0) {
          const message = document.createElement('p')
          message.className = 'muted'
          message.textContent = emptyMessage
          container.append(message)
          return
        }

        const table = document.createElement('table')
        table.setAttribute('aria-label', firstColumn + '用量')
        const heading = table.createTHead().insertRow()
        const columns = [[null, firstColumn], ...metrics.slice(0, 3)]
        for (const [, label] of columns) {
          const cell = document.createElement('th')
          cell.scope = 'col'
          cell.textContent = label
          heading.append(cell)
        }
        const body = table.createTBody()
        for (const row of rows) {
          const line = body.insertRow()
          line.insertCell().textContent = row.label
          for (const [field] of columns.slice(1)) line.insertCell().textContent = amount(row, field)
        }
        container.append(table)
      }

      function renderHistory() {
        if (!snapshot) return
        const hourly = period.value === 'hourly'
        renderTable('#history', hourly ? snapshot.hourly : snapshot.daily, hourly ? '时段' : '日期', '所选时段暂无用量记录。')
      }

      function renderUsage(data) {
        const today = root.querySelector('#today')
        today.replaceChildren()
        for (const [field, label] of metrics) {
          const entry = document.createElement('div')
          const term = document.createElement('dt')
          term.textContent = label
          const value = document.createElement('dd')
          value.textContent = amount(data.today, field)
          entry.append(term, value)
          today.append(entry)
        }

        const recent = root.querySelector('#recent')
        recent.textContent = data.recent
          ? `最近结算 ${new Date(data.recent.time).toLocaleString('zh-CN')} · ${data.recent.model ?? '未知模型'} · ${data.recent.totalTokens === null ? '总量不可获取' : number.format(data.recent.totalTokens) + ' Token'}`
          : '所选范围暂无已结算用量。'

        const ranked = rows => rows.slice().sort((left, right) =>
          (right.amounts.totalTokens ?? -1) - (left.amounts.totalTokens ?? -1))
        renderHistory()
        renderTable('#models', ranked(data.models), '模型', '暂无模型用量。')
        renderTable('#sessions', ranked(data.sessions), '会话', '暂无会话用量。')
      }

      async function refreshUsage() {
        request?.abort()
        const controller = new AbortController()
        const days = range.value
        request = controller
        refresh.disabled = true
        results.hidden = !snapshot || snapshotRange !== days
        status.textContent = '正在读取 DSH 用量…'

        try {
          const response = await fetch(`api/dshpet.usage?days=${days}`, {
            signal: controller.signal,
            cache: 'no-store',
          })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const data = await response.json()
          if (controller.signal.aborted) return
          snapshot = data
          snapshotRange = days
          renderUsage(data)
          results.hidden = false
          const scanned = data.sessionCount - data.failedSessions
          const update = `更新于 ${new Date(data.generatedAt).toLocaleTimeString('zh-CN')}，已读取 ${scanned} 个会话。`
          status.textContent = data.failedSessions > 0
            ? `${update} ${data.failedSessions} 个会话读取失败。`
            : update
        } catch {
          if (!controller.signal.aborted) {
            status.textContent = results.hidden ? '无法读取 DSH 用量，请刷新重试。' : '刷新失败，当前显示上次成功读取的数据。'
          }
        } finally {
          if (request === controller) refresh.disabled = false
        }
      }

      function greet() {
        if (preferences.hidden) {
          showMenu(menu.hidden)
          return
        }
        showMenu(false)
        models.react('tap')
        showBubble(preferences.greeting, 2600)
      }
      function contextMenu(event) {
        event.preventDefault()
        showMenu(menu.hidden)
      }
      function menuKey(event) {
        if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
        event.preventDefault()
        showMenu(true)
      }
      button.addEventListener('click', greet)
      button.addEventListener('contextmenu', contextMenu)
      button.addEventListener('keydown', menuKey)
      const modelButton = root.querySelector('#pet-model')
      modelButton.addEventListener('click', greet)
      modelButton.addEventListener('contextmenu', contextMenu)
      modelButton.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          greet()
        } else {
          menuKey(event)
        }
      })
      open.addEventListener('click', () => {
        showMenu(false)
        monitor.hidden = false
        close.focus()
        if (!snapshot) void refreshUsage()
      })
      toggle.addEventListener('click', async () => {
        try {
          await savePreferences({ hidden: !preferences.hidden })
          showMenu(false)
          button.focus()
        } catch {
          if (!lifetime.signal.aborted) showNotice('无法保存桌宠显示状态。')
        }
      })
      settings.addEventListener('submit', async event => {
        event.preventDefault()
        const raw = settings.elements.thresholds.value.trim()
        const parts = raw ? raw.split(/[,，]/).map(value => value.trim()) : []
        const thresholds = parts.map(Number)
        const periods = ['day', 'week', 'month']
        const budget = Object.fromEntries(periods.map(period => [period,
          settings.elements[period].value ? Number(settings.elements[period].value) : null]))
        const valid = value => Number.isSafeInteger(value) && value > 0
        if (parts.length > 20 || parts.some(part => !/^\d+$/.test(part)) ||
          thresholds.some(value => !valid(value)) || Object.values(budget).some(limit => limit !== null && !valid(limit))) {
          settingsStatus.textContent = '请填写正整数，最多可添加 20 个今日阈值。'
          return
        }

        saveButton.disabled = true
        settingsStatus.textContent = '正在保存…'
        try {
          await savePreferences({ thresholds, budget, greeting: settings.elements.greeting.value })
          settings.elements.thresholds.value = preferences.thresholds.join(', ')
          settings.elements.greeting.value = preferences.greeting
          settingsStatus.textContent = '已保存。'
        } catch {
          if (!lifetime.signal.aborted) settingsStatus.textContent = '设置保存失败，请重试。'
        } finally {
          saveButton.disabled = false
        }
      })
      close.addEventListener('click', closeMonitor)
      monitor.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeMonitor()
      })
      menu.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return
        showMenu(false)
        button.focus()
      })
      refresh.addEventListener('click', refreshUsage)
      range.addEventListener('change', refreshUsage)
      period.addEventListener('change', renderHistory)

      const drag = root.querySelector('.drag')
      let startDrag
      drag.addEventListener('pointerdown', event => {
        if (event.button !== 0) return
        const { left, top } = monitor.getBoundingClientRect()
        startDrag = { pointer: event.pointerId, x: event.clientX - left, y: event.clientY - top }
        drag.setPointerCapture(event.pointerId)
      })
      drag.addEventListener('pointermove', event => {
        if (startDrag?.pointer !== event.pointerId) return
        const maxX = Math.max(0, window.innerWidth - monitor.offsetWidth)
        const maxY = Math.max(0, window.innerHeight - monitor.offsetHeight)
        const left = Math.max(0, Math.min(maxX, event.clientX - startDrag.x))
        const top = Math.max(0, Math.min(maxY, event.clientY - startDrag.y))
        Object.assign(monitor.style, { left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto' })
      })
      drag.addEventListener('lostpointercapture', () => { startDrag = undefined })

      const geometryObserver = new ResizeObserver(() => {
        window.clearTimeout(geometryTimer)
        if (!monitor.hidden) geometryTimer = window.setTimeout(rememberGeometry, 600)
      })
      geometryObserver.observe(monitor)
      drag.addEventListener('lostpointercapture', rememberGeometry)
      document.addEventListener('pointerdown', event => {
        if (!menu.hidden && !event.composedPath().includes(host)) showMenu(false)
      }, { signal: lifetime.signal })

      document.body.append(host)
      void loadPreferences()
      void listenForActivity()
      return () => {
        lifetime.abort()
        models.close()
        request?.abort()
        window.clearTimeout(bubbleTimeout)
        window.clearTimeout(noticeTimeout)
        window.clearTimeout(phaseTimeout)
        window.clearTimeout(reconnect)
        window.clearTimeout(geometryTimer)
        geometryObserver.disconnect()
        host.remove()
      }
    }

    function apply(ctx) {
      ctx.effect(mountPet)
    }

    return { name: 'dshpet', apply }
  }
})
