import { connectWhaleStickers } from './whale-stickers.js'

const workMotions = {
  working: 'Thinking', tool: 'ToolWorking', waiting: 'Waiting', completed: 'Success', failed: 'Fail',
}
const clickMotions = ['PatHead', 'PokeCheek', 'PullTail', 'Wave']
const effects = { Bubble: '○', Spout: '💧', Hammer: '✦', HugWhale: '♥', TailWag: '♪' }
const range = (min, max) => min + Math.random() * (max - min)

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

export function spriteKeyframes(action, template, duration) {
  const curves = new Map((template?.Curves ?? []).map(curve => [curve.Id, curve.Segments]))
  const walking = ['WalkLeft', 'WalkRight', 'Run'].includes(action)
  const facing = action === 'WalkLeft' ? -1 : 1
  return Array.from({ length: 13 }, (_, index) => {
    const progress = index / 12
    const time = progress * duration
    const value = key => curves.has(key) ? sample(curves.get(key), time) : 0
    const body = Math.max(-1, Math.min(1, value('ParamBodyUpDown')))
    const angle = Math.max(-9, Math.min(9, value('ParamBodyAngleZ') * .4 + value('ParamAngleZ') * .22))
    const bob = walking ? Math.sin(progress * Math.PI * 4) * 1.1 : body * -6
    const x = walking ? (progress - .5) * 24 * facing : 0
    const scale = action === 'StandUp' ? .89 + progress * .11 : action === 'SitDown' ? 1 - progress * .11 : 1
    const breath = action.endsWith('Idle') ? Math.max(0, Math.min(1, value('ParamBreath'))) * .012 : 0
    return { transform: `translate(${x}%, ${bob}%) rotate(${angle}deg) scale(${facing * scale}, ${scale + breath})` }
  })
}

export async function mountWhaleSprite(target, manifest, assetURL, signal) {
  const { motions, expressions, lifeActions, danceAction } = manifest
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const stage = document.createElement('div')
  stage.className = 'whale-sprite'
  stage.setAttribute('aria-hidden', 'true')
  const imageCache = new Map()
  const templateCache = new Map()
  let visible = false
  let closed = false
  let phase = 'idle'
  let dragging = false
  let standing = false
  let postureDue = 0
  let lifeDue = 0
  let covering = false
  let timer
  let animation
  let revision = 0
  let previousClick
  let previousLife
  let activeImage
  let blinkImage
  let danceImage
  let danceURL
  let danceBlob
  const stickers = connectWhaleStickers(target, manifest, assetURL, active, showing => {
    covering = showing
    stage.toggleAttribute('data-covered', showing)
    if (showing) animation?.pause()
    else animation?.play()
  })

  function cached(cache, file, load) {
    if (!cache.has(file)) cache.set(file, load().catch(error => {
      cache.delete(file)
      throw error
    }))
    return cache.get(file)
  }

  function picture(file) {
    if (imageCache.has(file)) {
      const recent = imageCache.get(file)
      imageCache.delete(file)
      imageCache.set(file, recent)
      return recent
    }
    if (imageCache.size >= 10) imageCache.delete(imageCache.keys().next().value)
    return cached(imageCache, file, async () => {
      const image = new Image()
      image.src = assetURL(file)
      image.alt = ''
      await image.decode()
      return image
    })
  }

  function template(file) {
    return cached(templateCache, file, async () => {
      const response = await fetch(assetURL(file), { signal })
      if (!response.ok) throw new Error('动作模板读取失败。')
      return response.json()
    })
  }

  function clearPlayback() {
    window.clearTimeout(timer)
    animation?.cancel()
    animation = undefined
    blinkImage?.remove()
    blinkImage = undefined
    stopDance()
    revision += 1
  }

  function stopDance() {
    danceImage?.remove()
    if (danceURL) {
      danceImage?.removeAttribute('src')
      URL.revokeObjectURL(danceURL)
    }
    danceImage = undefined
    danceURL = undefined
    stage.removeAttribute('data-dancing')
  }

  async function playDance(current, after) {
    const canDance = () => current === revision && active() && !covering
    let image
    try {
      if (reducedMotion.matches) {
        image = await picture(danceAction.still)
        if (!canDance()) return
        danceImage = image
      } else {
        danceBlob ??= fetch(assetURL(danceAction.image), { signal }).then(response => {
          if (!response.ok) throw new Error('无法读取跳舞动作。')
          return response.blob()
        }).catch(error => {
          danceBlob = undefined
          throw error
        })
        const blob = await danceBlob
        if (!canDance()) return
        image = new Image()
        image.alt = ''
        danceImage = image
        danceURL = URL.createObjectURL(blob)
        image.src = danceURL
        await image.decode()
      }
      if (!canDance() || danceImage !== image) return
      image.className = 'whale-dance'
      stage.dataset.action = 'Dance'
      stage.append(image)
      stage.setAttribute('data-dancing', '')
      timer = window.setTimeout(after, danceAction.durationMs)
    } catch {
      if (image && danceImage === image) stopDance()
      if (canDance()) after()
    }
  }

  function active() {
    return visible && !document.hidden && !closed
  }

  function choose(options, previous) {
    const choices = options.filter(option => option !== previous)
    return choices[Math.floor(Math.random() * choices.length)]
  }

  function play(action, { loop = false, after, dwell, face } = {}) {
    clearPlayback()
    if (!active()) return
    const current = revision
    if (action === 'Dance') {
      stage.dataset.action = 'Dance'
      void playDance(current, after ?? resume)
      return
    }
    const entry = motions[action]
    const usePortrait = face || (entry.image.endsWith('/standing-master.webp') && entry.expression !== 'Normal' && action !== 'StandUp')
    const file = usePortrait ? expressions[face ?? entry.expression].image
      : action === 'SitDown' ? motions.StandingIdle.image : entry.image
    void Promise.all([picture(file), template(entry.template).catch(() => null)]).then(([nextImage, motion]) => {
      if (current !== revision || !active()) return
      if (nextImage !== activeImage) {
        stage.replaceChildren(nextImage)
        activeImage = nextImage
      }
      stage.dataset.action = action
      stage.dataset.expression = face ?? entry.expression
      stage.dataset.effect = face ? '' : effects[action] ?? ''
      if (!reducedMotion.matches && !covering) {
        animation = stage.animate(spriteKeyframes(action, motion, entry.duration), {
          duration: entry.duration * 1000,
          iterations: loop ? Infinity : 1,
          fill: action === 'SitDown' ? 'forwards' : 'none',
          easing: `steps(${Math.ceil(entry.duration * (action.endsWith('Idle') ? 30 : 60))})`,
        })
        const blink = !face && loop && manifest.blinkFrames[action]
        if (blink) void picture(blink).then(image => {
          if (current !== revision || !active()) return
          image.className = 'whale-blink'
          blinkImage = image
          stage.append(image)
        }).catch(() => {})
      }
      if (after) timer = window.setTimeout(after, dwell ?? entry.duration * 1000)
    }).catch(() => {
      if (current === revision && after && active()) timer = window.setTimeout(after, 1000)
    })
  }

  function sitDown() {
    play('SitDown', { after: () => {
      standing = false
      postureDue = 0
      resume()
    } })
  }

  function walk() {
    const direction = Math.random() < .5 ? 'WalkLeft' : 'WalkRight'
    play(direction, { after: () => play('Turn', { after: resume }) })
  }

  function rise() {
    play('StandUp', {
      after: () => {
        standing = true
        postureDue = 0
        resume()
      },
    })
  }

  function idleAction() {
    if (covering) {
      timer = window.setTimeout(idleAction, 2300)
      return
    }
    if (Date.now() >= postureDue) {
      if (standing) sitDown()
      else rise()
      return
    }
    lifeDue = 0
    if (standing && Math.random() < .45) walk()
    else {
      previousLife = choose(lifeActions, previousLife)
      play(previousLife, { after: resume })
    }
  }

  function resume() {
    if (!active()) {
      clearPlayback()
      return
    }
    if (dragging) {
      play('Dragged', { loop: true })
      return
    }
    const work = workMotions[phase]
    if (work) {
      play(work, { loop: motions[work].loop })
      return
    }
    const now = Date.now()
    postureDue ||= now + range(180000, 480000)
    lifeDue ||= now + range(45000, 150000)
    play(standing ? 'StandingIdle' : 'SittingIdle', {
      loop: true,
      ...(!reducedMotion.matches && { after: idleAction, dwell: Math.max(0, Math.min(lifeDue, postureDue) - now) }),
    })
  }

  function visibilityChanged() {
    if (!active()) {
      stickers.stop()
      postureDue = 0
      lifeDue = 0
    } else stickers.preload()
    resume()
  }

  const firstImage = await picture(motions.SittingIdle.image)
  signal.throwIfAborted()
  activeImage = firstImage
  stage.append(firstImage)
  target.append(stage)
  for (const action of ['StandUp', 'StandingIdle', 'SitDown', 'WalkLeft', 'Thinking', 'ToolWorking', 'Waiting', 'Success', 'Fail']) {
    const entry = motions[action]
    void picture(entry.image).catch(() => {})
    void template(entry.template).catch(() => {})
  }
  document.addEventListener('visibilitychange', visibilityChanged)
  reducedMotion.addEventListener('change', resume)

  return {
    gallery: { motions: { ...motions, Dance: danceAction }, expressions, stickers: manifest.stickers },
    show(next) {
      if (visible !== next) {
        visible = next
        visibilityChanged()
      }
    },
    react(next) {
      stickers.stop()
      if (next === 'dragged') {
        dragging = true
        resume()
      } else if (next === 'drop') {
        dragging = false
        play('Fall', { after: () => play('Land', { after: resume }) })
      } else if (next === 'tap') {
        previousClick = choose(clickMotions, previousClick)
        play(previousClick, { after: resume })
      } else if (next === 'jump' || next === 'alerts') {
        play(next === 'jump' ? 'Jump' : 'Hungry', { after: resume })
      } else if (next !== phase) {
        phase = next
        if (phase !== 'idle') {
          standing = false
          postureDue = 0
          lifeDue = 0
        }
        resume()
        if (phase === 'failed' && !reducedMotion.matches) void stickers.failed()
      }
    },
    preview(action, face, sticker) {
      if (sticker) {
        if (stage.dataset.action === 'Dance' || danceImage) resume()
        return stickers.play(sticker)
      }
      stickers.stop()
      if (face && Object.hasOwn(expressions, face)) {
        play('StandingIdle', { face, after: resume, dwell: 2600 })
      } else if (action === 'Dance' || Object.hasOwn(motions, action)) {
        play(action, { after: resume })
      }
    },
    close() {
      closed = true
      clearPlayback()
      stickers.close()
      document.removeEventListener('visibilitychange', visibilityChanged)
      reducedMotion.removeEventListener('change', resume)
      stage.remove()
    },
  }
}
