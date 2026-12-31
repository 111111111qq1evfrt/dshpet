const movement = ['SittingIdle', 'StandUp', 'StandingIdle', 'SitDown', 'WalkLeft', 'WalkRight', 'Run', 'Turn', 'Jump', 'Dragged', 'Fall', 'Land', 'Peek']
const work = ['Thinking', 'Typing', 'Reading', 'ToolWorking', 'Waiting', 'Success', 'Fail', 'Retry', 'Hungry', 'EatToken', 'Sleep']
const interaction = ['PatHead', 'PokeCheek', 'PullTail', 'Wave', 'Feed']

export function whaleActionGroups(gallery) {
  const motions = (ids, label) => ({
    label,
    items: ids.map(id => ({ label: gallery.motions[id].label, type: 'motion', id })),
  })
  const groups = [
    motions(movement, '姿势与移动'),
    motions(work, '工作状态'),
    motions(interaction, '互动'),
    motions(Object.keys(gallery.motions).filter(id => ![...movement, ...work, ...interaction].includes(id)), '生活动作'),
    {
      label: '角色表情',
      items: Object.entries(gallery.expressions).map(([id, face]) => ({ label: face.label, type: 'face', id })),
    },
  ]
  const stickerGroups = new Map()
  for (const [id, sticker] of Object.entries(gallery.stickers)) {
    if (!stickerGroups.has(sticker.category)) stickerGroups.set(sticker.category, { label: sticker.category, items: [] })
    stickerGroups.get(sticker.category).items.push({ label: sticker.label, type: 'sticker', id })
  }
  return [...groups, ...stickerGroups.values()]
}

export function connectWhaleActionMenu(root, { getGallery, play, relayout, goHome }) {
  const home = root.querySelector('#menu-home')
  const section = root.querySelector('#whale-action-menu')
  const back = root.querySelector('#whale-action-back')
  const list = root.querySelector('#whale-action-list')
  const heading = root.querySelector('#whale-action-heading')
  let groups
  let selected

  function button(label, action) {
    const item = document.createElement('button')
    item.textContent = label
    item.type = 'button'
    item.tabIndex = -1
    item.setAttribute('role', 'menuitem')
    item.addEventListener('click', action)
    return item
  }

  function render(index) {
    selected = index
    const group = groups[index]
    heading.textContent = group?.label ?? '动作与表情'
    list.toggleAttribute('data-categories', !group)
    if (group) {
      list.replaceChildren(...group.items.map(item => button(item.label, () => play(item))))
    } else {
      list.replaceChildren(
        button('随机播放精选表情包', () => play({ type: 'sticker', id: 'random' })),
        ...groups.map(({ label }, index) => button(label + ' ›', () => render(index))),
      )
    }
    relayout()
    list.querySelector('button')?.focus()
  }

  back.addEventListener('click', () => {
    if (selected === undefined) goHome()
    else render()
  })

  return {
    open() {
      const gallery = getGallery()
      if (!gallery) return
      groups = whaleActionGroups(gallery)
      home.hidden = true
      section.hidden = false
      render()
    },
    reset() {
      home.hidden = false
      section.hidden = true
      groups = undefined
      selected = undefined
      list.replaceChildren()
    },
  }
}
