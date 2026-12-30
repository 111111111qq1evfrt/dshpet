const route = 'api/dshpet.assistant'

export const chatStyles = `
  #chat-form {
    position: fixed;
    z-index: 3;
    box-sizing: border-box;
    width: min(310px, calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    overflow: auto;
    gap: 7px;
    margin: 0;
    padding: 8px;
    border: 1px solid var(--pet-border);
    background: var(--pet-panel);
    border-radius: 10px;
    box-shadow: 0 6px 22px #0003;
  }
  .chat-entry { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 6px; }
  #chat-question {
    box-sizing: border-box;
    width: 100%;
    min-height: 34px;
    max-height: 96px;
    resize: none;
    padding: 7px 8px;
    border: 1px solid var(--pet-border);
    border-radius: 6px;
    background: var(--pet-panel);
    color: inherit;
    font: inherit;
  }
  #send-chat { padding: 7px 10px; background: var(--pet-accent); }
  #chat-form .chat-usage { display: flex; align-items: center; gap: 5px; color: var(--pet-muted); font-size: 12px; }
`

export const chatMarkup = `
  <form id="chat-form" aria-label="问问桌宠" hidden>
    <div class="chat-entry">
      <label><span class="sr-only">问桌宠的问题</span><textarea id="chat-question" rows="1" maxlength="650" placeholder="问问桌宠…" required></textarea></label>
      <button id="send-chat" type="submit" disabled>发送</button>
    </div>
    <label class="chat-usage"><input id="chat-include" type="checkbox">附带今日用量与日预算</label>
  </form>
`

export function connectChat(root, lifetime, speak, onClose) {
  const form = root.querySelector('#chat-form')
  const question = root.querySelector('#chat-question')
  const include = root.querySelector('#chat-include')
  const send = root.querySelector('#send-chat')
  let history = []
  let ready = false
  let checking = false
  let asking = false

  function updateSendButton() {
    send.disabled = checking || asking || !ready
  }

  async function checkConfig() {
    if (checking) return
    checking = true
    updateSendButton()
    try {
      const response = await fetch(route, { signal: lifetime.signal, cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      ready = data.ready === true
      if (!ready && !form.hidden) speak('请在本地 ai.local.json 填写 apiKey 后重新打开。')
    } catch (error) {
      ready = false
      if (!lifetime.signal.aborted && !form.hidden) speak(error.message || '无法读取桌宠 AI 配置。')
    } finally {
      checking = false
      updateSendButton()
    }
  }

  function close(restoreFocus = true) {
    if (form.hidden) return
    form.hidden = true
    if (restoreFocus) onClose()
  }

  form.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    close()
  })
  question.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
    event.preventDefault()
    if (!send.disabled) form.requestSubmit()
  })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const content = question.value.trim()
    if (send.disabled || !content) return
    asking = true
    updateSendButton()
    question.value = ''
    close()
    const user = { role: 'user', content }
    speak('桌宠正在想…')
    try {
      const response = await fetch(route, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ history: [...history, user], includeUsage: include.checked }),
        signal: lifetime.signal,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      if (typeof data.answer !== 'string' || !data.answer.trim()) throw new Error('桌宠没有收到可显示的回复。')
      if (lifetime.signal.aborted) return
      history = [...history, user, { role: 'assistant', content: data.answer }].slice(-6)
      speak(data.answer)
    } catch (error) {
      if (!lifetime.signal.aborted) {
        question.value = content
        speak(error.message || '暂时没有收到回复。')
      }
    } finally {
      asking = false
      updateSendButton()
    }
  })

  return {
    close,
    open() {
      if (asking) {
        speak('桌宠正在想…')
        return
      }
      form.hidden = false
      question.focus({ preventScroll: true })
      void checkConfig()
    },
  }
}
