import test from 'node:test'
import assert from 'node:assert/strict'
import { groupOn, writeFolder, folderOf, unpin } from '../src/groups.js'
import { axis, edge, destination } from '../src/motion.js'
const original = { home: ['a', '@clock', 'b', 'c', 'd'], dock: ['a'], recent: [] }
const key = 'folder:1'
const grouped = groupOn(original, 'a', 'b', key)
test('drop replaces the target, preserves the Dock and excludes widgets and nested folders', () => {
  assert.deepEqual(grouped.home, ['@clock', key, 'c', 'd'])
  assert.deepEqual(grouped.folders[key].items, ['b', 'a'])
  assert.equal(grouped.dock, original.dock)
  assert.equal(groupOn(original, '@clock', 'b', key), original)
  assert.equal(groupOn(grouped, key, 'c', 'folder:2'), grouped)
  assert.equal(groupOn(original, 'a', 'a', key), original)
})
test('add, rename and release members without duplicate pins', () => {
  const added = groupOn(grouped, 'c', key, 'unused')
  assert.deepEqual(added.folders[key].items, ['b', 'a', 'c'])
  const renamed = writeFolder(added, key, ' Personal ', ['b', 'c', 'c', 'new'])
  assert.equal(renamed.folders[key].name, 'Personal')
  assert.deepEqual(renamed.home, ['@clock', key, 'a', 'd'])
  assert.equal(folderOf(renamed, 'c'), key)
  assert.deepEqual(writeFolder(renamed, key, '', []).home, ['@clock', 'b', 'c', 'new', 'a', 'd'])
  const single = unpin(grouped, 'a')
  assert.deepEqual(single.folders[key].items, ['b'])
  assert.deepEqual(unpin(single, 'b').home, ['@clock', 'c', 'd'])
  assert.deepEqual(unpin(added, 'b').folders[key].items, ['a', 'c'])
})
test('extracting the final member removes only the empty folder', () => {
  const single = writeFolder(grouped, key, 'One', ['a'])
  assert.deepEqual(single.home, ['@clock', key, 'b', 'c', 'd'])
  assert.deepEqual(single.folders[key].items, ['a'])
  const empty = writeFolder(single, key, 'One', [])
  assert.deepEqual(empty.home, ['@clock', 'a', 'b', 'c', 'd'])
  assert.deepEqual(empty.folders, {})
})
test('picker allows new apps and leaves apps in other folders alone', () => {
  const other = writeFolder(grouped, 'folder:2', '', ['x', 'y', 'a'])
  assert.deepEqual(other.home, [...grouped.home, 'folder:2'])
  assert.deepEqual(other.folders['folder:2'].items, ['x', 'y'])
  assert.equal(writeFolder(grouped, 'folder:2', '', ['x', 'a']), grouped)
})
test('paging is direct between boundaries, resists beyond, and uses velocity for short flicks', () => {
  assert.equal(edge(-475, -800, 0), -475)
  assert.ok(edge(150, -800, 0) < 75)
  assert.equal(destination(-70, 0, 1000, 0, 3), 0)
  assert.equal(destination(-70, -1100, 1000, 0, 3), 1)
  assert.equal(destination(-2800, -1500, 1000, 1, 3), 2)
  assert.equal(destination(-850, -1100, 1000, 1, 1), 1)
})
test('spring can be interrupted and reduced motion completes synchronously', (t) => {
  let cb,
    now = performance.now(),
    painted,
    completed = 0
  t.after(() => {
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  })
  globalThis.requestAnimationFrame = (f) => {
    cb = f
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    cb = null
  }
  const a = axis((x) => (painted = x))
  a.settle(900, false, () => completed++)
  cb((now += 32))
  const x = a.grab()
  assert.ok(x > 0 && x < 900)
  assert.equal(cb, null)
  a.track(x + 55)
  assert.equal(painted, x + 55)
  a.settle(0, false, () => completed++, 0)
  for (let i = 0; i < 100 && completed === 0; i++) cb((now += 16))
  assert.equal(painted, 0)
  assert.equal(completed, 1)
  a.settle(800, true, () => completed++)
  assert.equal(painted, 800)
  assert.equal(completed, 2)
})
