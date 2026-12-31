import { Application, Assets, extensions } from 'pixi.js'
import { Live2DModel, Live2DPlugin, MotionPriority } from 'untitled-pixi-live2d-engine/cubism'
import { createDragonMotion } from './dragon-motion.js'
import { createReactionSelector, postureGroups } from './live2d-reactions.js'

extensions.add(Live2DPlugin)
const textures = Assets.loader.parsers.find(parser => parser.name === 'loadTextures')
if (textures) textures.config.preferWorkers = false

export async function mount(target, settings, signal) {
  const app = new Application()
  await app.init({
    width: Math.max(1, target.clientWidth || 180), height: Math.max(1, target.clientHeight || 220),
    autoDensity: true, backgroundAlpha: 0, antialias: true, preference: 'webgl', autoStart: false,
    resolution: Math.min(2, window.devicePixelRatio || 1),
  })
  let model
  let observer
  let disposal
  let reactionTimeout

  function close() {
    disposal ??= (async () => {
      window.clearTimeout(reactionTimeout)
      observer?.disconnect()
      app.stop()
      try {
        model?.destroy()
      } finally {
        app.destroy({ removeView: true })
        const loaded = settings.FileReferences.Textures.filter(url => Assets.cache.has(url))
        await Promise.allSettled(loaded.map(url => Assets.unload(url)))
      }
    })()
    return disposal
  }

  try {
    signal.throwIfAborted()
    model = await Live2DModel.from(settings, {
      ticker: app.ticker, autoHitTest: false, autoFocus: false, anchorMode: 'drawable',
    })
    const core = model.internalModel.coreModel.getModel()
    const dragonMotion = createDragonMotion(core.parameters.ids)
    if (!core.drawables.renderOrders && core.renderOrders) {
      // Cubism 5.3 moved render orders from Drawables to the Core model.
      if (core.renderOrders.length !== core.drawables.count) throw new Error('当前渲染器尚不支持含离屏绘制的 Cubism 模型。')
      Object.defineProperty(core.drawables, 'renderOrders', { get: () => core.renderOrders })
    }
    app.stage.addChild(model)
    signal.throwIfAborted()
    const naturalWidth = model.width
    const naturalHeight = model.height
    if (naturalWidth <= 0 || naturalHeight <= 0) throw new Error('模型尺寸无效。')

    model.anchor.set(0.5, 1)
    const bottom = dragonMotion ? 6 : 2
    function fit() {
      const width = target.clientWidth
      const height = target.clientHeight
      if (width < 1 || height < 1) return
      app.renderer.resize(width, height)
      model.scale.set(Math.min(width / naturalWidth, height / naturalHeight) * (dragonMotion ? 0.88 : 0.97))
      model.position.set(width / 2, height - bottom)
    }
    target.append(app.canvas)
    fit()
    observer = new ResizeObserver(fit)
    observer.observe(target)
    if (dragonMotion) {
      app.ticker.add(ticker => {
        const { x, y, rotation } = dragonMotion.advance(ticker.deltaMS)
        const { width, height } = app.renderer.screen
        model.position.set(width / 2 + height * x, height - bottom + height * y)
        model.rotation = rotation
      })
    }
    const selectReaction = createReactionSelector(settings.FileReferences)
    const manager = model.internalModel.motionManager
    const expressions = manager.expressionManager
    const canChangePosture = postureGroups(settings.FileReferences).length > 0
    if (canChangePosture) manager.groups.idle = 'SittingIdle'
    let standing = false
    let changingPosture = false
    let phase = 'idle'
    let phaseExpression
    let reactionMotion

    function setExpression(name) {
      if (!expressions) return
      // The engine's reset only changes the live face. Clear its pending and remembered face too.
      expressions.reserveExpressionIndex = -1
      expressions.currentExpression = expressions.defaultExpression
      expressions.resetExpression()
      if (name) void model.expression(name).catch(() => {})
    }

    function playReaction({ motion, expression }) {
      if (reactionMotion) model.stopMotions()
      reactionMotion = standing ? undefined : motion
      if (reactionMotion) {
        void model.motion(motion.group, motion.index, MotionPriority.FORCE, { loop: false }).catch(() => {})
      }
      setExpression(expression)
    }

    const view = {
      show(visible) {
        if (visible) {
          fit()
          app.start()
        } else {
          app.stop()
        }
      },
      react(next) {
        const temporary = next === 'tap' || next === 'alerts'
        if (!temporary && next === phase) return
        const reaction = selectReaction(next)
        if (temporary && !reaction.motion && !reaction.expression && !dragonMotion) return
        if (!temporary) {
          phase = next
          phaseExpression = reaction.expression
        }
        if (changingPosture) return
        dragonMotion?.react(next, reaction.motion?.index)
        window.clearTimeout(reactionTimeout)
        playReaction(reaction)
        if (temporary) {
          reactionTimeout = window.setTimeout(() => setExpression(phaseExpression), next === 'tap' ? 3000 : 4000)
        }
      },
      postureLabel() {
        return canChangePosture && !changingPosture ? (standing ? '坐下' : '站起来') : undefined
      },
      async togglePosture() {
        if (!view.postureLabel()) return false
        changingPosture = true
        window.clearTimeout(reactionTimeout)
        reactionMotion = undefined
        model.stopMotions()
        const nextStanding = !standing
        const started = await model.motion(nextStanding ? 'StandUp' : 'SitDown', 0, MotionPriority.FORCE, { loop: false })
          .catch(() => false)
        if (!started || disposal) {
          changingPosture = false
          return false
        }
        manager.once('motionFinish', () => {
          standing = nextStanding
          manager.groups.idle = standing ? 'StandingIdle' : 'SittingIdle'
          changingPosture = false
          setExpression(phaseExpression)
        })
        return true
      },
      close,
    }
    return view
  } catch (error) {
    await close()
    throw error
  }
}
