export const whaleActionItems = [
  { label: '挥手', type: 'motion', id: 'Wave' },
  { label: '害羞', type: 'face', id: 'Shy' },
  { label: '跳舞', type: 'motion', id: 'Dance' },
  { label: '吃白饭', type: 'motion', id: 'EatRice' },
  { label: '吹泡泡', type: 'motion', id: 'Bubble' },
  { label: '站着四处看', type: 'motion', id: 'StandLook' },
]

export function whaleStickerGroups(stickers) {
  const groups = new Map()
  for (const [id, sticker] of Object.entries(stickers)) {
    if (!groups.has(sticker.category)) groups.set(sticker.category, { label: sticker.category, items: [] })
    groups.get(sticker.category).items.push({ label: sticker.label, type: 'sticker', id })
  }
  return [...groups.values()]
}

export function connectWhaleActionMenu(root, { getGallery, play, relayout, goHome }) {
  const home = root.querySelector('#menu-home')
  const section = root.querySelector('#whale-action-menu')
  const back = root.querySelector('#whale-action-back')
  const list = root.querySelector('#whale-action-list')
  const heading = root.querySelector('#whale-action-heading')
  let groups
  let selectedGroup
  let opener

  function button(label, action) {
    const item = document.createElement('button')
    item.textContent = label
    item.type = 'button'
    item.tabIndex = -1
    item.setAttribute('role', 'menuitem')
    item.addEventListener('click', action)
    return item
  }

  function render(title, buttons, categories = false, focusIndex = 0) {
    heading.textContent = title
    list.toggleAttribute('data-categories', categories)
    list.replaceChildren(...buttons)
    relayout()
    buttons[focusIndex]?.focus()
  }

  function showItems(title, items) {
    render(title, items.map(item => button(item.label, () => play(item))))
  }

  function showStickerGroups(focusIndex) {
    selectedGroup = undefined
    const random = button('随机播放精选表情包', () => play({ type: 'sticker', id: 'random' }))
    const categories = groups.map((group, index) => button(group.label + ' ›', () => {
      selectedGroup = index
      showItems(group.label, group.items)
    }))
    render('表情包', [random, ...categories], true, focusIndex)
  }

  function open(trigger) {
    opener = trigger
    home.hidden = true
    section.hidden = false
  }

  back.addEventListener('click', () => {
    if (selectedGroup !== undefined) {
      showStickerGroups(selectedGroup + 1)
      return
    }
    const trigger = opener
    goHome()
    trigger?.focus()
  })

  return {
    openActions(trigger) {
      if (!getGallery()) return
      open(trigger)
      showItems('角色动作', whaleActionItems)
    },
    openStickers(trigger) {
      const gallery = getGallery()
      if (!gallery) return
      groups = whaleStickerGroups(gallery.stickers)
      open(trigger)
      showStickerGroups()
    },
    reset() {
      home.hidden = false
      section.hidden = true
      groups = undefined
      selectedGroup = undefined
      opener = undefined
      list.replaceChildren()
    },
  }
}
