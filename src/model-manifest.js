export const modelPackLimit = 40 * 1024 * 1024
export const modelFileLimit = 180
export const builtinModelId = '00000000-0000-4000-8000-000000000001'
const layeredEntry = /(?:^|\/)rig_manifest\.json$/i

export function isModelEntry(path) {
  return /\.model3\.json$/i.test(path) || layeredEntry.test(path)
}

export function modelPath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 300 || /[\u0000-\u001f:*?"<>|#]/.test(value)) {
    throw new TypeError('无效的模型文件路径。')
  }
  const path = value.replaceAll('\\', '/')
  if (path.startsWith('/')) throw new TypeError('模型只支持相对文件路径。')
  const result = []
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (!result.length) throw new TypeError('模型引用了所选文件夹以外的资源。')
      result.pop()
    } else {
      if (/[. ]$/.test(part) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)) {
        throw new TypeError('模型含有 Windows 不支持的文件名。')
      }
      result.push(part)
    }
  }
  if (!result.length) throw new TypeError('无效的模型文件路径。')
  return result.join('/')
}

function inspectLayeredModel(entry, raw) {
  const { canvas, parts } = raw ?? {}
  const dimension = value => Number.isInteger(value) && value > 0 && value <= 4096
  const vector = (values, length) => Array.isArray(values) && values.length === length
    && values.every(value => Number.isFinite(value) && Math.abs(value) <= 8192)
  if (!dimension(canvas?.width) || !dimension(canvas?.height) || !parts || Array.isArray(parts) || typeof parts !== 'object') {
    throw new TypeError('分层模型的画布或图层清单无效。')
  }
  const entries = Object.entries(parts)
  if (entries.length === 0 || entries.length > 64) throw new TypeError('分层模型的图层数量无效。')
  const directory = entry.slice(0, entry.lastIndexOf('/') + 1)
  const assets = new Set()
  const layers = Object.fromEntries(entries.map(([id, layer]) => {
    const { file, rect, pivot, mesh } = layer ?? {}
    if (!/^[a-z][a-z0-9_]*$/i.test(id) || Object.hasOwn(Object.prototype, id)
      || typeof file !== 'string' || !/^(?:assets\/chibi\/)?parts\/[a-z0-9_]+\.png$/i.test(file)
      || !vector(rect, 4) || !dimension(rect[2]) || !dimension(rect[3]) || !vector(pivot, 2)
      || !vector(mesh, 2) || !mesh.every(value => Number.isInteger(value) && value >= 1 && value <= 24)) {
      throw new TypeError('分层模型含有无效的贴图或网格参数。')
    }
    const path = modelPath(directory + file.replace(/^assets\/chibi\//i, ''))
    assets.add(path)
    return [id, { file: path, rect, pivot, mesh }]
  }))
  const pivots = Object.fromEntries(['body', 'neck', 'head', 'tail']
    .filter(key => vector(raw.pivots?.[key], 2)).map(key => [key, raw.pivots[key]]))
  const metrics = ['faceHalfWidth', 'eyeTrackX', 'eyeTrackY', 'tailDir', 'tailSpan', 'bodyUpperStart',
    'bodyUpperSpan', 'chestCenterY', 'hairBackTopY', 'hairBackSpan', 'headRadiusY']
  const rigMetrics = Object.fromEntries(metrics.map(key => [key, raw.rigMetrics?.[key]])
    .filter(([, value]) => Number.isFinite(value) && value !== 0 && Math.abs(value) <= 8192))
  return {
    manifest: { format: 'layered', canvas: { width: canvas.width, height: canvas.height }, parts: layers, pivots, rigMetrics },
    assets: [...assets],
  }
}

export function inspectModel(entry, raw) {
  entry = modelPath(entry)
  if (layeredEntry.test(entry)) return inspectLayeredModel(entry, raw)
  if (!entry.toLowerCase().endsWith('.model3.json') || raw?.Version !== 3) {
    throw new TypeError('请选择包含 Cubism 3 格式 .model3.json 的目录。')
  }
  const source = raw.FileReferences
  if (!source || !Array.isArray(source.Textures) || source.Textures.length === 0 || source.Textures.length > 64) {
    throw new TypeError('模型缺少贴图或贴图数量超出上限。')
  }

  const directory = entry.slice(0, entry.lastIndexOf('/') + 1)
  const assets = new Set()
  function include(path, pattern) {
    if (typeof path !== 'string' || /^[\\/]/.test(path) || !pattern.test(path)) {
      throw new TypeError('模型含有不支持的文件引用。')
    }
    const resolved = modelPath(directory + path)
    assets.add(resolved)
    if (assets.size > modelFileLimit) throw new TypeError('模型引用的文件过多。')
    return resolved
  }

  const references = {
    Moc: include(source.Moc, /\.moc3$/i),
    Textures: source.Textures.map(file => include(file, /\.(?:png|jpe?g|webp)$/i)),
  }
  const optional = {
    Physics: /\.physics3\.json$/i,
    Pose: /\.pose3\.json$/i,
    UserData: /\.userdata3\.json$/i,
    DisplayInfo: /\.cdi3\.json$/i,
  }
  for (const [key, suffix] of Object.entries(optional)) {
    if (source[key] != null) references[key] = include(source[key], suffix)
  }
  if (Array.isArray(source.Expressions)) {
    references.Expressions = source.Expressions.map(({ Name, File }) => ({
      Name: typeof Name === 'string' ? Name.slice(0, 150) : '',
      File: include(File, /\.exp3\.json$/i),
    }))
  }
  if (source.Motions && typeof source.Motions === 'object' && !Array.isArray(source.Motions)) {
    references.Motions = Object.fromEntries(Object.entries(source.Motions).map(([group, motions]) => [
      group,
      motions.map(({ File, FadeInTime, FadeOutTime }) => ({
        File: include(File, /\.motion3\.json$/i),
        ...(Number.isFinite(FadeInTime) ? { FadeInTime } : {}),
        ...(Number.isFinite(FadeOutTime) ? { FadeOutTime } : {}),
      })),
    ]))
  }

  return {
    manifest: {
      Version: 3, FileReferences: references,
      Groups: Array.isArray(raw.Groups) ? raw.Groups : [],
      HitAreas: Array.isArray(raw.HitAreas) ? raw.HitAreas : [],
    },
    assets: [...assets],
  }
}

export function substituteAssets(manifest, urls) {
  const refs = manifest.FileReferences
  function file(path) {
    const url = urls.get(path)
    if (!url) throw new TypeError('模型引用的资源未加载。')
    return url
  }
  if (manifest.format === 'layered') {
    const parts = Object.fromEntries(Object.entries(manifest.parts).map(([id, layer]) =>
      [id, { ...layer, file: file(layer.file) }]))
    return { ...manifest, parts }
  }

  return {
    ...manifest,
    FileReferences: {
      Moc: file(refs.Moc),
      Textures: refs.Textures.map(file),
      ...Object.fromEntries(['Physics', 'Pose', 'UserData', 'DisplayInfo']
        .filter(key => refs[key]).map(key => [key, file(refs[key])])),
      ...(refs.Expressions && { Expressions: refs.Expressions.map(entry => ({ ...entry, File: file(entry.File) })) }),
      ...(refs.Motions && { Motions: Object.fromEntries(Object.entries(refs.Motions).map(([group, entries]) => [
        group, entries.map(entry => ({ ...entry, File: file(entry.File) })),
      ])) }),
    },
  }
}

export function isModelId(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)
}
