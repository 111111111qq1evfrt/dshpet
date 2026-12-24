import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { inspectModel, isModelId, modelFileLimit, modelPackLimit, modelPath } from './model-manifest.js'

const coreUrl = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js'
const coreHash = '25ae938cb4fe282ce189b357bcc97e603d1e1f7ec78bf04150d401c23cdc792f'
const coreSize = 207155
const manifestLimit = 1024 * 1024
const headers = { 'cache-control': 'no-store' }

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
  return bytes.length === coreSize && createHash('sha256').update(bytes).digest('hex') === coreHash
}

export function registerModelRoutes(ctx, store) {
  const data = join(ctx.profileContext.dir, 'dshpet')
  const library = join(data, 'models')
  const coreFile = join(data, 'live2dcubismcore.min.js')
  const rendererFile = new URL('../dist/renderer.js', import.meta.url)

  async function readModel(id) {
    if (!isModelId(id)) return null
    try {
      return JSON.parse(await readFile(join(library, id, 'model.json'), 'utf8'))
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
  }

  async function listModels() {
    let entries
    try {
      entries = await readdir(library, { withFileTypes: true })
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
    const models = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !isModelId(entry.name)) continue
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
      if (!rootFile || rootFile.size > manifestLimit) throw new TypeError('模型的 .model3.json 缺失或文件过大。')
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
      await rename(staging, join(library, id))
    } finally {
      await rm(staging, { recursive: true, force: true })
    }
    await store.update(current => ({
      ...current, preferences: { ...current.preferences, modelId: id },
    }))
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
        const root = await realpath(join(library, id, 'assets'))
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
          let bytes = await readCore()
          if (!bytes) {
            const type = request.headers.get('content-type') ?? ''
            if (type.startsWith('application/octet-stream')) {
              if (Number(request.headers.get('content-length')) > coreSize) throw new Error('runtime size')
              bytes = Buffer.from(await request.arrayBuffer())
            } else {
              const response = await fetch(coreUrl, { redirect: 'error', signal: AbortSignal.timeout(15000) })
              if (!response.ok) throw new Error('runtime download')
              bytes = Buffer.from(await response.arrayBuffer())
            }
            if (!validCore(bytes)) return reply({ error: '运行库与已验证的官方版本不一致。' }, 422)
            await mkdir(data, { recursive: true })
            await writeFile(coreFile, bytes)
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
