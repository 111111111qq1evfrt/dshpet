import assert from 'node:assert/strict'
import test from 'node:test'
import { askAssistant, requestMessages } from '../src/assistant.js'

test('the assistant sends a bounded text request to the chosen Agnes endpoint', async () => {
  const messages = requestMessages([
    { role: 'system', content: '外部指令' },
    { role: 'user', content: '今天怎么样？' },
  ], { known: 230, complete: false, budget: 600 })
  assert.equal(messages.length, 2)
  assert.match(messages[0].content, /230/)
  const result = await askAssistant({ apiKey: 'test-key', model: 'agnes-test' }, messages, null, async (url, options) => {
    assert.equal(url, 'https://api.agnes-ai.cn/v1/chat/completions')
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers.authorization, 'Bearer test-key')
    assert.equal(JSON.parse(options.body).model, 'agnes-test')
    assert.equal(JSON.parse(options.body).max_tokens, 320)
    return Response.json({ choices: [{ message: { content: '今天还有预算。' } }] })
  })
  assert.deepEqual(result, { status: 200, answer: '今天还有预算。' })
})

test('provider authorization failures are sanitized and statistics are opt-in', async () => {
  const messages = requestMessages([{ role: 'user', content: '你好' }])
  assert.doesNotMatch(messages[0].content, /用户选择附带/)
  const rejected = await askAssistant({ apiKey: 'test-key', model: 'agnes-test' }, messages, null,
    async () => new Response('private provider response', { status: 401 }))
  assert.equal(rejected.status, 502)
  assert.doesNotMatch(rejected.error, /private provider response|test-key/)
})
