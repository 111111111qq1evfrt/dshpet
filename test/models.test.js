import assert from 'node:assert/strict'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { builtinModelId, inspectModel, substituteAssets } from '../src/model-manifest.js'
import { registerModelRoutes } from '../src/models.js'
import { validatePreferences } from '../src/preferences.js'

const model = {
  Version: 3,
  FileReferences: {
    Moc: 'data/pet.moc3',
    Textures: ['../textures/pet.png'],
    Motions: { Idle: [{ File: 'waves/wave.motion3.json', Sound: 'voice.wav', FadeInTime: 0 }] },
  },
}

test('imports a model closure across nested directories without referencing audio', () => {
  const inspected = inspectModel('pack/sub/pet.model3.json', model)
  assert.deepEqual(inspected.assets, [
    'pack/sub/data/pet.moc3', 'pack/textures/pet.png', 'pack/sub/waves/wave.motion3.json',
  ])
  assert.deepEqual(inspected.manifest.FileReferences.Motions.Idle, [{
    File: 'pack/sub/waves/wave.motion3.json', FadeInTime: 0,
  }])
  const substitutions = new Map(inspected.assets.map((path, index) => [path, `blob:asset-${index}`]))
  const mounted = substituteAssets(inspected.manifest, substitutions)
  assert.equal(mounted.FileReferences.Moc, 'blob:asset-0')
  assert.deepEqual(mounted.FileReferences.Textures, ['blob:asset-1'])
  assert.equal(mounted.FileReferences.Motions.Idle[0].File, 'blob:asset-2')
})

test('rejects unsafe paths and unsupported asset types', () => {
  for (const Moc of ['../../outside.moc3', 'C:/another.moc3', '.. /secret.moc3', 'CON.moc3', 'cover.wav']) {
    assert.throws(() => inspectModel('pack/pet.model3.json', {
      ...model, FileReferences: { Moc, Textures: ['pet.png'] },
    }), TypeError, Moc)
  }
})

test('imports upstream layered character textures as local visual assets', () => {
  const layer = {
    file: 'assets/chibi/parts/head_face.png', rect: [199, 145, 233, 287], pivot: [314, 336], mesh: [14, 14],
  }
  const rig = { canvas: { width: 640, height: 960 }, parts: { head_face: layer } }
  const { manifest, assets } = inspectModel('Gemini/rig_manifest.json', rig)
  assert.deepEqual(assets, ['Gemini/parts/head_face.png'])
  const mounted = substituteAssets(manifest, new Map([[assets[0], 'data:image/png;base64,aaa']]))
  assert.equal(mounted.format, 'layered')
  assert.equal(mounted.parts.head_face.file, 'data:image/png;base64,aaa')

  for (const file of ['../face.png', 'parts/face.js', 'https://example.test/face.png']) {
    assert.throws(() => inspectModel('rig_manifest.json', { ...rig, parts: { head_face: { ...layer, file } } }), TypeError)
  }
  assert.throws(() => inspectModel('rig_manifest.json', {
    ...rig, parts: { head_face: { ...layer, mesh: [24, 100] } },
  }), TypeError)
})

test('a fresh profile selects and serves the bundled visual model', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'dshpet-bundled-model-'))
  t.after(() => rmdir(directory))
  const routes = new Map()
  registerModelRoutes({
    profileContext: { dir: directory },
    connection: { fetch: { register: route => routes.set(route.path, route.fetch) } },
  })
  const get = query => routes.get('/api/dshpet.models')(new Request(`http://localhost/api/dshpet.models${query}`))
  const catalog = await (await get('')).json()
  assert.deepEqual(catalog.models.map(item => item.id), [builtinModelId])
  assert.equal(catalog.runtime, false)
  assert.equal(validatePreferences({}).modelId, builtinModelId)
  assert.equal(validatePreferences({ modelId: null }).modelId, null)
  assert.equal(validatePreferences({ modelId: '23456789-abcd-4321-abcd-0123456789ab' }).modelId,
    '23456789-abcd-4321-abcd-0123456789ab')

  const id = `?id=${builtinModelId}`
  const { assets, manifest } = await (await get(id)).json()
  assert.equal(manifest.FileReferences.Expressions.length, 44)
  assert.equal(Object.values(manifest.FileReferences.Motions).flat().length, 8)
  assert.ok(assets.every(file => !/\.(?:wav|mp3|ogg|m4a)$/i.test(file)))
  const moc = await get(`${id}&asset=${encodeURIComponent(manifest.FileReferences.Moc)}`)
  assert.equal(moc.status, 200)
  assert.equal(Buffer.from(await moc.arrayBuffer()).subarray(0, 4).toString(), 'MOC3')
  assert.equal((await get(`${id}&asset=NOTICE.md`)).status, 404)
})
