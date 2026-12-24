const route = 'api/dshpet.assistant'

export const chatStyles = `
  #chat {
    position: absolute;
    right: 0;
    bottom: calc(100% + 10px);
    z-index: 2;
    box-sizing: border-box;
    width: min(350px, calc(100vw - 32px));
    max-height: min(450px, calc(100vh - 80px));
    overflow: auto;
    border: 1px solid var(--pet-border);
    background: var(--pet-panel);
    border-radius: 13px;
    box-shadow: 0 12px 36px #0004;
  }
  #chat header { padding: 9px 12px; }
  .chat-main { padding: 8px 12px 12px; }
  #chat-status { color: var(--pet-muted); font-size: 12px; }
  #chat-log { display: grid; gap: 6px; max-height: 170px; overflow: auto; }
  #chat-log p { max-width: 88%; border-radius: 9px; margin: 0; padding: 7px 9px; background: var(--usage-wash); overflow-wrap: anywhere; white-space: pre-wrap; }
  #chat-log p[data-role='user'] { justify-self: end; background: var(--pet-accent); }
  #chat-form { margin-top: 8px; gap: 6px; }
  #chat-question { width: 100%; box-sizing: border-box; min-height: 43px; max-height: 110px; resize: vertical; padding: 7px 8px; font: inherit; color: inherit; background: var(--pet-panel); border: 1px solid var(--pet-border); border-radius: 7px; }
  .chat-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 7px; }
  #chat-form .chat-actions label { display: flex; gap: 5px; align-items: center; color: var(--pet-muted); font-size: 12px; }
`

export const chatMarkup = `
  <section id="chat" aria-labelledby="chat-title" hidden>
    <header><h2 id="chat-title">问问桌宠</h2><button id="close-chat" type="button" aria-label="关闭桌宠问答">关闭</button></header>
    <div class="chat-main">
      <p id="chat-status" role="status">正在读取本地配置…</p>
      <div id="chat-log" role="log" aria-label="桌宠问答消息"></div>
      <form id="chat-form">
        <label><span class="sr-only">问题</span><textarea id="chat-question" maxlength="650" placeholder="想问点什么？" required></textarea></label>
        <div class="chat-actions">
          <label><input id="chat-include" type="checkbox">附带今日用量与日预算</label>
          <button id="send-chat" type="submit" disabled>发送</button>
        </div>
      </form>
    </div>
  </section>
`

export function connectChat(root, lifetime, speak, onClose) {
  const panel = root.querySelector('#chat')
  const close = root.querySelector('#close-chat')
  const form = root.querySelector('#chat-form')
  const question = root.querySelector('#chat-question')
  const include = root.querySelector('#chat-include')
  const send = root.querySelector('#send-chat')
  const status = root.querySelector('#chat-status')
  const log = root.querySelector('#chat-log')
  const history = []
  let ready = false
  let asking

  async function checkConfig() {
    send.disabled = true
    try {
      const response = await fetch(route, { signal: lifetime.signal, cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      ready = data.ready
      status.textContent = ready ? `通过 Agnes 发送 · ${data.model}` : '请在本地 ai.local.json 填写 apiKey 后重新打开。'
    } catch (error) {
      ready = false
      if (!lifetime.signal.aborted) status.textContent = error.message || '无法读取桌宠 AI 配置。'
    } finally {
      send.disabled = !ready || Boolean(asking)
    }
  }

  function append(role, content) {
    const message = document.createElement('p')
    message.dataset.role = role
    message.textContent = content
    log.append(message)
    log.scrollTop = log.scrollHeight
  }

  function dismiss(restoreFocus = true) {
    if (panel.hidden) return
    asking?.abort()
    panel.hidden = true
    if (restoreFocus) onClose()
  }

  close.addEventListener('click', () => dismiss())
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') dismiss() })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const content = question.value.trim()
    if (!ready || asking || !content) return
    const controller = new AbortController()
    asking = controller
    send.disabled = true
    const user = { role: 'user', content }
    status.textContent = '桌宠正在想…'
    try {
      const response = await fetch(route, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ history: [...history.slice(-6), user], includeUsage: include.checked }),
        signal: AbortSignal.any([controller.signal, lifetime.signal]),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      if (controller.signal.aborted) return
      history.push(user, { role: 'assistant', content: data.answer })
      append('user', content)
      append('assistant', data.answer)
      question.value = ''
      status.textContent = ''
      speak(data.answer)
    } catch (error) {
      if (!controller.signal.aborted && !lifetime.signal.aborted) status.textContent = error.message || '暂时没有收到回复。'
    } finally {
      if (asking === controller) asking = undefined
      send.disabled = !ready
    }
  })

  return {
    close: dismiss,
    open() {
      panel.hidden = false
      question.focus()
      void checkConfig()
    },
  }
}
