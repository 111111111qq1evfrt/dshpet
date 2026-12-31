import { connectModels } from './client-models.js'
import { chatMarkup, chatStyles, connectChat } from './client-chat.js'
import { connectDashboard, dashboardMarkup, dashboardStyles } from './dashboard.js'
import { locateBubble, locateMenu } from './menu-position.js'
import { formatTokenAmount, parseTokenAmount, tokenInput } from './token-amount.js'
import { connectWhaleActionMenu } from './whale-action-menu.js'

const lines = {
  greet: ['你好，我在这里。', '回来啦，要继续刚才的任务吗？', '我在窗边看着呢。', '随时叫我，我就在这儿。', '今天也来写点好东西吧。', '我到位了，开工吧。'],
  working: ['正在理清思路。', '先把任务拆成几步。', '让我跟上这个问题。'],
  tool: ['正在跑工具，我帮你盯着。', '工具开始执行了。'],
  waiting: ['这一步需要你确认。', '等你点头，我再往下看。'],
  completed: ['这一轮完成了。', '这一轮收工，可以看看结果了。', '任务完成啦。'],
  failed: ['这一轮遇到了问题，可以看看 DSH 的错误详情。', '这里卡住了，出错位置在会话里。'],
}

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
            --usage-wash: light-dark(#eff4ff, #26314a);
            --usage-line: light-dark(#c4d3f9, #3c4e76);
            --usage-accent: light-dark(#3157bf, #92b2ff);
            --usage-partial: light-dark(#829dd6, #6b84b2);
            --usage-warning: light-dark(#a4480a, #ffac70);
            --pet-width: 190px;
            --pet-height: 225px;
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
          #pet { border-radius: 18px; padding: 10px 16px; background: var(--pet-accent); touch-action: none; }
          #pet, #pet-model { user-select: none; }
          #pet[data-compact] { border-radius: 8px; padding: 6px 10px; }
          :host([data-live2d]:not([data-pet-hidden])) #pet { display: none; }
          #pet-loading { display: none; gap: 3px; align-items: center; margin-inline-start: 5px; }
          :host([data-model-loading]:not([data-pet-hidden])) #pet-loading { display: inline-flex; }
          #pet-loading span {
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background: currentColor;
            animation: pet-loading-pulse 800ms ease-in-out infinite alternate;
          }
          #pet-loading span:nth-child(2) { animation-delay: 110ms; }
          #pet-loading span:nth-child(3) { animation-delay: 220ms; }
          @keyframes pet-loading-pulse {
            from { opacity: 0.35; transform: translateY(0); }
            to { opacity: 1; transform: translateY(-3px); }
          }
          @media (prefers-reduced-motion: reduce) {
            #pet-loading span { animation: none; }
          }
          #activity-label {
            position: absolute;
            right: 0;
            bottom: 0;
            padding: 2px 6px;
            border: 1px solid var(--pet-border);
            border-radius: 6px;
            background: var(--pet-panel);
            font-size: 11px;
            color: var(--pet-muted);
            white-space: nowrap;
            pointer-events: none;
          }
          :host(:not([data-live2d])) #activity-label { right: calc(100% + 5px); bottom: 5px; }
          #pet-model {
            position: relative;
            width: min(var(--pet-width), 65vw);
            height: min(var(--pet-height), 58vh);
            cursor: grab;
            touch-action: none;
          }
          #pet-model canvas { display: block; pointer-events: none; }
          #pet-model img { -webkit-user-drag: none; }
          .whale-sprite { position: absolute; inset: 0; pointer-events: none; transition: opacity 160ms ease; }
          .whale-sprite img {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: contain;
            object-position: center bottom;
            transform-origin: 50% 92%;
          }
          .whale-sprite[data-covered] { opacity: 0; }
          .whale-sticker {
            position: absolute;
            inset: 0;
            margin: auto;
            width: min(100%, 256px);
            height: min(100%, 256px);
            object-fit: contain;
            pointer-events: none;
            animation: whale-sticker-fade 2300ms linear both;
          }
          @keyframes whale-sticker-fade {
            0%, 100% { opacity: 0; }
            7%, 92% { opacity: 1; }
          }
          .whale-sprite[data-effect]:not([data-effect=""])::after {
            content: attr(data-effect);
            position: absolute;
            inset: 22% 16% auto auto;
            color: #80c7f2;
            font-size: 18px;
            text-shadow: 0 1px 2px #18265d70;
          }
          .whale-sprite[data-cue]:not([data-cue=""])::before {
            content: attr(data-cue);
            position: absolute;
            z-index: 1;
            top: 10%;
            right: 11%;
            min-width: 1.35em;
            padding: 1px 4px;
            border: 1px solid var(--pet-border);
            border-radius: 8px 8px 8px 3px;
            background: var(--pet-panel);
            color: var(--pet-muted);
            text-align: center;
            font-size: 12px;
            line-height: 1.2;
          }
          output {
            position: fixed;
            z-index: 2;
            box-sizing: border-box;
            width: max-content;
            max-width: min(240px, calc(100vw - 16px));
            max-height: calc(100vh - 16px);
            overflow: auto;
            overflow-wrap: anywhere;
            border: 1px solid var(--pet-border);
            border-radius: 12px;
            padding: 8px 12px;
            background: var(--pet-panel);
          }
          output[data-assistant] {
            max-width: min(330px, calc(100vw - 16px));
            max-height: min(240px, calc(100vh - 16px));
            white-space: pre-wrap;
            line-height: 1.5;
          }
          #menu {
            position: fixed;
            box-sizing: border-box;
            display: grid;
            gap: 1px;
            z-index: 4;
            width: max-content;
            min-width: min(132px, calc(100vw - 16px));
            max-width: calc(100vw - 16px);
            max-height: calc(100vh - 16px);
            overflow: auto;
            padding: 4px;
            border: 1px solid var(--pet-border);
            border-radius: 9px;
            background: var(--pet-panel);
            box-shadow: 0 6px 22px #0003;
          }
          #menu button {
            border: 0;
            border-radius: 5px;
            padding: 5px 9px;
            background: transparent;
            font-size: 12px;
            line-height: 1.4;
            text-align: left;
          }
          #menu button:is(:hover, :focus-visible) { background: var(--pet-accent); }
          #menu button:focus-visible { outline-offset: -2px; }
          #menu-home { display: contents; }
          #whale-action-menu { width: min(250px, calc(100vw - 28px)); }
          #whale-action-menu header { display: flex; align-items: center; gap: 4px; padding: 2px; }
          #whale-action-heading { margin: 0; font-size: 12px; }
          #whale-action-list {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            max-height: min(315px, 55vh);
            overflow-y: auto;
          }
          #whale-action-list[data-categories] > :first-child { grid-column: 1 / -1; }
          #menu hr {
            margin: 3px 4px;
            border: 0;
            border-top: 1px solid var(--pet-border);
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
          #monitor, #settings-panel {
            box-sizing: border-box;
            position: fixed;
            right: min(20px, 4vw);
            max-height: calc(100vh - 16px);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            border: 1px solid var(--pet-border);
            border-radius: 14px;
            background: var(--pet-panel);
            box-shadow: 0 12px 38px #0004;
          }
          #monitor {
            bottom: 76px;
            width: min(640px, calc(100vw - 40px));
            height: min(675px, calc(100vh - 98px));
            min-width: min(340px, calc(100vw - 16px));
            min-height: min(270px, calc(100vh - 88px));
            max-width: calc(100vw - 16px);
            resize: both;
          }
          #settings-panel {
            bottom: min(20px, 4vh);
            width: min(430px, calc(100vw - 16px));
            max-height: calc(100vh - 32px);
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
          .filters { padding: 0; margin-top: 12px; }
          #status { margin: 8px 0 11px; font-size: 12px; }
          #refresh { background: var(--usage-accent); border-color: var(--usage-accent); color: light-dark(white, #122142); }
          .main { padding: 0 14px 16px; overflow: auto; }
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
          .setting-group { display: grid; gap: 8px; }
          .setting-group + .setting-group { border-top: 1px solid var(--pet-border); padding-top: 12px; margin-top: 6px; }
          .setting-group h3 { margin: 0; }
          .setting-group > button { justify-self: start; }
          .setting-group p { margin: 0; }
          #settings-panel details { margin: 4px 0; }
          #settings-panel details .setting-group { margin-top: 8px; }
          #model-status:empty, #preferences-status:empty { display: none; }
          .settings-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
          .heading { display: flex; align-items: baseline; gap: 10px; }
          .heading h3 { margin-bottom: 0; }
          .sr-only { clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; position: absolute; }
          .setting-group .checkbox { display: flex; align-items: center; gap: 6px; }
          .setting-group .control-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
          ${dashboardStyles}
          ${chatStyles}
        </style>
        <div id="pet-model" role="button" tabindex="0" aria-label="Live2D 角色" aria-haspopup="menu" aria-expanded="false" aria-controls="menu" hidden></div>
        <button id="pet" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="menu">桌宠<span id="pet-loading" aria-hidden="true"><span></span><span></span><span></span></span></button>
        <span id="activity-label" aria-hidden="true" hidden></span>
        <output hidden aria-live="polite"></output>
        <div id="menu" role="menu" aria-label="桌宠菜单" hidden>
          <div id="menu-home" role="group">
          <button id="open-monitor" type="button" role="menuitem" tabindex="-1">Token 监控</button>
          <button id="report-today" type="button" role="menuitem" tabindex="-1">报今日用量</button>
          <hr role="separator">
          <button id="open-settings" type="button" role="menuitem" tabindex="-1">桌宠设置</button>
          <button id="open-chat" type="button" role="menuitem" tabindex="-1">问问桌宠</button>
          <button id="open-whale-actions" type="button" role="menuitem" tabindex="-1" hidden>角色动作 ›</button>
          <button id="open-whale-stickers" type="button" role="menuitem" tabindex="-1" hidden>表情包 ›</button>
          <button id="toggle-posture" type="button" role="menuitem" tabindex="-1" hidden>站起来</button>
          <button id="toggle-pet" type="button" role="menuitem" tabindex="-1">隐藏桌宠</button>
          </div>
          <div id="whale-action-menu" role="group" aria-labelledby="whale-action-heading" hidden>
            <header>
              <button id="whale-action-back" type="button" role="menuitem" tabindex="-1">返回</button>
              <h3 id="whale-action-heading"></h3>
            </header>
            <div id="whale-action-list" role="group"></div>
          </div>
        </div>
        <div id="notice" role="status" hidden></div>
        ${chatMarkup}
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
            ${dashboardMarkup}
          </div>
        </section>
        <section id="settings-panel" role="dialog" aria-labelledby="settings-title" hidden>
          <header>
            <h2 id="settings-title">桌宠设置</h2>
            <button id="close-settings" type="button" aria-label="关闭桌宠设置">关闭</button>
          </header>
          <div class="main">
            <form id="preferences">
              <section class="setting-group" aria-labelledby="appearance-title">
                <h3 id="appearance-title">外观与互动</h3>
                <label>当前角色 <select id="model-select"><option value="">文字入口</option></select></label>
                <p id="model-status" class="muted" role="status"></p>
                <label>角色大小 <div class="control-row"><input id="pet-size" type="range" min="70" max="160" step="5" value="100"><span id="pet-size-value">100%</span></div></label>
                <label class="checkbox"><input id="activity-bubbles" type="checkbox" checked>显示自动动作与工作状态气泡</label>
                <label>点击问候语 <input name="greeting" maxlength="150"></label>
                <button id="reset-pet" type="button">恢复桌宠位置</button>
              </section>
              <section class="setting-group" aria-labelledby="budget-title">
                <h3 id="budget-title">预算与预警</h3>
                <label>今日用量阈值 <input name="thresholds" placeholder="例如 500K，1M，1.5M" maxlength="400"></label>
                <div class="budgets">
                  <label>每日预算 <input name="day" placeholder="500K" maxlength="32" aria-describedby="budget-units"></label>
                  <label>每周预算 <input name="week" placeholder="2M" maxlength="32" aria-describedby="budget-units"></label>
                  <label>每月预算 <input name="month" placeholder="1B" maxlength="32" aria-describedby="budget-units"></label>
                </div>
                <small id="budget-units" class="muted">K = 千，M = 百万，B = 十亿。留空表示不设预算。</small>
              </section>
              <details>
                <summary>模型管理</summary>
                <div class="setting-group">
                  <label>导入模型文件夹 <input id="model-folder" type="file" webkitdirectory multiple></label>
                  <button type="button" id="install-live2d">安装官方 Live2D 运行库</button>
                  <label>从本机安装或更新 Cubism Core <input id="core-file" type="file" accept=".js"></label>
                </div>
              </details>
              <div class="settings-actions">
                <button class="save" type="submit">保存设置</button>
                <p id="preferences-status" class="muted" role="status"></p>
              </div>
            </form>
          </div>
        </section>
      `

      const button = root.querySelector('#pet')
      const modelButton = root.querySelector('#pet-model')
      const bubble = root.querySelector('output')
      const composer = root.querySelector('#chat-form')
      const menu = root.querySelector('#menu')
      const open = root.querySelector('#open-monitor')
      const toggle = root.querySelector('#toggle-pet')
      const posture = root.querySelector('#toggle-posture')
      const openWhaleActions = root.querySelector('#open-whale-actions')
      const openWhaleStickers = root.querySelector('#open-whale-stickers')
      const monitor = root.querySelector('#monitor')
      const close = root.querySelector('#close-monitor')
      const refresh = root.querySelector('#refresh')
      const range = root.querySelector('#range')
      const status = root.querySelector('#status')
      const results = root.querySelector('#results')
      const settingsPanel = root.querySelector('#settings-panel')
      const settingsClose = root.querySelector('#close-settings')
      const settings = root.querySelector('#preferences')
      const saveButton = settings.querySelector('[type="submit"]')
      const settingsStatus = root.querySelector('#preferences-status')
      const activityLabel = root.querySelector('#activity-label')
      const notice = root.querySelector('#notice')
      const lifetime = new AbortController()
      const size = root.querySelector('#pet-size')
      const activityBubbles = root.querySelector('#activity-bubbles')
      let bubbleTimeout
      let importantBubble = false
      let noticeTimeout
      let phaseTimeout
      let reconnect
      let geometryTimer
      let request
      let snapshot
      let snapshotRange
      let preferences = { hidden: false, greeting: '你好，我在这里。' }
      let lastGeometry
      let previousLine
      let lastActivityBubble = 0
      let activityPhase = 'idle'
      let suppressClick = false
      let latestUsage
      let greetCount = 0
      let reporting = false
      const models = connectModels(root, host, savePreferences, lifetime, showWhaleMotionBubble)
      const whaleActions = connectWhaleActionMenu(root, {
        getGallery: models.whaleGallery,
        relayout: () => positionPopup(menu),
        goHome: () => showMenu(true),
        async play(item) {
          showMenu(false)
          focusPet()
          try {
            if (await models.playWhaleAction(item) === false) {
              if (!lifetime.signal.aborted) showNotice('暂时无法播放。')
            }
          } catch {
            if (!lifetime.signal.aborted) showNotice('暂时无法播放。')
          }
        },
      })
      openWhaleActions.addEventListener('click', () => whaleActions.openActions(openWhaleActions))
      openWhaleStickers.addEventListener('click', () => whaleActions.openStickers(openWhaleStickers))
      const dashboard = connectDashboard(root, () => openSettingsPanel(settings.elements.day))
      const chat = connectChat(root, lifetime, showBubble, focusPet)

      function currentPet() {
        return modelButton.hidden ? button : modelButton
      }

      function focusPet() {
        currentPet().focus()
      }

      function currentPosition() {
        return { right: parseFloat(host.style.right) || 20, bottom: parseFloat(host.style.bottom) || 24 }
      }

      function setPetSize(value) {
        host.style.setProperty('--pet-width', `${Math.round(190 * value / 100)}px`)
        host.style.setProperty('--pet-height', `${Math.round(225 * value / 100)}px`)
        root.querySelector('#pet-size-value').textContent = `${value}%`
      }

      function placePet(position) {
        const { width, height } = currentPet().getBoundingClientRect()
        const right = Math.max(8, Math.min(window.innerWidth - width - 8, position?.right ?? 20))
        const bottom = Math.max(8, Math.min(window.innerHeight - height - 8, position?.bottom ?? 24))
        host.style.right = `${right}px`
        host.style.bottom = `${bottom}px`
        positionPopup(menu)
        positionPopup(composer)
        positionPopup(bubble, locateBubble)
      }

      function applyPreferences(value) {
        preferences = value
        button.toggleAttribute('data-compact', value.hidden)
        activityLabel.hidden = value.hidden || !activityLabel.textContent
        toggle.textContent = value.hidden ? '显示桌宠' : '隐藏桌宠'
        host.toggleAttribute('data-pet-hidden', value.hidden)
        models.update(value)
        dashboard.setBudget(value.budget?.day ?? null)
        size.value = value.petScale ?? 100
        activityBubbles.checked = value.activityBubbles !== false
        setPetSize(Number(size.value))
        placePet(value.petPosition)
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
          settings.elements.thresholds.value = value.thresholds.map(tokenInput).join(', ')
          settings.elements.greeting.value = value.greeting
          for (const period of ['day', 'week', 'month']) settings.elements[period].value = tokenInput(value.budget[period])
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

      function hideBubble() {
        window.clearTimeout(bubbleTimeout)
        importantBubble = false
        bubble.hidden = true
        bubble.removeAttribute('data-assistant')
        bubble.removeAttribute('tabindex')
      }

      function showBubble(text, duration, important = false) {
        const assistant = duration === undefined
        if (!assistant && bubble.hasAttribute('data-assistant')) return
        window.clearTimeout(bubbleTimeout)
        importantBubble = important
        bubble.toggleAttribute('data-assistant', assistant)
        if (assistant) bubble.tabIndex = 0
        bubble.textContent = text
        bubble.hidden = false
        positionPopup(bubble, locateBubble)
        if (!assistant) bubbleTimeout = window.setTimeout(hideBubble, duration)
      }

      function showWhaleMotionBubble({ action, text, duration, important, interactive }) {
        if (lifetime.signal.aborted || preferences.hidden || !menu.hidden) return
        if (!interactive && (preferences.activityBubbles === false || (!important && importantBubble))) return
        const resting = action === 'SittingIdle' || action === 'StandingIdle'
        if (!interactive && resting && !bubble.hidden) return
        showBubble(text, duration, important)
      }

      function variant(kind) {
        const options = lines[kind].filter(text => text !== previousLine)
        previousLine = options[Math.floor(Math.random() * options.length)]
        return previousLine
      }

      function todayLine(snapshot) {
        const used = snapshot.today.amounts.totalTokens
        if (used === null) return snapshot.failedSessions || snapshot.today.calls
          ? '今天的总用量暂时读不到。' : '今天还没有已结算的 Token 用量。'
        const partial = snapshot.failedSessions > 0 || snapshot.today.reported.totalTokens < snapshot.today.calls
        const headline = `今天${partial ? '至少' : '已'}用了 ${formatTokenAmount(used)} Token。`
        const limit = preferences.budget?.day
        if (limit == null) return headline
        if (used >= limit) return `${headline} 今天的预算已经用完。`
        return `${headline} 日预算${partial ? '最多' : '还'}剩 ${formatTokenAmount(limit - used)} Token。`
      }

      async function reportToday() {
        if (reporting) return
        reporting = true
        showMenu(false)
        hideBubble()
        showBubble('我看看今天的用量。', 2500, true)
        try {
          const response = await fetch('api/dshpet.usage?days=1', { signal: lifetime.signal, cache: 'no-store' })
          if (!response.ok) throw new Error('usage unavailable')
          latestUsage = await response.json()
          showBubble(todayLine(latestUsage), 6500, true)
        } catch {
          if (!lifetime.signal.aborted) showBubble('现在读不到用量，稍后再问我吧。', 4200, true)
        } finally {
          reporting = false
        }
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
          const { phase } = message
          if (!Object.hasOwn(phases, phase)) return
          const changed = phase !== activityPhase
          if (!changed && !message.completion && !message.failure) return
          if (changed) {
            activityPhase = phase
            activityLabel.textContent = phases[phase]
            activityLabel.hidden = preferences.hidden || !activityLabel.textContent
          }
          const terminal = phase === 'completed' || phase === 'failed'
          const completed = phase === 'completed' || Boolean(message.completion)
          const failed = phase === 'failed' || Boolean(message.failure)
          const bubbleKind = completed ? 'completed' : failed ? 'failed' : phase
          const important = phase === 'waiting' || completed || failed
          const whaleMotionSpeaks = Boolean(models.whaleGallery())
          const total = message.completion?.totalTokens
          const suffix = completed
            ? Number.isSafeInteger(total) && total >= 0
                ? ` 本轮用了 ${formatTokenAmount(total)} Token。`
                : ' 本轮 Token 用量暂不可用。'
            : ''
          const duration = completed ? 5500 : important ? 4200 : 2800
          const outcome = completed ? 'Success' : failed ? 'Fail' : undefined
          if (changed || (whaleMotionSpeaks && outcome)) {
            models.react(phase, outcome ? { outcome, bubble: { suffix, important, duration } } : undefined)
          }
          const now = Date.now()
          if (!whaleMotionSpeaks && !preferences.hidden && preferences.activityBubbles !== false && lines[bubbleKind]
            && (important || now - lastActivityBubble > 16000)) {
            lastActivityBubble = now
            showBubble(variant(bubbleKind) + suffix, duration, important)
          }
          window.clearTimeout(phaseTimeout)
          if (terminal) {
            phaseTimeout = window.setTimeout(() => handleActivity({ type: 'activity', phase: 'idle' }), 5500)
          }
        } else if (message.type === 'alerts') {
          const periods = { day: '每日', week: '每周', month: '每月' }
          const labels = message.alerts.map(alert => {
            const kind = alert.kind === 'threshold' ? '今日用量阈值' : `${periods[alert.period]}预算`
            return `${kind} ${formatTokenAmount(alert.limit)} Token`
          })
          applyPreferences({ ...preferences, hidden: false })
          showMenu(false)
          models.react('alerts')
          showBubble(`已达到 ${labels[0]}${labels.length > 1 ? `（另有 ${labels.length - 1} 项）` : ''}。`, 6500, true)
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
          // The connection will retry with the host's current activity phase.
        } finally {
          if (!lifetime.signal.aborted) {
            handleActivity({ type: 'activity', phase: 'idle' })
            reconnect = window.setTimeout(listenForActivity, 2500)
          }
        }
      }

      function positionPopup(popup, locate = locateMenu) {
        if (popup.hidden) return
        const { left, top } = locate(currentPet().getBoundingClientRect(), popup.getBoundingClientRect(), {
          width: window.innerWidth, height: window.innerHeight,
        })
        Object.assign(popup.style, { left: `${left}px`, top: `${top}px` })
      }

      function showMenu(visible) {
        whaleActions.reset()
        menu.hidden = !visible
        button.setAttribute('aria-expanded', String(visible))
        modelButton.setAttribute('aria-expanded', String(visible))
        if (visible) {
          const hasWhaleGallery = Boolean(models.whaleGallery())
          openWhaleActions.hidden = !hasWhaleGallery
          openWhaleStickers.hidden = !hasWhaleGallery
          const label = models.postureLabel()
          posture.hidden = !label
          if (label) posture.textContent = label
          chat.close(false)
          hideBubble()
          positionPopup(menu)
          open.focus()
        }
      }

      function closeMonitor(restoreFocus = true) {
        if (monitor.hidden) return
        rememberGeometry()
        monitor.hidden = true
        request?.abort()
        if (restoreFocus) focusPet()
      }

      function closeSettingsPanel(restoreFocus = true) {
        if (settingsPanel.hidden) return
        settingsPanel.hidden = true
        if (restoreFocus) focusPet()
      }

      function openSettingsPanel(focus = settingsClose) {
        showMenu(false)
        closeMonitor(false)
        chat.close(false)
        settingsPanel.hidden = false
        focus.focus()
        models.refresh()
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
          latestUsage = data
          snapshotRange = days
          dashboard.render(data, days)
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
        if (suppressClick) return
        if (preferences.hidden) {
          showMenu(menu.hidden)
          return
        }
        showMenu(false)
        chat.close(false)
        hideBubble()
        const custom = preferences.greeting && preferences.greeting !== '你好，我在这里。'
        const recentlyRead = latestUsage && Date.now() - latestUsage.generatedAt < 5 * 60 * 1000
          && new Date(latestUsage.generatedAt).toDateString() === new Date().toDateString()
        greetCount += 1
        const greeting = custom ? { text: preferences.greeting, duration: 3000 }
          : recentlyRead && greetCount % 3 === 0 ? { text: todayLine(latestUsage), duration: 5500 } : undefined
        if (models.whaleInteraction('tap', greeting)) return
        models.react('tap')
        showBubble(greeting?.text ?? variant('greet'), greeting?.duration ?? 3000)
      }
      function contextMenu(event) {
        event.preventDefault()
        showMenu(menu.hidden)
      }
      function menuKey(event) {
        if (event.key === 'Escape' && bubble.hasAttribute('data-assistant')) {
          event.preventDefault()
          hideBubble()
          return
        }
        if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
        event.preventDefault()
        showMenu(true)
      }
      button.addEventListener('click', greet)
      button.addEventListener('contextmenu', contextMenu)
      button.addEventListener('keydown', menuKey)
      modelButton.addEventListener('click', greet)
      modelButton.addEventListener('dblclick', () => models.whaleInteraction('jump'))
      modelButton.addEventListener('contextmenu', contextMenu)
      modelButton.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          greet()
        } else {
          menuKey(event)
        }
      })

      for (const target of [button, modelButton]) {
        let start
        target.addEventListener('pointerdown', event => {
          if (event.button !== 0) return
          start = {
            id: event.pointerId, x: event.clientX, y: event.clientY,
            ...currentPosition(),
            moved: false,
          }
          target.setPointerCapture(event.pointerId)
        })
        target.addEventListener('pointermove', event => {
          if (start?.id !== event.pointerId) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (!start.moved && Math.hypot(dx, dy) < 6) return
          if (!start.moved) {
            showMenu(false)
            if (target === modelButton) models.whaleInteraction('dragged')
          }
          start.moved = true
          placePet({ right: start.right - dx, bottom: start.bottom - dy })
        })
        target.addEventListener('lostpointercapture', () => {
          if (start?.moved) {
            if (target === modelButton) models.whaleInteraction('drop')
            suppressClick = true
            window.setTimeout(() => { suppressClick = false }, 0)
            void savePreferences({ petPosition: currentPosition() }).catch(() => showNotice('无法保存桌宠位置。'))
          }
          start = undefined
        })
      }

      window.addEventListener('resize', () => placePet(preferences.petPosition), { signal: lifetime.signal })
      size.addEventListener('input', () => setPetSize(Number(size.value)))
      size.addEventListener('change', () => {
        void savePreferences({ petScale: Number(size.value) }).catch(() => showNotice('无法保存角色大小。'))
      })
      activityBubbles.addEventListener('change', () => {
        void savePreferences({ activityBubbles: activityBubbles.checked }).catch(() => showNotice('无法保存气泡设置。'))
      })
      root.querySelector('#reset-pet').addEventListener('click', () => {
        void savePreferences({ petPosition: null, petScale: 100 }).catch(() => showNotice('无法恢复角色位置。'))
      })
      root.querySelector('#open-chat').addEventListener('click', () => {
        showMenu(false)
        closeMonitor(false)
        closeSettingsPanel(false)
        chat.open()
        positionPopup(composer)
      })
      root.querySelector('#open-settings').addEventListener('click', () => openSettingsPanel())
      root.querySelector('#report-today').addEventListener('click', reportToday)
      posture.addEventListener('click', async () => {
        showMenu(false)
        focusPet()
        if (!await models.togglePosture() && !lifetime.signal.aborted) showNotice('角色动作暂时无法播放。')
      })
      open.addEventListener('click', () => {
        showMenu(false)
        closeSettingsPanel(false)
        chat.close(false)
        monitor.hidden = false
        close.focus()
        if (!snapshot || snapshotRange !== range.value) void refreshUsage()
      })
      toggle.addEventListener('click', async () => {
        try {
          await savePreferences({ hidden: !preferences.hidden })
          showMenu(false)
          focusPet()
        } catch {
          if (!lifetime.signal.aborted) showNotice('无法保存桌宠显示状态。')
        }
      })
      settings.addEventListener('submit', async event => {
        event.preventDefault()
        const raw = settings.elements.thresholds.value.trim()
        const parts = raw ? raw.split(/[,，]/).map(value => value.trim()) : []
        const thresholds = parts.map(parseTokenAmount)
        const periods = ['day', 'week', 'month']
        const budget = Object.fromEntries(periods.map(period => [period, parseTokenAmount(settings.elements[period].value)]))
        if (parts.length > 20 || thresholds.includes(null) || periods.some(period =>
          settings.elements[period].value.trim() && budget[period] === null)) {
          settingsStatus.textContent = '请填整数 Token，例如 500K、1.5M 或 2B。最多可设 20 个阈值。'
          return
        }

        saveButton.disabled = true
        settingsStatus.textContent = '正在保存…'
        try {
          await savePreferences({ thresholds, budget, greeting: settings.elements.greeting.value })
          settings.elements.thresholds.value = preferences.thresholds.map(tokenInput).join(', ')
          for (const period of periods) settings.elements[period].value = tokenInput(preferences.budget[period])
          settings.elements.greeting.value = preferences.greeting
          settingsStatus.textContent = '已保存。'
        } catch {
          if (!lifetime.signal.aborted) settingsStatus.textContent = '设置保存失败，请重试。'
        } finally {
          saveButton.disabled = false
        }
      })
      close.addEventListener('click', () => closeMonitor())
      monitor.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeMonitor()
      })
      settingsClose.addEventListener('click', () => closeSettingsPanel())
      settingsPanel.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeSettingsPanel()
      })
      bubble.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return
        hideBubble()
        focusPet()
      })
      menu.addEventListener('keydown', event => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          showMenu(false)
          focusPet()
          if (event.key === 'Escape') event.preventDefault()
          return
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const menuItems = [...menu.querySelectorAll('button')].filter(item => !item.closest('[hidden]'))
        const index = menuItems.indexOf(root.activeElement)
        const delta = event.key === 'ArrowUp' ? -1 : 1
        const next = { Home: 0, End: menuItems.length - 1 }[event.key]
          ?? (index + delta + menuItems.length) % menuItems.length
        menuItems[next].focus()
      })
      refresh.addEventListener('click', refreshUsage)
      range.addEventListener('change', refreshUsage)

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
      const petObserver = new ResizeObserver(() => placePet(currentPosition()))
      petObserver.observe(host)
      drag.addEventListener('lostpointercapture', rememberGeometry)
      document.addEventListener('pointerdown', event => {
        const path = event.composedPath()
        if (!path.includes(composer)) chat.close(false)
        if (!path.includes(host)) {
          if (!menu.hidden) showMenu(false)
          if (bubble.hasAttribute('data-assistant')) hideBubble()
        }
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
        petObserver.disconnect()
        host.remove()
      }
    }

    function apply(ctx) {
      ctx.effect(mountPet)
    }

    return { name: 'dshpet', apply }
  }
})
