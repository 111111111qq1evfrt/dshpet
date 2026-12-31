const workActions = { working: 'Thinking', tool: 'Typing', waiting: 'Waiting' }
const sleepDelay = 10 * 60 * 1000

export function createWhaleFlow(play, {
  setTimer = window.setTimeout.bind(window),
  clearTimer = window.clearTimeout.bind(window),
  idleDelay = () => 45000 + Math.random() * 30000,
} = {}) {
  let visible = false
  let posture = 'standing'
  let idlePosture = posture
  let phase = 'idle'
  let current
  let busy = false
  let dragging = false
  let sleepy = false
  let idleTimer
  let sleepTimer
  let gesture
  let outcome

  function stopIdleTimer() {
    clearTimer(idleTimer)
    idleTimer = undefined
  }

  function resetSleepTimer() {
    clearTimer(sleepTimer)
    sleepTimer = undefined
    sleepy = false
  }

  function playLoop(action, options) {
    if (current === action) return
    current = action
    play(action, options)
  }

  function oneShot(action, options, done) {
    current = action
    busy = true
    play(action, { ...options, after() {
      busy = false
      done?.()
      settle()
    } })
  }

  function moveTo(next) {
    if (posture === next) return false
    const action = posture === 'asleep' ? 'WakeUp' : next === 'seated' ? 'SitDown' : 'StandUp'
    const destination = posture === 'asleep' ? 'seated' : next
    oneShot(action, {}, () => { posture = destination })
    return true
  }

  function settle() {
    if (!visible || busy || dragging) return
    const work = workActions[phase]
    if (outcome || gesture || work || sleepy) stopIdleTimer()
    if (outcome) {
      if (moveTo('seated')) return
      const { action, bubble } = outcome
      outcome = undefined
      idlePosture = 'seated'
      oneShot(action, { bubble })
      return
    }
    if (gesture) {
      if (posture === 'asleep' || gesture.standing) {
        if (moveTo(gesture.standing ? 'standing' : 'seated')) return
      }
      const { action, bubble, standing, interactive } = gesture
      gesture = undefined
      if (standing) idlePosture = 'standing'
      oneShot(action, { bubble, interactive })
      return
    }
    if (work) {
      if (moveTo('seated')) return
      idlePosture = 'seated'
      playLoop(work)
      return
    }
    if (sleepy) {
      if (posture === 'asleep') {
        playLoop('SleepBreathing')
      } else if (!moveTo('seated')) {
        oneShot('Sleep', {}, () => { posture = 'asleep' })
      }
      return
    }
    if (moveTo(idlePosture)) return
    playLoop(posture === 'standing' ? 'StandingIdle' : 'SittingIdle')
    idleTimer ??= setTimer(() => {
      idleTimer = undefined
      idlePosture = posture === 'standing' ? 'seated' : 'standing'
      settle()
    }, idleDelay())
    sleepTimer ??= setTimer(() => {
      sleepy = true
      settle()
    }, sleepDelay)
  }

  return {
    show(next) {
      visible = next
      if (visible) {
        settle()
        return
      }
      resetSleepTimer()
      stopIdleTimer()
      current = gesture = outcome = undefined
      busy = dragging = false
      play(null)
    },
    task(next, result) {
      phase = next
      resetSleepTimer()
      stopIdleTimer()
      if (result && visible) outcome = result
      settle()
    },
    gesture(action, { standing = false, interactive = true, bubble } = {}) {
      if (!visible) return
      resetSleepTimer()
      gesture = { action, standing, interactive, bubble }
      settle()
    },
    drag() {
      if (!visible) return
      resetSleepTimer()
      stopIdleTimer()
      dragging = true
      busy = false
      gesture = undefined
      playLoop('Dragged', { interactive: true })
    },
    drop() {
      if (!dragging) return
      dragging = false
      oneShot('Fall', { interactive: true }, () => {
        oneShot('Land', {})
      })
    },
  }
}
