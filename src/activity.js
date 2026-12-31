import { createTurnUsage } from './usage.js'

const ongoingPhases = new Map([
  ['turn/start', 'working'], ['step/start', 'working'], ['approval/decided', 'working'],
  ['tool/call', 'tool'], ['tool/result', 'working'], ['approval/asked', 'waiting'],
])

export function createActivityChannel() {
  const active = new Map()
  const turns = new Map()
  const clients = new Set()
  const encoder = new TextEncoder()

  function phase() {
    const values = [...active.values()]
    return ['waiting', 'tool', 'working'].find(value => values.includes(value)) ?? 'idle'
  }

  function publish(message) {
    const data = encoder.encode(JSON.stringify(message) + '\n')
    for (const client of clients) {
      if (client.desiredSize > 0) client.enqueue(data)
    }
  }

  function observe(sessionId, event) {
    const turn = event.data?.turn
    if (event.type === 'turn/start' && Number.isSafeInteger(turn)) {
      turns.set(sessionId, { turn, usage: createTurnUsage() })
    }
    const tracked = turns.get(sessionId)
    if (tracked && turn === tracked.turn) tracked.usage.observe(event)

    const stage = ongoingPhases.get(event.type)
    if (stage) {
      const before = phase()
      active.set(sessionId, stage)
      const after = phase()
      if (before !== after) publish({ type: 'activity', phase: after })
    } else if (event.type === 'turn/end') {
      active.delete(sessionId)
      turns.delete(sessionId)
      const ending = event.data?.reason?.kind
      const current = phase()
      const finished = ending === 'completed' ? 'completed' : ['error', 'max-tokens'].includes(ending) ? 'failed' : 'idle'
      const message = { type: 'activity', phase: current === 'idle' ? finished : current }
      if (finished === 'completed') {
        message.completion = { totalTokens: tracked && turn === tracked.turn ? tracked.usage.total() : null }
      } else if (finished === 'failed' && current !== 'idle') {
        message.failure = true
      }
      publish(message)
    }
  }

  function remove(sessionId) {
    turns.delete(sessionId)
    if (active.delete(sessionId)) publish({ type: 'activity', phase: phase() })
  }

  function stream(signal) {
    let current
    function close() {
      signal.removeEventListener('abort', close)
      if (clients.delete(current)) current.close()
    }

    return new ReadableStream({
      start(controller) {
        current = controller
        controller.enqueue(encoder.encode(JSON.stringify({ type: 'activity', phase: phase() }) + '\n'))
        clients.add(controller)
        if (signal.aborted) close()
        else signal.addEventListener('abort', close, { once: true })
      },
      cancel() {
        signal.removeEventListener('abort', close)
        clients.delete(current)
      },
    })
  }

  function close() {
    for (const client of clients) client.close()
    clients.clear()
    active.clear()
    turns.clear()
  }

  return { observe, remove, stream, publish, close }
}
