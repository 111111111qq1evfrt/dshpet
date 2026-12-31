import assert from 'node:assert/strict'
import test from 'node:test'
import { createReactionSelector, postureGroups } from '../src/live2d-reactions.js'

const motion = [{}]
const expressions = (...names) => names.map(Name => ({ Name }))

test('models with only an idle motion react to taps with varied facial expressions', () => {
  const react = createReactionSelector({
    Motions: { Idle: motion },
    Expressions: expressions('Smile', 'Wink', 'Surprise'),
  }, () => 0)

  assert.deepEqual(react('tap'), { motion: undefined, expression: 'Smile' })
  assert.deepEqual(react('tap'), { motion: undefined, expression: 'Wink' })
  assert.equal(react('waiting').expression, 'Surprise')
  assert.equal(react('completed').expression, 'Smile')
  assert.equal(react('working').expression, undefined)
  assert.deepEqual(react('idle'), {})
})

test('Q model varies click motions and keeps unrelated props out of facial reactions', () => {
  const react = createReactionSelector({
    Motions: { Idle: motion, Hammer: motion, BubbleGum: motion, SprayWater: motion },
    Expressions: expressions('圆眼镜', '开心兴奋', '脸红', '问号', '大哭', '感叹号'),
  }, () => 0)

  assert.deepEqual(react('tap'), { motion: { group: 'Hammer', index: 0 }, expression: '开心兴奋' })
  assert.deepEqual(react('tap'), { motion: { group: 'BubbleGum', index: 0 }, expression: '脸红' })
  assert.deepEqual(react('waiting'), { motion: undefined, expression: '问号' })
  assert.deepEqual(react('failed'), { motion: undefined, expression: '大哭' })
  assert.deepEqual(react('alerts'), { motion: undefined, expression: '感叹号' })
  assert.deepEqual(react('tool'), { motion: undefined, expression: undefined })
})

test('named actions take precedence and multiple motions in one group can alternate', () => {
  const react = createReactionSelector({
    Motions: { Idle_2: motion, TouchHead: [{}, {}], Thinking: motion, Failed: motion, Hammer: motion },
  }, () => 0)

  assert.deepEqual(react('tap').motion, { group: 'TouchHead', index: 0 })
  assert.deepEqual(react('tap').motion, { group: 'TouchHead', index: 1 })
  assert.deepEqual(react('working').motion, { group: 'Thinking', index: 0 })
  assert.deepEqual(react('failed').motion, { group: 'Failed', index: 0 })
})

test('posture controls require both transitions and both idle poses', () => {
  const transitions = { StandUp: motion, SitDown: motion, StandingIdle: motion }
  assert.deepEqual(postureGroups({ Motions: transitions }), [])
  const references = { Motions: { ...transitions, SittingIdle: motion, Hammer: motion } }
  assert.equal(postureGroups(references).length, 4)
  assert.equal(createReactionSelector(references, () => 0)('tap').motion.group, 'Hammer')
})
