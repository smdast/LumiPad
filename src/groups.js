// Folders occupy one home cell. Members occur exactly once among home items.
export function folderOf(layout, app) {
  return Object.keys(layout?.folders || {}).find((id) => layout.folders[id].items.includes(app))
}
export function writeFolder(layout, key, title, items, anchor) {
  const folders = { ...layout.folders }
  const old = folders[key]
  const members = [...new Set(items)].filter(
    (id) =>
      !id.startsWith('@') && !folders[id] && (!folderOf(layout, id) || folderOf(layout, id) === key),
  )
  if (!old && members.length < 2) return layout
  const returning = (old?.items || []).filter((id) => !members.includes(id))
  const home = []
  const first = old ? key : anchor || layout.home.find((id) => members.includes(id))
  if (members.length > 0) folders[key] = { name: title.trim() || 'フォルダ', items: members }
  else delete folders[key]
  for (const id of layout.home) {
    if (id === first) home.push(...(members.length > 0 ? [key, ...returning] : old.items))
    else if (!members.includes(id)) home.push(id)
  }
  if (!first) home.push(key)
  return { ...layout, folders, home }
}
export function groupOn(layout, app, over, newId) {
  if (
    app === over ||
    !layout.home.includes(app) ||
    !layout.home.includes(over) ||
    app.startsWith('@') ||
    over.startsWith('@') ||
    layout.folders?.[app]
  )
    return layout
  const group = layout.folders?.[over]
  return group
    ? writeFolder(layout, over, group.name, [...group.items, app])
    : writeFolder(layout, newId, 'フォルダ', [over, app], over)
}
export function unpin(layout, id) {
  const key = folderOf(layout, id)
  if (!key) return { ...layout, home: layout.home.filter((x) => x !== id) }
  const group = layout.folders[key]
  const updated = writeFolder(
    layout,
    key,
    group.name,
    group.items.filter((x) => x !== id),
  )
  return { ...updated, home: updated.home.filter((x) => x !== id) }
}
