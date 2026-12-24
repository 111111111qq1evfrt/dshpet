import { createActivityChannel } from './activity.js'
import { evaluateAlerts } from './alerts.js'
import { registerAssistantRoute } from './assistant.js'
import { registerModelRoutes } from './models.js'
import { openPreferences, validatePreferences } from './preferences.js'
import { buildUsageSnapshot } from './usage.js'

export const inject = ['connection', 'sessionQuery', 'profileContext']

const headers = { 'cache-control': 'no-store' }

export function apply(ctx) {
  const activity = createActivityChannel()
  const store = openPreferences(ctx.profileContext.dir)
  registerModelRoutes(ctx, store)
  registerAssistantRoute(ctx, store)
  const lifetime = new AbortController()
  let timer
  let checking = false
  let repeat = false

  async function checkAlerts() {
    checking = true
    try {
      const { preferences } = await store.read()
      if (!preferences.thresholds.length && Object.values(preferences.budget).every(limit => limit === null)) return
      const data = await buildUsageSnapshot(ctx.sessionQuery, 31, lifetime.signal)
      lifetime.signal.throwIfAborted()
      let alerts = []
      await store.update(current => {
        const evaluated = evaluateAlerts(data, current.preferences, current.triggered)
        alerts = evaluated.alerts
        const { triggered } = evaluated
        if (!alerts.length && triggered.join('\n') === current.triggered.join('\n')) return current
        return {
          preferences: alerts.length ? { ...current.preferences, hidden: false } : current.preferences,
          triggered,
        }
      })
      if (alerts.length && !lifetime.signal.aborted) activity.publish({ type: 'alerts', alerts })
    } catch {
      if (!lifetime.signal.aborted) activity.publish({ type: 'alert-error' })
    } finally {
      checking = false
      if (repeat && !lifetime.signal.aborted) {
        repeat = false
        scheduleCheck()
      }
    }
  }

  function scheduleCheck() {
    if (checking) {
      repeat = true
      return
    }
    clearTimeout(timer)
    timer = setTimeout(() => { void checkAlerts() }, 350)
  }

  ctx.on('session/event', (session, event) => {
    activity.observe(session.id, event)
    if (event.type === 'turn/end') scheduleCheck()
  })
  ctx.on('session/disposed', session => activity.remove(session.id))
  ctx.effect(() => () => {
    clearTimeout(timer)
    lifetime.abort()
    activity.close()
  })

  ctx.connection.fetch.register({
    path: '/api/dshpet.activity',
    methods: ['GET'],
    requestBody: 'buffered',
    async fetch(request) {
      return new Response(activity.stream(request.signal), {
        headers: { ...headers, 'content-type': 'application/x-ndjson; charset=utf-8' },
      })
    },
  })

  ctx.connection.fetch.register({
    path: '/api/dshpet.preferences',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'GET') {
        try {
          return Response.json((await store.read()).preferences, { headers })
        } catch {
          return Response.json({ error: 'preferences-unavailable' }, { status: 503, headers })
        }
      }

      let patch
      try {
        const body = await request.text()
        if (body.length > 8192) throw new TypeError('preferences size')
        patch = JSON.parse(body)
        if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) throw new TypeError('preferences')
        validatePreferences(patch)
      } catch {
        return Response.json({ error: 'invalid-preferences' }, { status: 400, headers })
      }

      try {
        const updated = await store.update(current => ({
          ...current, preferences: validatePreferences({ ...current.preferences, ...patch }),
        }))
        if (patch.thresholds !== undefined || patch.budget !== undefined) scheduleCheck()
        return Response.json(updated.preferences, { headers })
      } catch {
        return Response.json({ error: 'preferences-unavailable' }, { status: 503, headers })
      }
    },
  })

  ctx.connection.fetch.register({
    path: '/api/dshpet.usage',
    methods: ['GET'],
    requestBody: 'buffered',
    async fetch(request) {
      const { signal } = request
      const days = Number(new URL(request.url).searchParams.get('days') ?? '7')
      if (![1, 7, 30, 90].includes(days)) {
        return Response.json({ error: 'invalid-range' }, { status: 400, headers })
      }

      try {
        const snapshot = await buildUsageSnapshot(ctx.sessionQuery, days, signal)
        return Response.json(snapshot, { headers })
      } catch (error) {
        if (signal.aborted) throw error
        return Response.json({ error: 'usage-unavailable' }, { status: 503, headers })
      }
    },
  })
}
