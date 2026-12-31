import { connectWhaleStickers } from './whale-stickers.js'
import { createWhaleFlow } from './whale-flow.js'
import { sharesWhaleMotionBubble, whaleMotionLines } from './whale-motion-bubbles.js'

const clickMotions = ['PatHead', 'PokeCheek', 'PullTail']

function sample(segments, time) {
  let previousTime = segments[0]
  let previousValue = segments[1]
  for (let index = 2; index + 2 < segments.length; index += 3) {
    if (segments[index] !== 0) break
    const nextTime = segments[index + 1]
    const nextValue = segments[index + 2]
    if (time <= nextTime) {
      const progress = nextTime === previousTime ? 1 : (time - previousTime) / (nextTime - previousTime)
      return previousValue + (nextValue - previousValue) * progress
    }
    previousTime = nextTime
    previousValue = nextValue
  }
  return previousValue
}

export function spriteKeyframes(action, template, duration, movement) {
  const curves = new Map((template?.Curves ?? []).map(curve => [curve.Id, curve.Segments]))
  const walking = ['WalkLeft', 'WalkRight', 'Run'].includes(action)
  const facing = action === 'WalkLeft' ? -1 : 1
  return Array.from({ length: 13 }, (_, index) => {
    const progress = index / 12
    const time = progress * duration
    const value = key => curves.has(key) ? sample(curves.get(key), time) : 0
    const body = Math.max(-1, Math.min(1, value('ParamBodyUpDown')))
    const sway = Math.sin(progress * Math.PI * 2) * (movement === 'sway' ? 3 : movement === 'look' ? 1.7 : 0)
    const angle = Math.max(-9, Math.min(9, value('ParamBodyAngleZ') * .4 + value('ParamAngleZ') * .22 + sway))
    const bob = walking ? Math.sin(progress * Math.PI * 4) * 1.1 : body * -6
    const x = walking ? (progress - .5) * 24 * facing : 0
    const scale = action === 'StandUp' ? .89 + progress * .11 : action === 'SitDown' ? 1 - progress * .11 : 1
    const breath = movement === 'breathe' ? Math.sin(progress * Math.PI) * .018
      : action.endsWith('Idle') ? Math.max(0, Math.min(1, value('ParamBreath'))) * .012 : 0
    return { transform: `translate(${x}%, ${bob}%) rotate(${angle}deg) scale(${facing * scale}, ${scale + breath})` }
  })
}
export async function mountWhaleSprite(target, manifest, assetURL, signal, onMotion) {
  const { clips, motions, stickers } = manifest
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const stage = document.createElement('div')
  stage.className = 'whale-sprite'
  stage.setAttribute('aria-hidden', 'true')

  const assets = new Map()
  let visible = false
  let revision = 0
  let timer
  let current
  let outgoing
  let fadeTimer
  let previousMotion
  let previousLine
  let previousClick
  let covering = false

  const active = () => visible && !document.hidden && !signal.aborted
  const stickerPlayer = connectWhaleStickers(target, manifest, assetURL, active, showing => {
    covering = showing
    stage.toggleAttribute('data-covered', showing)
  })

  function cached(file, read) {
    const found = assets.get(file)
    assets.delete(file)
    const result = found ?? fetch(assetURL(file), { signal }).then(response => {
      if (!response.ok) throw new Error('暂时无法读取动作素材。')
      return read(response)
    }).catch(error => {
      if (assets.get(file) === result) assets.delete(file)
      throw error
    })
    if (assets.size >= 10) assets.delete(assets.keys().next().value)
    assets.set(file, result)
    return result
  }

  async function frame(file, animated) {
    const image = new Image()
    image.alt = ''
    const url = animated ? URL.createObjectURL(await cached(file, response => response.blob())) : undefined
    try {
      image.src = url ?? assetURL(file)
      await image.decode()
      return { image, url }
    } catch (error) {
      if (url) URL.revokeObjectURL(url)
      throw error
    }
  }

  function remove(entry) {
    entry?.image.remove()
    if (entry?.url) URL.revokeObjectURL(entry.url)
  }

  function clearOutgoing() {
    window.clearTimeout(fadeTimer)
    remove(outgoing)
    outgoing = undefined
  }

  function present(entry) {
    clearOutgoing()
    outgoing = current
    current = entry
    stage.append(entry.image)
    if (!outgoing) return
    if (reducedMotion.matches || covering) {
      clearOutgoing()
      return
    }
    outgoing.image.style.zIndex = '1'
    outgoing.image.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
    entry.image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 })
    fadeTimer = window.setTimeout(clearOutgoing, 170)
  }

  function announce(action, choices, interactive, bubble) {
    const previous = previousMotion
    previousMotion = action
    if (covering || (!interactive && previous === action) || sharesWhaleMotionBubble(previous, action)) return
    const alternatives = choices?.filter(text => text !== previousLine)
    const text = bubble?.text ?? (alternatives?.length
      ? alternatives[Math.floor(Math.random() * alternatives.length)]
      : choices?.[0] ?? whaleMotionLines[action])
    if (!text) return
    previousLine = text
    onMotion?.({
      action,
      text: text + (bubble?.suffix ?? ''),
      duration: bubble?.duration ?? (action === 'Waiting' ? 4200 : 3000),
      important: bubble?.important ?? action === 'Waiting',
      interactive,
    })
  }

  async function play(action, { after, interactive = false, bubble } = {}) {
    window.clearTimeout(timer)
    const id = ++revision
    if (!action) {
      previousMotion = undefined
      clearOutgoing()
      remove(current)
      current = undefined
      return
    }
    if (action !== 'StandingIdle' && action !== 'SittingIdle' && action !== 'SleepBreathing') stickerPlayer.stop()
    const clip = clips[action === 'Waiting' ? 'Thinking' : action]
    const legacy = motions[action] ?? motions.StandingIdle
    const still = reducedMotion.matches
    const alive = () => id === revision && active()
    try {
      const entry = clip
        ? await frame(still ? clip.still : clip.image, !still).catch(() => frame(clip.still, false))
        : await frame(legacy.image, false)
      if (!alive()) {
        remove(entry)
        return
      }
      stage.dataset.action = action
      stage.dataset.effect = action === 'Bubble' ? '○' : ''
      present(entry)
      if (!clip && !still) {
        const motion = await cached(legacy.template, response => response.json()).catch(() => null)
        if (!alive()) return
        entry.image.animate(spriteKeyframes(action, motion, legacy.duration, legacy.movement), {
          duration: legacy.duration * 1000,
          iterations: after ? 1 : Infinity,
          easing: 'linear',
        })
      }
      announce(action, action === 'Waiting' ? undefined : clip?.bubbles, interactive, bubble)
      if (after) timer = window.setTimeout(after, clip ? (still ? 1000 : clip.durationMs + 50) : legacy.duration * 1000)
    } catch {
      if (alive() && after) timer = window.setTimeout(after, 120)
    }
  }

  const flow = createWhaleFlow(play)
  function visibilityChanged() {
    if (active()) stickerPlayer.preload()
    else stickerPlayer.stop()
    flow.show(active())
  }
  function motionPreferenceChanged() {
    flow.show(false)
    visibilityChanged()
  }

  const first = await frame(clips.StandingIdle.still, false)
  signal.throwIfAborted()
  present(first)
  target.append(stage)
  const upcoming = ['StandingIdle', 'SitDown', 'SittingIdle', 'StandUp', 'Typing', 'Thinking']
  if (!reducedMotion.matches) for (const action of upcoming) {
    void cached(clips[action].image, response => response.blob()).catch(() => {})
  }
  document.addEventListener('visibilitychange', visibilityChanged)
  reducedMotion.addEventListener('change', motionPreferenceChanged)

  return {
    gallery: { stickers },
    show(next) {
      if (visible === next) return
      visible = next
      visibilityChanged()
    },
    react(next, { outcome, bubble } = {}) {
      if (next === 'dragged') return flow.drag()
      if (next === 'drop') return flow.drop()
      if (next === 'tap') {
        const options = clickMotions.filter(action => action !== previousClick)
        previousClick = options[Math.floor(Math.random() * options.length)]
        return flow.gesture(previousClick, { bubble })
      }
      if (next === 'jump') return flow.gesture('Jump')
      if (next === 'alerts') return flow.gesture('Hungry', { interactive: false })
      flow.task(next, outcome ? { action: outcome, bubble } : undefined)
    },
    preview(action, face, sticker) {
      if (sticker) return stickerPlayer.play(sticker)
      flow.gesture(face ?? action, { standing: true })
    },
    close() {
      visible = false
      flow.show(false)
      stickerPlayer.close()
      document.removeEventListener('visibilitychange', visibilityChanged)
      reducedMotion.removeEventListener('change', motionPreferenceChanged)
      stage.remove()
    },
  }
}
