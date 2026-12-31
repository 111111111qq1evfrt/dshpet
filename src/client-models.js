import { mountLayered } from './layered-renderer.js'
import { inspectModel, isModelEntry, modelPackLimit, modelPath, substituteAssets } from './model-manifest.js'
import { mountWhaleSprite } from './whale-sprite.js'

const modelRoute = 'api/dshpet.models'
const runtimeRoute = 'api/dshpet.live2d'
let rendererLoading

async function fetchJSON(url, options) {
  const response = await fetch(url, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? '读取模型失败。')
  return data
}

async function loadScript(part) {
  const response = await fetch(`${runtimeRoute}?part=${part}`)
  if (!response.ok) throw new Error(part === 'core'
    ? '请在「桌宠设置 → 模型管理」安装官方 Live2D 运行库。'
    : 'Live2D 渲染器尚未准备好。')
  const url = URL.createObjectURL(await response.blob())
  const script = document.createElement('script')
  script.src = url
  try {
    await new Promise((resolve, reject) => {
      script.onload = resolve
      script.onerror = () => reject(new Error('无法加载 Live2D 运行库。'))
      document.head.append(script)
    })
  } finally {
    script.remove()
    URL.revokeObjectURL(url)
  }
}

function loadRenderer() {
  if (window.DSHPetLive2D?.mount) return Promise.resolve(window.DSHPetLive2D)
  rendererLoading ??= (async () => {
    if (!window.Live2DCubismCore) await loadScript('core')
    if (!window.Live2DCubismCore) throw new Error('Cubism Core 初始化失败。')
    await loadScript('renderer')
    if (!window.DSHPetLive2D?.mount) throw new Error('Live2D 渲染器初始化失败。')
    return window.DSHPetLive2D
  })().finally(() => { rendererLoading = undefined })
  return rendererLoading
}

function imageURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('读取模型贴图失败。'))
    reader.readAsDataURL(blob)
  })
}

async function stageImport(files) {
  const byPath = new Map(Array.from(files, file => [modelPath(file.webkitRelativePath || file.name), file]))
  const candidates = [...byPath.keys()].filter(isModelEntry)
  if (candidates.length !== 1) throw new Error('请选择包含一份 .model3.json 或 rig_manifest.json 的模型文件夹。')
  const [entry] = candidates
  const entryFile = byPath.get(entry)
  if (entryFile.size > 1024 * 1024) throw new Error('模型入口文件过大。')
  const model = inspectModel(entry, JSON.parse(await entryFile.text()))
  const paths = [entry, ...model.assets]
  const form = new FormData()
  let size = 0
  for (const [index, path] of paths.entries()) {
    const file = byPath.get(path)
    if (!file?.size) throw new Error(`缺少模型资源 ${path}。`)
    size += file.size
    if (size > modelPackLimit) throw new Error('模型包超过 40 MB。')
    form.append(`asset${index}`, file)
  }
  const directory = entry.split('/')
  form.append('entry', entry)
  form.append('name', directory.length > 1 ? directory[0] : entry.replace(/\.model3\.json$|\.json$/i, ''))
  form.append('paths', JSON.stringify(paths))
  return { form, layered: model.manifest.format === 'layered' }
}

export function connectModels(root, host, savePreferences, lifetime, onWhaleMotion) {
  const target = root.querySelector('#pet-model')
  const assets = root.querySelector('#model-folder')
  const select = root.querySelector('#model-select')
  const status = root.querySelector('#model-status')
  const runtime = root.querySelector('#install-live2d')
  const runtimeFile = root.querySelector('#core-file')
  let modelRequest
  let view
  let objectURLs = []
  let selected = null
  let hidden = false
  let phase = 'idle'
  let modelWork = Promise.resolve()

  function fillOptions(container, placeholder, options) {
    const empty = document.createElement('option')
    empty.value = ''
    empty.textContent = placeholder
    container.replaceChildren(empty)
    for (const item of options) {
      const option = document.createElement('option')
      option.value = item.id
      option.textContent = item.name
      container.append(option)
    }
  }

  async function clearModel() {
    const previous = view
    const urls = objectURLs
    objectURLs = []
    view = undefined
    target.hidden = true
    host.removeAttribute('data-live2d')
    try {
      if (previous) await previous.close()
    } finally {
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }

  function showModel(id) {
    modelRequest?.abort()
    const controller = new AbortController()
    modelRequest = controller
    host.toggleAttribute('data-model-loading', Boolean(id))
    modelWork = modelWork.then(() => renderModel(id, controller)).catch(error => {
      if (!controller.signal.aborted) status.textContent = error.message || 'Live2D 模型加载失败。'
    })
    return modelWork
  }

  async function mountImported(data, assetURL, target, signal, pendingURLs) {
    const urls = new Map()
    const mount = data.manifest.format === 'layered' ? mountLayered : (await loadRenderer()).mount
    signal.throwIfAborted()
    for (const path of data.assets) {
      const response = await fetch(assetURL(path), { signal })
      if (!response.ok) throw new Error(`无法加载模型资源 ${path}。`)
      const blob = await response.blob()
      if (blob.type.startsWith('image/')) {
        urls.set(path, await imageURL(blob))
      } else {
        const url = URL.createObjectURL(blob)
        pendingURLs.push(url)
        urls.set(path, url)
      }
    }
    signal.throwIfAborted()
    const manifest = substituteAssets(data.manifest, urls)
    return mount(target, { ...manifest, url: window.location.href }, signal)
  }

  async function renderModel(id, controller) {
    const { signal } = controller
    const pendingURLs = []
    try {
      await clearModel()
      if (!id || signal.aborted) return
      status.textContent = '正在加载角色…'
      const data = await fetchJSON(`${modelRoute}?id=${encodeURIComponent(id)}`, { signal })
      const assetURL = asset => `${modelRoute}?${new URLSearchParams({ id, asset })}`
      const rendered = data.manifest.format === 'whale-sprites'
        ? await mountWhaleSprite(target, data.manifest, assetURL, signal, onWhaleMotion)
        : await mountImported(data, assetURL, target, signal, pendingURLs)
      if (signal.aborted) {
        await rendered.close()
        return
      }
      view = rendered
      target.setAttribute('aria-label', rendered.gallery ? 'DeepSeek Q 版鲸鱼娘' : 'Live2D 角色')
      objectURLs = pendingURLs.splice(0)
      target.hidden = hidden
      host.setAttribute('data-live2d', '')
      view.show(!hidden)
      view.react(phase)
      if (!hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        target.querySelector('canvas')?.animate([
          { opacity: 0, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 280, easing: 'ease-out' })
      }
      status.textContent = `已加载 ${data.name}。`
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message || 'Live2D 模型加载失败。'
    } finally {
      for (const url of pendingURLs) URL.revokeObjectURL(url)
      if (modelRequest === controller) {
        modelRequest = undefined
        host.removeAttribute('data-model-loading')
      }
    }
  }

  async function refreshCatalog() {
    const { models, runtime: ready } = await fetchJSON(modelRoute, { signal: lifetime.signal })
    fillOptions(select, '文字入口', models)
    if (selected && models.some(model => model.id === selected)) select.value = selected
    runtime.disabled = ready
    runtime.textContent = ready ? 'Live2D 运行库已就绪' : '安装官方 Live2D 运行库'
    return ready
  }

  async function setupCore(file) {
    runtime.disabled = true
    status.textContent = '正在校验并安装 Live2D 运行库…'
    try {
      await fetchJSON(runtimeRoute, {
        method: 'POST',
        ...(file && { body: file, headers: { 'content-type': 'application/octet-stream' } }),
        signal: lifetime.signal,
      })
      await refreshCatalog()
      if (file && window.Live2DCubismCore) status.textContent = '运行库已更新，重新打开 DSH 后生效。'
      else if (selected) await showModel(selected)
      else status.textContent = '运行库已就绪，可以导入模型。'
    } catch (error) {
      if (!lifetime.signal.aborted) status.textContent = error.message || '运行库安装失败。'
      runtime.disabled = false
    }
  }

  runtime.addEventListener('click', () => { void setupCore() })
  runtimeFile.addEventListener('change', () => {
    const file = runtimeFile.files[0]
    if (file) void setupCore(file)
    runtimeFile.value = ''
  })
  assets.addEventListener('change', async () => {
    if (!assets.files.length) return
    const files = Array.from(assets.files)
    assets.value = ''
    assets.disabled = true
    status.textContent = '正在检查模型文件…'
    try {
      const { form, layered } = await stageImport(files)
      const result = await fetchJSON(modelRoute, { method: 'POST', body: form, signal: lifetime.signal })
      await savePreferences({ modelId: result.id })
      const ready = await refreshCatalog()
      if (!ready && !layered) status.textContent = '模型已保存。安装 Live2D 运行库后即可显示。'
    } catch (error) {
      if (!lifetime.signal.aborted) status.textContent = error.message || '模型导入失败。'
    } finally {
      assets.disabled = false
    }
  })
  select.addEventListener('change', async () => {
    try {
      await savePreferences({ modelId: select.value || null })
      if (!selected) status.textContent = '已切换为文字入口。'
    } catch {
      status.textContent = '无法保存角色选择。'
      select.value = selected ?? ''
    }
  })


  void refreshCatalog().catch(error => {
    if (!lifetime.signal.aborted) status.textContent = error.message || '无法读取角色资源。'
  })

  return {
    whaleGallery() {
      if (!hidden) return view?.gallery
    },
    playWhaleAction({ type, id }) {
      if (hidden || !view?.gallery) return false
      return view.preview(type === 'motion' ? id : undefined, type === 'face' ? id : undefined, type === 'sticker' ? id : undefined)
    },
    postureLabel() {
      return hidden ? undefined : view?.postureLabel?.()
    },
    togglePosture() {
      return view?.togglePosture?.()
    },
    refresh() {
      void refreshCatalog().catch(error => {
        if (!lifetime.signal.aborted) status.textContent = error.message || '无法读取角色资源。'
      })
    },
    update(preferences) {
      hidden = preferences.hidden
      target.hidden = hidden || !view
      const id = preferences.modelId ?? null
      view?.show(!hidden)
      if (id === selected) return
      selected = id
      if ([...select.options].some(option => option.value === (id ?? ''))) select.value = id ?? ''
      void showModel(id)
    },
    react(next, result) {
      const terminal = next === 'completed' || next === 'failed'
      if (terminal) phase = 'idle'
      else if (['idle', 'working', 'tool', 'waiting'].includes(next)) phase = next
      if (view?.gallery) view.react(terminal ? 'idle' : next, result)
      else view?.react(next)
    },
    whaleInteraction(action, bubble) {
      if (hidden || !view?.gallery) return false
      view.react(action, { bubble })
      return true
    },
    close() {
      modelRequest?.abort()
      void modelWork.then(clearModel).catch(() => {})
    },
  }
}
