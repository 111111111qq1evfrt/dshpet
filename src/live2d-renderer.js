import { Application, Assets, extensions } from 'pixi.js'
import { Live2DModel, Live2DPlugin, MotionPriority } from 'untitled-pixi-live2d-engine/cubism'

extensions.add(Live2DPlugin)
const textures = Assets.loader.parsers.find(parser => parser.name === 'loadTextures')
if (textures) textures.config.preferWorkers = false

const motionNames = {
  tap: /^(?:tapbody|tap|touch|click)$/i,
  working: /working|thinking/i,
  tool: /tool|working/i,
  waiting: /wait/i,
  completed: /complete|happy|success/i,
  failed: /fail|sad|error/i,
  alerts: /alert|surprise/i,
}

export async function mount(target, settings, signal) {
  const app = new Application()
  await app.init({
    width: Math.max(1, target.clientWidth || 180), height: Math.max(1, target.clientHeight || 220),
    autoDensity: true, backgroundAlpha: 0, antialias: true, preference: 'webgl', autoStart: false,
    resolution: Math.min(2, window.devicePixelRatio || 1),
  })

  try {
    signal.throwIfAborted()
    const model = await Live2DModel.from(settings, {
      ticker: app.ticker, autoHitTest: false, autoFocus: false, anchorMode: 'drawable',
    })
    app.stage.addChild(model)
    signal.throwIfAborted()
    const naturalWidth = model.width
    const naturalHeight = model.height
    if (naturalWidth <= 0 || naturalHeight <= 0) throw new Error('模型尺寸无效。')

    model.anchor.set(0.5, 1)
    function fit() {
      const width = target.clientWidth
      const height = target.clientHeight
      if (width < 1 || height < 1) return
      app.renderer.resize(width, height)
      model.scale.set(Math.min(width / naturalWidth, height / naturalHeight) * 0.97)
      model.position.set(width / 2, height - 2)
    }
    target.append(app.canvas)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(target)
    const groups = Object.keys(settings.FileReferences.Motions ?? {})

    return {
      show(visible) {
        if (visible) {
          fit()
          app.start()
        } else {
          app.stop()
        }
      },
      react(phase) {
        const pattern = motionNames[phase]
        if (!pattern) return
        const group = groups.find(name => pattern.test(name)) ?? (phase === 'tap' ? groups.find(name => name.toLowerCase() !== 'idle') : null)
        if (group) void model.motion(group, undefined, MotionPriority.NORMAL).catch(() => {})
      },
      close() {
        observer.disconnect()
        app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true })
      },
    }
  } catch (error) {
    app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true })
    throw error
  }
}
