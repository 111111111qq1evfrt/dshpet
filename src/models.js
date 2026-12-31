import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { builtinModelId, inspectModel, isModelId, modelFileLimit, modelPackLimit, modelPath } from './model-manifest.js'

const coreUrl = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js'
const coreHashes = new Map([
  [207155, '25ae938cb4fe282ce189b357bcc97e603d1e1f7ec78bf04150d401c23cdc792f'],
  [228042, '8741f739779b5d5210872bd3d7d99f0f1e56e6c87409e7d26d6bb4b80aa1ef47'],
])
const maxCoreSize = Math.max(...coreHashes.keys())
const manifestLimit = 1024 * 1024
const headers = { 'cache-control': 'no-store' }
const builtinRoot = fileURLToPath(new URL('../models/deepseek-chibi/', import.meta.url))
const builtinName = 'DeepSeek 鲸鱼娘（内置 Q 版）'
let builtinModel

function reply(body, status = 200) {
  return Response.json(body, { headers, status })
}

function mime(path) {
  if (/\.png$/i.test(path)) return 'image/png'
  if (/\.jpe?g$/i.test(path)) return 'image/jpeg'
  if (/\.webp$/i.test(path)) return 'image/webp'
  if (/\.json$/i.test(path)) return 'application/json; charset=utf-8'
  return 'application/octet-stream'
}

function validCore(bytes) {
  return coreHashes.has(bytes.length) && createHash('sha256').update(bytes).digest('hex') === coreHashes.get(bytes.length)
}

async function commitPath(staging, destination, signal) {
  for (let attempt = 0; ; attempt += 1) {
    signal.throwIfAborted()
    try {
      await rename(staging, destination)
      return
    } catch (error) {
      if (process.platform !== 'win32' || attempt >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error
      await delay(80 * 2 ** attempt, undefined, { signal })
    }
  }
}

export function registerModelRoutes(ctx, store) {
  const data = join(ctx.profileContext.dir, 'dshpet')
  const library = join(data, 'models')
  const coreFile = join(data, 'live2dcubismcore.min.js')
  const rendererFile = new URL('../dist/renderer.js', import.meta.url)

  async function readModel(id) {
    if (!isModelId(id)) return null
    if (id === builtinModelId) {
      builtinModel ??= readFile(join(builtinRoot, 'manifest.json'), 'utf8').then(raw => {
        const manifest = JSON.parse(raw)
        const entries = [...Object.values(manifest.motions), ...Object.values(manifest.expressions)]
        const stickers = Object.values(manifest.stickers).map(({ image }) => image)
        const assets = [...new Set([
          ...entries.flatMap(({ image, template }) => [image, template]), ...stickers, ...Object.values(manifest.blinkFrames),
          manifest.danceAction.image, manifest.danceAction.still,
          ...Object.values(manifest.clips).flatMap(({ image, still }) => [image, still]),
        ])]
        return { name: builtinName, manifest, assets }
      })
      return builtinModel
    }
    try {
      return JSON.parse(await readFile(join(library, id, 'model.json'), 'utf8'))
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
  }

  async function listModels() {
    const models = [{ id: builtinModelId, name: builtinName }]
    let entries
    try {
      entries = await readdir(library, { withFileTypes: true })
    } catch (error) {
      if (error.code === 'ENOENT') return models
      throw error
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isModelId(entry.name) || entry.name === builtinModelId) continue
      const model = await readModel(entry.name)
      if (model) models.push({ id: entry.name, name: model.name })
    }
    return models.sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'))
  }

  async function readCore() {
    try {
      const bytes = await readFile(coreFile)
      return validCore(bytes) ? bytes : null
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
  }

  async function importModel(request) {
    const declaredSize = Number(request.headers.get('content-length'))
    if (declaredSize > modelPackLimit + manifestLimit) return reply({ error: '模型包超过 40 MB。' }, 413)

    let form, entry, model, files
    try {
      form = await request.formData()
      const paths = JSON.parse(form.get('paths'))
      if (!Array.isArray(paths) || paths.length > modelFileLimit + 1) throw new TypeError('模型文件数量超出上限。')
      entry = modelPath(form.get('entry'))
      files = new Map(paths.map((path, index) => [modelPath(path), form.get(`asset${index}`)]))
      if (files.size !== paths.length || [...files.values()].some(file => !(file instanceof File))) {
        throw new TypeError('模型包文件清单无效。')
      }
      const rootFile = files.get(entry)
      if (!rootFile || rootFile.size > manifestLimit) throw new TypeError('模型清单缺失或文件过大。')
      if ([...files.values()].reduce((sum, file) => sum + file.size, 0) > modelPackLimit) {
        return reply({ error: '模型包超过 40 MB。' }, 413)
      }
      model = inspectModel(entry, JSON.parse(await rootFile.text()))
      for (const path of model.assets) {
        if (!files.has(path) || files.get(path).size === 0) throw new TypeError(`缺少模型资源 ${path}。`)
      }
    } catch (error) {
      return reply({ error: error instanceof TypeError ? error.message : '无法读取模型清单。' }, 400)
    }

    const id = randomUUID()
    const name = String(form.get('name') ?? '').trim().slice(0, 150) || entry.split('/').at(-1).slice(0, -12)
    await mkdir(library, { recursive: true })
    const staging = await mkdtemp(join(library, '.import-'))
    try {
      for (const path of model.assets) {
        request.signal.throwIfAborted()
        const destination = join(staging, 'assets', path)
        await mkdir(dirname(destination), { recursive: true })
        await writeFile(destination, new Uint8Array(await files.get(path).arrayBuffer()))
      }
      await writeFile(join(staging, 'model.json'), JSON.stringify({ name, ...model }), 'utf8')
      await commitPath(staging, join(library, id), request.signal)
    } finally {
      await rm(staging, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
    }
    if (form.get('activate') !== 'false') {
      await store.update(current => ({
        ...current, preferences: { ...current.preferences, modelId: id },
      }))
    }
    return reply({ id, name }, 201)
  }

  ctx.connection.fetch.register({
    path: '/api/dshpet.models',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'POST') {
        try {
          return await importModel(request)
        } catch {
          return reply({ error: '无法保存模型，请重试。' }, 503)
        }
      }
      const { searchParams } = new URL(request.url)
      const id = searchParams.get('id')
      if (!id) return reply({ models: await listModels(), runtime: Boolean(await readCore()) })
      const model = await readModel(id)
      if (!model) return reply({ error: '模型不存在。' }, 404)
      const asset = searchParams.get('asset')
      if (!asset) return reply(model)
      if (!model.assets.includes(asset)) return reply({ error: '模型资源不存在。' }, 404)
      try {
        const root = await realpath(id === builtinModelId ? builtinRoot : join(library, id, 'assets'))
        const file = await realpath(join(root, asset))
        const location = relative(root, file)
        if (location === '..' || location.startsWith(`..${sep}`) || isAbsolute(location)) {
          return reply({ error: '模型资源不存在。' }, 404)
        }
        return new Response(await readFile(file), { headers: { ...headers, 'content-type': mime(asset) } })
      } catch {
        return reply({ error: '模型资源无法读取。' }, 404)
      }
    },
  })

  ctx.connection.fetch.register({
    path: '/api/dshpet.live2d',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'POST') {
        try {
          const upload = (request.headers.get('content-type') ?? '').startsWith('application/octet-stream')
          if (!upload && await readCore()) return reply({ ready: true })
          let bytes
          if (upload) {
            if (Number(request.headers.get('content-length')) > maxCoreSize) throw new Error('runtime size')
            bytes = Buffer.from(await request.arrayBuffer())
          } else {
            const response = await fetch(coreUrl, { redirect: 'error', signal: AbortSignal.timeout(15000) })
            if (!response.ok) throw new Error('runtime download')
            bytes = Buffer.from(await response.arrayBuffer())
          }
          if (!validCore(bytes)) return reply({ error: '运行库与已验证的官方版本不一致。' }, 422)
          await mkdir(data, { recursive: true })
          const staging = await mkdtemp(join(data, '.core-'))
          try {
            const file = join(staging, 'live2dcubismcore.min.js')
            await writeFile(file, bytes)
            await commitPath(file, coreFile, request.signal)
          } finally {
            await rm(staging, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
          }
          return reply({ ready: true })
        } catch {
          return reply({ error: '无法安装 Live2D 运行库。请重试，或选择官方 Core 文件。' }, 503)
        }
      }

      const part = new URL(request.url).searchParams.get('part')
      if (part !== 'renderer' && part !== 'core') return reply({ error: '运行库组件不存在。' }, 404)
      try {
        const bytes = part === 'renderer' ? await readFile(rendererFile) : await readCore()
        if (bytes) return new Response(bytes, { headers: { ...headers, 'content-type': 'text/javascript; charset=utf-8' } })
      } catch {
        // This also covers a local pack built without the browser renderer.
      }
      return reply({ error: 'Live2D 运行库尚未准备好。' }, 404)
    },
  })
}
