import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectModel, substituteAssets } from '../src/model-manifest.js'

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
