export function createDragonMotion(parameterIds) {
  if (!['ParamDragonMouseX', 'ParamDragonKeyIndex', 'ParamDragonTailBase'].every(id => parameterIds.includes(id))) return null

  let time = 0
  let phase = 'idle'
  let reaction

  return {
    react(next, index) {
      if (next === 'tap') {
        reaction = { start: time, kind: index === 1 ? 'tilt' : 'hop' }
      } else if (next === 'alerts' || next === 'completed') {
        reaction = { start: time, kind: 'hop' }
        if (next === 'completed') phase = next
      } else {
        phase = next
        reaction = next === 'failed' ? { start: time, kind: 'shake' } : undefined
      }
    },
    advance(milliseconds) {
      time += milliseconds
      const working = phase === 'working' || phase === 'tool'
      const cycle = time * 2 * Math.PI / (working ? 1600 : 2900)
      let x = 0
      let y = -(working ? 0.019 : 0.013) * (1 - Math.cos(cycle))
      let rotation = 0.017 * Math.sin(cycle) + (phase === 'waiting' ? -0.035 : 0)
      if (reaction) {
        const progress = (time - reaction.start) / 950
        if (progress >= 1) {
          reaction = undefined
        } else {
          const strength = Math.sin(progress * Math.PI)
          if (reaction.kind === 'hop') {
            y -= 0.082 * strength
          } else if (reaction.kind === 'tilt') {
            x -= 0.048 * strength
            y -= 0.026 * strength
            rotation += 0.098 * strength
          } else {
            x += 0.03 * strength * Math.sin(progress * 6 * Math.PI)
          }
        }
      }
      return { x, y, rotation }
    },
  }
}
