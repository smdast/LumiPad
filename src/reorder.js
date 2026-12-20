import { createPacker } from './model.js'

// Calculate insertion slots once. Animated neighbours never become moving hit targets.
export function insertAt(order, id, index) {
  const next = order.filter((item) => item !== id)
  next.splice(index, 0, id)
  return next
}
export function dropSlots(order, id, cols, rows) {
  const result = [],
    packer = createPacker(cols, rows)
  const other = order.filter((item) => item !== id)
  const from = order.indexOf(id)
  // Only the prefix can affect the position of the next icon or 2x2 widget.
  for (let i = 0; i <= other.length; i++) {
    const { x, y, size, page } = packer.peek(id)
    if (i < other.length) packer.add(other[i])
    const slot = { index: i, page, x: x + size / 2, y: y + size / 2 }
    const previous = result.at(-1)
    if (previous && previous.page === slot.page && previous.x === slot.x && previous.y === slot.y) {
      if (Math.abs(i - from) < Math.abs(previous.index - from)) result[result.length - 1] = slot
    } else result.push(slot)
  }
  return result
}

export function beginPreview(g, stage, order, cols, rows, page, labels) {
  const rect = g.pickup || g.el.parentElement.getBoundingClientRect()
  g.left = rect.left
  g.top = rect.top
  g.from = order.indexOf(g.id)
  g.origin = page
  g.page = page
  g.order = order
  g.index = g.from
  const dock = g.area === 'dock'
  if (dock) {
    g.slots = [...document.querySelectorAll('.dock .tile[data-area="dock"]')].map((el, index) => {
      const r = el.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, index, page }
    })
  } else {
    const box = stage.getBoundingClientRect()
    const style = getComputedStyle(stage.firstElementChild)
    const left = parseFloat(style.paddingLeft),
      top = parseFloat(style.paddingTop)
    const w = (box.width - 2 * left) / cols,
      h = (box.height - top) / rows
    g.slots = dropSlots(order, g.id, cols, rows).map((slot) => ({
      ...slot,
      x: left + slot.x * w,
      y: box.top + top + slot.y * h - (labels ? 9 : 0),
    }))
  }
  // Keep the dragged tile centred on its original pickup offset.
  g.ox = rect.left + rect.width / 2 - g.x
  g.oy = rect.top + rect.height / 2 - g.y
}
export function closestSlot(g, x, y, page) {
  let best = null,
    min = Infinity
  for (const slot of g.slots) {
    if (slot.page !== page) continue
    const score = Math.hypot(slot.x - x - g.ox, slot.y - y - g.oy) - (slot.index === g.index ? 12 : 0)
    if (score < min) {
      best = slot
      min = score
    }
  }
  return best
}
export function capturePositions(area) {
  const positions = new Map()
  for (const tile of document.querySelectorAll('.tile[data-area="' + area + '"]')) {
    positions.set(tile.dataset.tile, tile.getBoundingClientRect())
  }
  return positions
}
export function animateReflow(positions, area, id, drop) {
  const moves = []
  for (const tile of document.querySelectorAll('.tile[data-area="' + area + '"]')) {
    const key = tile.dataset.tile
    const from = key === id ? drop : positions.get(key)
    if (!from) continue
    tile.getAnimations().forEach((a) => {
      if (a.id === 'shift') a.cancel()
    })
    moves.push({ tile, from, landing: key === id })
  }
  const frames = moves.map(({ tile, from, landing }) => {
    const to = tile.getBoundingClientRect()
    return { tile, dx: from.left - to.left, dy: from.top - to.top, landing }
  })
  for (const { tile, dx, dy, landing } of frames) {
    if (!dx && !dy && !landing) continue
    tile.animate(
      [
        { transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + (landing ? 1.07 : 1) + ')' },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ],
      { id: 'shift', duration: landing ? 240 : 270, easing: 'cubic-bezier(.17,.8,.23,1.04)' },
    )
  }
}
