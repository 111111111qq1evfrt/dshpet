import assert from 'node:assert/strict'
import test from 'node:test'
import { createWhaleFlow } from '../src/whale-flow.js'

function setup() {
  const timers = new Map()
  let playing
  const flow = createWhaleFlow((action, options) => { playing = { action, ...options } }, {
    setTimer(handler, delay) {
      const key = Symbol()
      timers.set(key, { handler, delay })
      return key
    },
    clearTimer: key => timers.delete(key),
    idleDelay: () => 45000,
  })
  flow.show(true)
  return {
    flow,
    current: () => playing.action,
    finish(action) {
      assert.equal(playing.action, action)
      playing.after()
    },
    elapse(delay) {
      const next = [...timers].find(([, timer]) => timer.delay === delay)
      assert.ok(next)
      timers.delete(next[0])
      next[1].handler()
    },
  }
}

test('the whale finishes posture transitions before playing the latest work state and outcome', () => {
  const { flow, current, finish } = setup()
  assert.equal(current(), 'StandingIdle')
  flow.task('working')
  flow.task('tool')
  finish('SitDown')
  assert.equal(current(), 'Typing')
  flow.task('working', { action: 'Success' })
  finish('Success')
  assert.equal(current(), 'Thinking')
  flow.task('idle', { action: 'Fail' })
  finish('Fail')
  assert.equal(current(), 'SittingIdle')
})

test('standing previews return to standing, and a new task wakes a sleeping whale before typing', () => {
  const { flow, current, finish, elapse } = setup()
  elapse(45000)
  finish('SitDown')
  flow.gesture('Dance', { standing: true })
  finish('StandUp')
  finish('Dance')
  assert.equal(current(), 'StandingIdle')
  elapse(10 * 60000)
  finish('SitDown')
  finish('Sleep')
  assert.equal(current(), 'SleepBreathing')
  flow.task('tool')
  finish('WakeUp')
  assert.equal(current(), 'Typing')
})

test('dragging interrupts playback and returns to the still-active task after landing', () => {
  const { flow, current, finish } = setup()
  flow.task('working')
  finish('SitDown')
  flow.drag()
  assert.equal(current(), 'Dragged')
  flow.task('waiting')
  assert.equal(current(), 'Dragged')
  flow.drop()
  finish('Fall')
  finish('Land')
  assert.equal(current(), 'Waiting')
})
