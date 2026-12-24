import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buildUsageSnapshot } from './usage.js'

const endpoint = 'https://api.agnes-ai.cn/v1/chat/completions'
const defaultModel = 'agnes-3.0-flash'
const systemPrompt = '你是 DSH 里的小桌宠。用简体中文，语气自然、轻快，优先在 120 字内回答。只根据用户给出的信息回应。遇到用量统计时，区分已知消耗、用户自设预算和套餐额度。缺少的数据直接说明，不猜测。'

export async function ensureAssistantConfig(profileDir) {
  const directory = join(profileDir, 'dshpet')
  const path = join(directory, 'ai.local.json')
  await mkdir(directory, { recursive: true })
  try {
    await writeFile(path, JSON.stringify({ apiKey: '', model: defaultModel }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  return path
}

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

function trimmed(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

export function requestMessages(history, context) {
  const messages = Array.isArray(history) ? history.slice(-7).map(entry => ({
    role: entry?.role,
    content: trimmed(entry?.content, 650),
  })).filter(entry => (entry.role === 'user' || entry.role === 'assistant') && entry.content) : []
  if (messages.at(-1)?.role !== 'user') throw new TypeError('请输入要问桌宠的问题。')

  const usage = context ? `\n用户选择附带今日用量。Token 已知总量 ${context.known ?? '未报告'}，统计是否完整 ${context.complete ? '是' : '否'}，本地日预算 ${context.budget ?? '未设置'}。` : ''
  return [{ role: 'system', content: systemPrompt + usage }, ...messages]
}

export async function askAssistant(config, messages, signal, send = fetch) {
  const response = await send(endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.model, messages, stream: false, max_tokens: 320 }),
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(18000)]) : AbortSignal.timeout(18000),
  })
  if (response.status === 401 || response.status === 403) return { status: 502, error: 'Agnes 拒绝了当前 API Key 或模型权限。' }
  if (response.status === 429) return { status: 503, error: 'Agnes 暂时限流，请稍后再问。' }
  if (response.status === 400 || response.status === 404) return { status: 502, error: 'Agnes 无法使用所配置的模型，请核对模型 ID。' }
  if (!response.ok) return { status: 502, error: 'Agnes 暂时无法回答，请稍后重试。' }
  const data = await response.json()
  const content = data.choices?.[0]?.message?.content
  const text = Array.isArray(content) ? content.filter(part => part?.type === 'text').map(part => part.text).join('\n') : content
  const answer = trimmed(text, 1000)
  return answer ? { status: 200, answer } : { status: 502, error: 'Agnes 未返回可显示的文字。' }
}

export function registerAssistantRoute(ctx, store) {
  const configPath = ensureAssistantConfig(ctx.profileContext.dir)
  void configPath.catch(() => {})

  ctx.connection.fetch.register({
    path: '/api/dshpet.assistant',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      let config
      try {
        const raw = JSON.parse(await readFile(await configPath, 'utf8'))
        config = { apiKey: trimmed(raw.apiKey, 4096), model: trimmed(raw.model, 200) || defaultModel }
      } catch {
        return reply({ error: '请检查本地 ai.local.json 的 JSON 格式。' }, 503)
      }
      if (request.method === 'GET') return reply({ ready: Boolean(config.apiKey), model: config.model })
      if (!config.apiKey) return reply({ error: '请先在本地 ai.local.json 填写 apiKey。' }, 409)

      let input, history
      try {
        const body = await request.text()
        if (body.length > 10000) return reply({ error: '这次提问太长，请缩短后重试。' }, 413)
        input = JSON.parse(body)
        history = requestMessages(input?.history)
      } catch {
        return reply({ error: '请输入要问桌宠的问题。' }, 400)
      }

      try {
        if (input.includeUsage === true) {
          const [snapshot, current] = await Promise.all([
            buildUsageSnapshot(ctx.sessionQuery, 1, request.signal), store.read(),
          ])
          history = requestMessages(input.history, {
            known: snapshot.today.amounts.totalTokens,
            complete: snapshot.failedSessions === 0 && snapshot.today.reported.totalTokens === snapshot.today.calls,
            budget: current.preferences.budget.day,
          })
        }
        const { status, ...result } = await askAssistant(config, history, request.signal)
        return reply(result, status)
      } catch {
        return reply({ error: '暂时连不上 Agnes，请检查网络后重试。' }, 502)
      }
    },
  })
}
