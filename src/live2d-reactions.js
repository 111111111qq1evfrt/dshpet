const idleMotion = /^(?:idle|standby|待机|空闲)(?:[\s_-]*\d+)?$/i
const tapMotion = /^(?:tap|touch|click)(?:[\s_-]*(?:body|head|face|\d+))*$|点击|触摸/i
const tapExpression = /^(?:smile|happy|wink|surprise|joy|blush|playful|脸红|爱心眼|星星眼|开心兴奋|调皮|吐舌|冒爱心|感叹号)$/i

const phases = {
  working: { motion: /work|think|工作|思考/i, face: /work|think|focus|工作|思考|专注/i },
  tool: { motion: /tool|work|执行工具|工作/i, face: /focus|think|专注|思考/i },
  waiting: { motion: /wait|等待/i, face: /wait|question|confus|等待|问号|疑惑/i, fallback: /surprise|惊讶/i },
  completed: { motion: /complet|success|happy|完成|成功|开心/i, face: /smile|happy|joy|完成|成功|开心|星星眼/i },
  failed: { motion: /fail|sad|error|失败|悲伤|大哭/i, face: /fail|sad|cry|error|失败|悲伤|大哭|流汗/i, fallback: /surprise|惊讶/i },
  alerts: { motion: /alert|surprise|预警|惊讶/i, face: /alert|surprise|预警|惊讶|感叹号/i },
}

export function postureGroups(references) {
  const groups = references.Motions ?? {}
  const required = ['StandUp', 'SitDown', 'StandingIdle', 'SittingIdle']
  return required.every(group => groups[group]?.length) ? required : []
}

export function createReactionSelector(references, random = Math.random) {
  const posture = postureGroups(references)
  const motions = Object.entries(references.Motions ?? {}).flatMap(([group, entries]) =>
    idleMotion.test(group) || posture.includes(group) ? [] : entries.map((_, index) => ({ group, index })))
  const expressions = [...new Set((references.Expressions ?? []).map(entry => entry.Name).filter(Boolean))]
  const namedTapMotions = motions.filter(({ group }) => tapMotion.test(group))
  const tapMotions = namedTapMotions.length ? namedTapMotions : motions.filter(({ group }) =>
    !Object.values(phases).some(({ motion }) => motion.test(group)))
  const tapExpressions = expressions.filter(name => tapExpression.test(name))
  let lastInteractionMotion
  let lastInteractionExpression

  function pick(items, previous) {
    const choices = items.length > 1 ? items.filter(item => item !== previous) : items
    return choices[Math.floor(random() * choices.length)]
  }

  return phase => {
    if (phase === 'tap') {
      lastInteractionMotion = pick(tapMotions, lastInteractionMotion)
      lastInteractionExpression = pick(tapExpressions, lastInteractionExpression)
      return { motion: lastInteractionMotion, expression: lastInteractionExpression }
    }
    if (!Object.hasOwn(phases, phase)) return {}
    const pattern = phases[phase]
    const faces = expressions.filter(name => pattern.face.test(name))
    return {
      motion: pick(motions.filter(({ group }) => pattern.motion.test(group))),
      expression: pick(faces.length ? faces : expressions.filter(name => pattern.fallback?.test(name))),
    }
  }
}
