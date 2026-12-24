import { GeminiLive2DEngine } from './vendor/gemini-live2d/live2d-engine.js'
import physics from './vendor/gemini-live2d/physics.json'
import expressions from './vendor/gemini-live2d/expressions.json'

const phaseExpressions = {
  idle: 'default',
  working: 'thinking',
  tool: 'thinking',
  waiting: 'shy',
  completed: 'happy',
  failed: 'tsundere',
}
const tapExpressions = ['happy', 'shy', 'shock', 'tsundere']

export async function mountLayered(target, manifest, signal) {
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { width: '100%', height: '100%' })
  const engine = new GeminiLive2DEngine(canvas)
  engine.basePath = ''
  engine.physicsCfg = physics
  engine.expressions = expressions
  let frame
  let lastFrame
  let previousTap
  let phase = 'idle'
  let reactionUntil = 0

  function draw(now) {
    const elapsed = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000))
    lastFrame = now
    if (reactionUntil && now >= reactionUntil) {
      reactionUntil = 0
      engine.setExpression(phaseExpressions[phase])
    }
    engine.update(elapsed)
    engine.render()
    frame = window.requestAnimationFrame(draw)
  }

  function close() {
    window.cancelAnimationFrame(frame)
    frame = undefined
    canvas.remove()
    for (const mesh of Object.values(engine.meshes)) mesh.dispose()
    engine.meshes = {}
    engine.gl.deleteProgram(engine.program)
    engine.gl.deleteProgram(engine.wireProgram)
    engine.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  try {
    signal.throwIfAborted()
    await engine._mountManifest(manifest)
    signal.throwIfAborted()
    engine.camera = { zoom: 1, offsetX: 0, offsetY: -12 }
    engine.targetCamera = { ...engine.camera }
    target.append(canvas)
  } catch (error) {
    close()
    throw error
  }

  return {
    show(visible) {
      if (visible && frame === undefined) {
        lastFrame = performance.now()
        frame = window.requestAnimationFrame(draw)
      } else if (!visible && frame !== undefined) {
        window.cancelAnimationFrame(frame)
        frame = undefined
      }
    },
    react(next) {
      if (next === 'tap') {
        const choices = tapExpressions.filter(expression => expression !== previousTap)
        previousTap = choices[Math.floor(Math.random() * choices.length)]
        engine.setExpression(previousTap)
        reactionUntil = performance.now() + 2800
      } else if (next === 'alerts') {
        engine.setExpression('shock')
        reactionUntil = performance.now() + 4000
      } else if (Object.hasOwn(phaseExpressions, next) && phase !== next) {
        phase = next
        reactionUntil = 0
        engine.setExpression(phaseExpressions[phase])
      }
    },
    close,
  }
}
