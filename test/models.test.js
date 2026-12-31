import assert from 'node:assert/strict'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { builtinModelId, inspectModel, substituteAssets } from '../src/model-manifest.js'
import { registerModelRoutes } from '../src/models.js'
import { validatePreferences } from '../src/preferences.js'
import { whaleActionItems, whaleStickerGroups } from '../src/whale-action-menu.js'
import { sharesWhaleMotionBubble, whaleMotionLines } from '../src/whale-motion-bubbles.js'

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
  assert.equal(validatePreferences({}).whaleIdlePose, null)
  assert.equal(validatePreferences({ whaleIdlePose: 'DeskDoze' }).whaleIdlePose, 'DeskDoze')
  assert.throws(() => validatePreferences({ whaleIdlePose: '../DeskDoze' }), TypeError)
  assert.equal(validatePreferences({ modelId: '23456789-abcd-4321-abcd-0123456789ab' }).modelId,
    '23456789-abcd-4321-abcd-0123456789ab')

  const id = `?id=${builtinModelId}`
  const { assets, manifest } = await (await get(id)).json()
  assert.equal(manifest.format, 'whale-sprites')
  assert.equal(Object.keys(manifest.expressions).length, 24)
  assert.equal(Object.keys(manifest.motions).length, 51)
  assert.equal(Object.keys(manifest.stickers).length, 100)
  assert.equal(manifest.preloadStickers.length, 3)
  assert.equal(manifest.featuredStickers.length, 16)
  assert.ok([...manifest.preloadStickers, ...manifest.failureStickers]
    .every(id => manifest.featuredStickers.includes(id)))
  assert.ok(manifest.lifeActions.includes('Dance'))
  const loopingClips = ['StandingIdle', 'SittingIdle', 'Typing', 'Thinking', 'SleepBreathing']
  assert.deepEqual(Object.keys(manifest.clips).filter(id => manifest.clips[id].loop), loopingClips)
  assert.equal(Object.keys(manifest.clips).length, 15)
  const animatedClips = new Map(Object.values(manifest.clips).map(clip => [clip.image, clip]))
  assert.ok(Object.values(manifest.clips).every(({ image, still }) => assets.includes(image) && assets.includes(still)))
  assert.ok(Object.entries(manifest.clips).every(([id, clip]) => id === 'SleepBreathing' || clip.bubbles.length))
  assert.equal(manifest.idlePools.seated.length, 4)
  assert.equal(manifest.idlePools.standing.length, 4)
  assert.equal(manifest.workPools.working.length, 4)
  assert.ok([...Object.values(manifest.idlePools).flat(), ...Object.values(manifest.workPools).flat()]
    .every(action => Object.hasOwn(manifest.motions, action)))
  assert.deepEqual(whaleActionItems.map(({ id }) => id), ['Wave', 'Shy', 'Dance', 'EatRice', 'Bubble', 'StandLook'])
  const motions = { ...manifest.motions, Dance: manifest.danceAction }
  for (const { id, type } of whaleActionItems) {
    assert.ok(Object.hasOwn(type === 'face' ? manifest.expressions : motions, id))
  }
  for (const id of [...Object.keys(motions), 'Shy']) assert.ok(whaleMotionLines[id], id)
  assert.equal(sharesWhaleMotionBubble('SitDown', 'SittingIdle'), true)
  assert.equal(sharesWhaleMotionBubble('StandUp', 'StandingIdle'), true)
  assert.equal(sharesWhaleMotionBubble('Fall', 'Land'), true)
  assert.equal(sharesWhaleMotionBubble('Thinking', 'Typing'), false)
  const groups = whaleStickerGroups(manifest.stickers)
  assert.equal(groups.length, 7)
  const stickerItems = groups.flatMap(group => group.items)
  assert.deepEqual(stickerItems.map(({ id }) => id).sort(), Object.keys(manifest.stickers).sort())
  assert.ok(stickerItems.every(({ type }) => type === 'sticker'))
  assert.ok(assets.every(file => !/\.(?:wav|mp3|ogg|m4a)$/i.test(file)))
  assert.equal((await get(`${id}&asset=model%2Fc_0120.moc3`)).status, 404)
  assert.equal((await get(`${id}&asset=NOTICE.md`)).status, 404)
  for (const pose of assets) {
    const response = await get(`${id}&asset=${encodeURIComponent(pose)}`)
    assert.equal(response.status, 200)
    if (pose.endsWith('.webp')) {
      assert.equal(response.headers.get('content-type'), 'image/webp')
      const bytes = Buffer.from(await response.arrayBuffer())
      assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
      if (pose.startsWith('reactions/') || pose === manifest.danceAction.image || animatedClips.has(pose)) {
        assert.equal(bytes.subarray(30, 34).toString(), 'ANIM')
        if (pose === manifest.danceAction.image) assert.equal(bytes.readUInt16LE(42), 1)
        if (animatedClips.has(pose)) assert.equal(bytes.readUInt16LE(42), animatedClips.get(pose).loop ? 0 : 1)
      }
    } else {
      const template = await response.json()
      assert.ok(Array.isArray(template.Curves ?? template.Parameters))
    }
  }
})
