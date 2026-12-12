import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pack } from '../src/model.js'
import { dropSlots, insertAt, closestSlot } from '../src/reorder.js'

const home = Array.from({ length: 103 }, (_, i) => (i % 11 === 0 ? '@' : 'app') + i)
test('widgets and apps fit every supported grid without overlap or loss', () => {
  for (let cols = 4; cols <= 10; cols++)
    for (let rows = 3; rows <= 7; rows++) {
      const pages = pack(home, cols, rows)
      assert.deepEqual(
        pages.flat().map((t) => t.id),
        home,
      )
      for (const page of pages) {
        const used = new Set()
        for (const { x, y, size } of page)
          for (let a = x; a < x + size; a++)
            for (let b = y; b < y + size; b++) {
              assert(a < cols && b < rows && !used.has(a + b * cols))
              used.add(a + b * cols)
            }
      }
    }
})
test('every proposed tile centre equals the result after releasing it', () => {
  for (const id of ['@0', 'app1', '@44', 'app102'])
    for (const [cols, rows] of [
      [4, 3],
      [6, 4],
      [10, 7],
    ]) {
      const before = home.slice()
      const slots = dropSlots(home, id, cols, rows)
      assert(slots.some((s) => s.index === home.indexOf(id)))
      for (const slot of slots) {
        const layout = pack(insertAt(home, id, slot.index), cols, rows)
        const tile = layout[slot.page].find((t) => t.id === id)
        assert.equal(tile.x + tile.size / 2, slot.x)
        assert.equal(tile.y + tile.size / 2, slot.y)
      }
      assert.deepEqual(home, before)
    }
})
test('the previous target wins near a boundary until the pointer moves decisively', () => {
  const state = {
    ox: 0,
    oy: 0,
    index: 0,
    slots: [
      { page: 0, index: 0, x: 20, y: 20 },
      { page: 0, index: 1, x: 120, y: 20 },
    ],
  }
  assert.equal(closestSlot(state, 71, 20, 0).index, 0)
  assert.equal(closestSlot(state, 93, 20, 0).index, 1)
  assert.equal(closestSlot(state, 93, 20, 1), null)
})
