import assert from 'node:assert/strict'
import test from 'node:test'
import { createDragonMotion } from '../src/dragon-motion.js'

const dragonRig = ['ParamDragonMouseX', 'ParamDragonKeyIndex', 'ParamDragonTailBase']

test('body animation only applies to the seated dragon rig', () => {
  assert.equal(createDragonMotion(['ParamAngleX', 'ParamEyeLOpen', 'ParamBreath']), null)
  const motion = createDragonMotion(dragonRig)
  assert.notDeepEqual(motion.advance(0), motion.advance(700))
})

test('dragon taps produce distinct reactions and return to the activity pose', () => {
  const hop = createDragonMotion(dragonRig)
  const tilt = createDragonMotion(dragonRig)
  const idle = createDragonMotion(dragonRig)
  hop.react('tap', 0)
  tilt.react('tap', 1)

  const hopped = hop.advance(475)
  const tilted = tilt.advance(475)
  const rest = idle.advance(475)
  assert.ok(hopped.y < rest.y - 0.07)
  assert.ok(tilted.rotation > rest.rotation + 0.09)
  assert.deepEqual(hop.advance(600), idle.advance(600))

  tilt.react('waiting')
  assert.notEqual(tilt.advance(0).rotation, idle.advance(0).rotation)
})
