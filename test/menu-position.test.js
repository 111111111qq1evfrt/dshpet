import assert from 'node:assert/strict'
import test from 'node:test'
import { locateBubble, locateMenu } from '../src/menu-position.js'

const menu = { width: 132, height: 144 }
const viewport = { width: 640, height: 540 }

test('places the menu on the left and uses the right side when the left side is too narrow', () => {
  assert.deepEqual(locateMenu({ left: 430, right: 620, top: 300, bottom: 525, height: 225 }, menu, viewport),
    { left: 290, top: 340.5 })
  assert.deepEqual(locateMenu({ left: 10, right: 200, top: 16, bottom: 241, height: 225 }, menu, viewport),
    { left: 208, top: 56.5 })
})

test('avoids the pet vertically when neither side fits and clamps the menu inside the viewport', () => {
  assert.deepEqual(locateMenu({ left: 48, right: 238, top: 225, bottom: 450, height: 225 }, menu, { width: 280, height: 460 }),
    { left: 48, top: 73 })
  assert.deepEqual(locateMenu({ left: 460, right: 630, top: 498, bottom: 532, height: 34 }, menu, viewport),
    { left: 320, top: 388 })
})

test('anchors a reply above the pet and places it below when the pet is near the top', () => {
  const bubble = { width: 300, height: 174 }
  assert.deepEqual(locateBubble({ left: 435, right: 625, top: 300, bottom: 525, height: 225 }, bubble, viewport),
    { left: 325, top: 118 })
  assert.deepEqual(locateBubble({ left: 8, right: 198, top: 12, bottom: 237, height: 225 }, bubble, viewport),
    { left: 8, top: 245 })
})
