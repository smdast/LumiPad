import { useState } from 'react'
import { Button, Glass, Input, SearchField } from 'glisse'
import { Check, Plus } from 'lucide-react'
import { Art } from './art'
import { folderOf } from './groups'

const fallback = (id) => ({ id, name: '未インストール' })
export function FolderIcon({ folder, map, clear }) {
  return (
    <Glass className={'folder-icon' + (clear ? ' glass-mini' : '')} style={{ borderRadius: '24%' }}>
      <div>
        {folder.items.slice(0, 9).map((id) => (
          <Art key={id} app={map.get(id) || fallback(id)} />
        ))}
      </div>
    </Glass>
  )
}
export function FolderEditor({ folderKey, layout, apps, map, finish }) {
  const folder = layout.folders?.[folderKey]
  const [name, rename] = useState(folder?.name || ''),
    [items, select] = useState(folder?.items || []),
    [q, filter] = useState('')
  const available = apps.filter((a) => {
    const key = folderOf(layout, a.id)
    return (!key || key === folderKey) && !items.includes(a.id)
  })
  const options = [...items.map((id) => map.get(id) || fallback(id)), ...available].filter((a) =>
    (a.name + ' ' + (a.label || ''))
      .normalize('NFKC')
      .toLowerCase()
      .includes(q.trim().normalize('NFKC').toLowerCase()),
  )
  return (
    <div className="folder-editor">
      <Input
        aria-label="フォルダ名"
        value={name}
        maxLength={28}
        placeholder="フォルダ名"
        onValueChange={rename}
      />
      <SearchField
        aria-label="フォルダに入れるアプリを検索"
        placeholder="アプリを検索"
        value={q}
        onValueChange={filter}
      />
      <div className="member-list">
        {options.map((a) => {
          const chosen = items.includes(a.id)
          return (
            <button
              key={a.id}
              aria-pressed={chosen}
              onClick={() => select(chosen ? items.filter((x) => x !== a.id) : [...items, a.id])}
            >
              <Art app={a} />
              <span>{a.name}</span>
              {chosen ? <Check /> : <Plus />}
            </button>
          )
        })}
        {!options.length && <p>該当するアプリがありません</p>}
      </div>
      <small>
        {folder ? '選択を外したアプリはホームに戻ります。' : 'アプリを2つ以上選択してください。'}
      </small>
      <div className="folder-bar">
        {folder ? (
          <Button destructive onClick={() => finish('', [])}>
            フォルダを解除
          </Button>
        ) : (
          <span />
        )}
        <Button
          variant="filled"
          disabled={items.length < (folder ? 1 : 2)}
          onClick={() => finish(name, items)}
        >
          {items.length}個を{folder ? '保存' : 'まとめる'}
        </Button>
      </div>
    </div>
  )
}
