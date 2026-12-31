import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { builtinModelId, isModelId } from './model-manifest.js'

const budgets = ['day', 'week', 'month']

export function validatePreferences(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('preferences')
  const { thresholds = [], greeting = '你好，我在这里。', budget = {}, hidden = false, modelId = builtinModelId } = value
  if (!Array.isArray(thresholds) || thresholds.length > 20 || !thresholds.every(positiveCount)) throw new TypeError('thresholds')
  if (typeof greeting !== 'string' || greeting.length > 150) throw new TypeError('greeting')
  if (typeof hidden !== 'boolean' || !budget || typeof budget !== 'object' || Array.isArray(budget)) throw new TypeError('budget')
  if (modelId !== null && !isModelId(modelId)) throw new TypeError('modelId')
  const { petScale = 100, activityBubbles = true } = value
  const { whaleIdlePose = null } = value
  if (!Number.isInteger(petScale) || petScale < 70 || petScale > 160) throw new TypeError('petScale')
  if (typeof activityBubbles !== 'boolean') throw new TypeError('activityBubbles')
  if (whaleIdlePose !== null && (typeof whaleIdlePose !== 'string' || !/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(whaleIdlePose))) {
    throw new TypeError('whaleIdlePose')
  }

  return {
    thresholds: [...new Set(thresholds)].sort((left, right) => left - right),
    greeting: greeting.trim() || '你好，我在这里。',
    hidden,
    modelId,
    petScale,
    activityBubbles,
    whaleIdlePose,
    petPosition: position(value.petPosition),
    budget: Object.fromEntries(budgets.map(period => {
      const limit = budget[period] ?? null
      if (limit !== null && !positiveCount(limit)) throw new TypeError('budget')
      return [period, limit]
    })),
    panel: panelGeometry(value.panel),
  }
}

function positiveCount(value) {
  return Number.isSafeInteger(value) && value > 0
}

function position(value) {
  if (value == null) return null
  const { right, bottom } = value
  if (!Number.isFinite(right) || !Number.isFinite(bottom) || right < 0 || bottom < 0 || right > 20000 || bottom > 20000) {
    throw new TypeError('petPosition')
  }
  return { right: Math.round(right), bottom: Math.round(bottom) }
}

function panelGeometry(panel) {
  if (panel == null) return null
  const result = {}
  for (const key of ['left', 'top', 'width', 'height']) {
    const value = panel[key]
    if (!Number.isFinite(value) || value < 0 || value > 20000) throw new TypeError('panel')
    result[key] = Math.round(value)
  }
  if (result.width <= 0 || result.height <= 0) throw new TypeError('panel size')
  return result
}

export function openPreferences(profileDir) {
  const directory = join(profileDir, 'dshpet')
  const path = join(directory, 'settings.json')
  let value
  let loading
  let pending = Promise.resolve()

  async function load() {
    try {
      const raw = JSON.parse(await readFile(path, 'utf8'))
      value = {
        preferences: validatePreferences(raw.preferences),
        triggered: Array.isArray(raw.triggered) ? raw.triggered.filter(key => typeof key === 'string') : [],
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      value = { preferences: validatePreferences({}), triggered: [] }
    }
    return value
  }

  function read() {
    if (value) return Promise.resolve(value)
    loading ??= load().finally(() => { loading = undefined })
    return loading
  }

  function update(change) {
    const next = pending.then(async () => {
      const current = await read()
      const changed = change(current)
      if (changed === current) return current
      await mkdir(directory, { recursive: true })
      const temporary = join(directory, `settings-${randomUUID()}.tmp`)
      try {
        await writeFile(temporary, JSON.stringify(changed, null, 2), 'utf8')
        await rename(temporary, path)
      } finally {
        await unlink(temporary).catch(error => {
          if (error.code !== 'ENOENT') throw error
        })
      }
      value = changed
      return value
    })
    pending = next.catch(() => {})
    return next
  }

  return { read, update }
}
