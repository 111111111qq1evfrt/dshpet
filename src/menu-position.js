export function locateMenu(anchor, menu, viewport) {
  const margin = 8
  const gap = 8
  const clamp = (value, size, space) => Math.max(margin, Math.min(value, space - size - margin))
  const left = anchor.left - menu.width - gap
  const right = anchor.right + gap
  const above = anchor.top - menu.height - gap
  const below = anchor.bottom + gap
  let x = anchor.left
  let y = anchor.top + (anchor.height - menu.height) / 2

  if (left >= margin) x = left
  else if (right + menu.width <= viewport.width - margin) x = right
  else if (above >= margin) y = above
  else if (below + menu.height <= viewport.height - margin) y = below
  else x = anchor.left >= viewport.width - anchor.right ? left : right

  return { left: clamp(x, menu.width, viewport.width), top: clamp(y, menu.height, viewport.height) }
}
