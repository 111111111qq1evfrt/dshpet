const automaticCooldown = 5 * 60 * 1000

export function connectWhaleStickers(target, manifest, assetURL, canPlay, onPlayback) {
  const { stickers, featuredStickers, preloadStickers, failureStickers } = manifest
  const warmed = new Map()
  const preloads = new AbortController()
  let didPreload = false
  let current
  let previous
  let lastAutomatic = -Infinity

  function load(id, signal) {
    return fetch(assetURL(stickers[id].image), { signal }).then(response => {
      if (!response.ok) throw new Error('表情包加载失败。')
      return response.blob()
    })
  }

  function stop() {
    const playback = current
    if (!playback) return
    current = undefined
    playback.controller.abort()
    window.clearTimeout(playback.timer)
    window.clearTimeout(playback.fadeTimer)
    playback.image?.remove()
    if (playback.url) URL.revokeObjectURL(playback.url)
    if (playback.covering) onPlayback(false)
  }

  async function play(id, automatic = false) {
    if (!canPlay() || !Object.hasOwn(stickers, id)) return false
    if (automatic && (current || Date.now() - lastAutomatic < automaticCooldown)) return false
    stop()
    const playback = { controller: new AbortController() }
    current = playback
    try {
      const cached = await warmed.get(id)
      if (current !== playback || !canPlay()) return false
      const blob = cached ?? await load(id, playback.controller.signal)
      if (current !== playback || !canPlay()) return false
      const image = new Image()
      image.className = 'whale-sticker'
      image.alt = stickers[id].label
      playback.image = image
      playback.url = URL.createObjectURL(blob)
      image.src = playback.url
      await image.decode()
      if (current !== playback || !canPlay()) return false
      if (automatic) lastAutomatic = Date.now()
      previous = id
      playback.shown = true
      playback.covering = true
      onPlayback(true)
      target.append(image)
      playback.fadeTimer = window.setTimeout(() => {
        playback.covering = false
        onPlayback(false)
      }, 2100)
      playback.timer = window.setTimeout(stop, 2300)
      return true
    } catch {
      return false
    } finally {
      if (current === playback && !playback.shown) stop()
    }
  }

  function pick(pool) {
    const choices = pool.filter(id => id !== previous)
    return choices[Math.floor(Math.random() * choices.length)]
  }

  return {
    preload() {
      if (didPreload || !canPlay()) return
      didPreload = true
      for (const id of preloadStickers) {
        const pending = load(id, preloads.signal).catch(() => {
          warmed.delete(id)
          return null
        })
        warmed.set(id, pending)
      }
    },
    play(id) {
      return play(id === 'random' ? pick(featuredStickers) : id)
    },
    failed() {
      return play(pick(failureStickers), true)
    },
    stop,
    close() {
      stop()
      preloads.abort()
      warmed.clear()
    },
  }
}
