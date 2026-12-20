import { useRef, useState, useLayoutEffect, useEffect } from 'react'
import { Glass, Button } from 'glisse'
import { Pencil, Plus, Grid2X2, Ellipsis } from 'lucide-react'
import { Art } from './art'
import { insertAt } from './reorder'
import { usePages } from './useMotion'

const perPage = 9
export function FolderMenu({ menu, rename, manage, edit, close }) {
  const pressed = useRef(false)
  return (
    <div
      className="folder-shade menu-shade"
      onPointerDown={(e) => {
        pressed.current = true
        if (e.target === e.currentTarget) close()
      }}
      onClickCapture={(e) => {
        if (e.detail && !pressed.current) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      <Glass
        role="menu"
        aria-label="フォルダの操作"
        className="folder-menu"
        style={{
          left: Math.max(10, Math.min(innerWidth - 240, menu.x - 115)),
          top: Math.max(10, Math.min(innerHeight - 180, menu.y + 40)),
          borderRadius: 22,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button role="menuitem" autoFocus onClick={rename}>
          名称変更
          <Pencil />
        </button>
        <button role="menuitem" onClick={manage}>
          アプリを管理
          <Plus />
        </button>
        <button role="menuitem" onClick={edit}>
          ホーム画面を編集
          <Grid2X2 />
        </button>
      </Glass>
    </div>
  )
}

export function FolderView({
  folder,
  folderKey,
  map,
  clear,
  labels,
  launch,
  manage,
  close,
  update,
  pullOut,
  edit,
  editing,
  rename,
  reduce,
}) {
  const [n, go] = useState(0),
    [width, resize] = useState(0),
    [preview, move] = useState(null)
  const [naming, setNaming] = useState(rename)
  const viewport = useRef(null),
    strip = useRef(null),
    card = useRef(null),
    drag = useRef(null),
    block = useRef(0),
    floating = useRef(null)
  const items = preview?.order || folder.items
  const count = Math.ceil(items.length / perPage)
  const current = Math.min(n, count - 1)
  const motion = usePages(strip, width, current, count, reduce, go, null, true)
  const origin = useRef(null)
  useLayoutEffect(() => {
    const el = viewport.current
    const measure = () => resize(el.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    const icon = Array.from(document.querySelectorAll('.page [data-tile]')).find(
      (el) => el.dataset.tile === folderKey,
    )
    const r = icon?.getBoundingClientRect()
    if (r && !reduce) {
      const f = card.current.getBoundingClientRect()
      origin.current =
        'translate(' +
        (r.x + r.width / 2 - f.x - f.width / 2) +
        'px,' +
        (r.y + r.height / 2 - f.y - f.height / 2) +
        'px) scale(' +
        r.width / f.width +
        ')'
      card.current.animate(
        [
          { transform: origin.current, opacity: 0.5 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 340, easing: 'cubic-bezier(.18,.8,.25,1.04)' },
      )
    }
    return () => {
      observer.disconnect()
      clearTimers(drag.current)
    }
  }, [])
  function dismiss() {
    if (!origin.current) {
      close()
      return
    }
    const anim = card.current.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: origin.current, opacity: 0 },
      ],
      { duration: 210, easing: 'ease-in', fill: 'forwards' },
    )
    anim.onfinish = close
  }
  function clearTimers(g) {
    clearTimeout(g?.long)
    clearTimeout(g?.edge)
  }
  function begin(e) {
    if (drag.current || e.button !== 0 || !e.isPrimary) return
    const btn = e.target.closest('[data-member]')
    const id = btn?.dataset.member
    const g = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      id,
      held: edit && !!id,
      index: items.indexOf(id),
      page: current,
    }
    drag.current = g
    ;(btn || viewport.current).setPointerCapture(e.pointerId)
    if (!edit)
      g.long = setTimeout(() => {
        editing(true)
        g.held = !!id
        g.activated = true
      }, 460)
  }
  function arrange(g) {
    const r = g.rect
    const cell = (value) => Math.max(0, Math.min(2, Math.floor(value * 3)))
    const col = cell((g.cx - r.x) / r.width),
      row = cell((g.cy - r.y) / r.height)
    const index = Math.min(folder.items.length - 1, g.page * perPage + row * 3 + col)
    if (g.order && index === g.index) return
    g.index = index
    g.order = insertAt(folder.items, g.id, index)
    move({ id: g.id, order: g.order })
  }
  function moving(e) {
    const g = drag.current
    if (!g || g.pointer !== e.pointerId) return
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 7) return
    if (!g.moved) {
      g.moved = true
      clearTimeout(g.long)
      viewport.current.setPointerCapture(g.pointer)
      if (!g.held) motion.begin(g)
      else {
        g.rect = viewport.current.getBoundingClientRect()
        g.outer = card.current.getBoundingClientRect()
      }
    }
    if (!g.held) {
      motion.move(g, dx)
      return
    }
    const r = g.outer
    g.cx = e.clientX
    g.cy = e.clientY
    if (g.cx < r.left - 9 || g.cx > r.right + 9 || g.cy < r.top - 9 || g.cy > r.bottom + 9) {
      clearTimers(g)
      drag.current = null
      e.stopPropagation()
      pullOut(e, g.id)
      return
    }
    const direction = g.cx < g.rect.left + 12 ? -1 : g.cx > g.rect.right - 12 ? 1 : 0
    if (direction !== g.direction) {
      clearTimeout(g.edge)
      g.direction = direction
      if (direction)
        g.edge = setTimeout(function flip() {
          const next = g.page + direction
          if (drag.current !== g || next < 0 || next >= count) return
          go(next)
          g.page = next
          arrange(g)
          g.edge = setTimeout(flip, 760)
        }, 510)
    }
    if (floating.current) floating.current.style.translate = g.cx + 'px ' + g.cy + 'px'
    arrange(g)
  }
  useLayoutEffect(() => {
    const g = drag.current
    if (floating.current && g) floating.current.style.translate = g.cx + 'px ' + g.cy + 'px'
  }, [preview])
  function end(e, cancel = false) {
    const g = drag.current
    if (!g || e.pointerId !== g.pointer) return
    clearTimers(g)
    drag.current = null
    if (g.moved || g.activated) block.current = Date.now() + 330
    if (g.moved && !g.held) motion.end(g, cancel)
    if (g.order && !cancel) update(folder.name, g.order)
    move(null)
  }
  useEffect(() => {
    function key(e) {
      if (e.isComposing || e.target.tagName === 'INPUT') return
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        if (drag.current) end({ pointerId: drag.current.pointer }, true)
        else dismiss()
      }
      if (!drag.current && ['ArrowLeft', 'ArrowRight'].includes(e.key))
        go(Math.max(0, Math.min(count - 1, current + (e.key === 'ArrowLeft' ? -1 : 1))))
    }
    function cancel() {
      if (drag.current) end({ pointerId: drag.current.pointer }, true)
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', cancel)
    }
  })
  const art = (id) => <Art app={map.get(id) || { id, name: '未インストール' }} clear={clear} />
  return (
    <div
      className={'folder-shade' + (edit ? ' sorting' : '')}
      role="dialog"
      aria-modal="true"
      aria-label={folder.name}
      onClick={(e) => {
        if (e.target === e.currentTarget && Date.now() > block.current) dismiss()
      }}
    >
      <div className="folder-tools">
        <Button aria-label="フォルダを編集" title="アプリを管理" icon={<Ellipsis />} onClick={manage} />
        {edit && (
          <Button
            variant="filled"
            onClick={() => {
              setNaming(false)
              editing(false)
            }}
          >
            完了
          </Button>
        )}
      </div>
      <div className="folder-stage" ref={card}>
        {naming ? (
          <input
            autoFocus
            maxLength={28}
            className="folder-title"
            aria-label="フォルダ名"
            defaultValue={folder.name}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => {
              setNaming(false)
              const name = e.target.value.trim()
              if (name && name !== folder.name) update(name, folder.items)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Escape') {
                e.target.value = folder.name
                e.target.blur()
              } else if (e.key === 'Enter') e.target.blur()
            }}
          />
        ) : (
          <button className="folder-title" aria-label="名称変更" onClick={() => setNaming(true)}>
            {folder.name}
          </button>
        )}
        <Glass className="folder-card" style={{ borderRadius: '12%' }}>
          <div
            className="folder-viewport"
            ref={viewport}
            onPointerDown={begin}
            onPointerMove={moving}
            onPointerUp={end}
            onPointerCancel={(e) => end(e, true)}
          >
            <div className="folder-grid" ref={strip}>
              {items.map((id, i) => {
                const p = Math.floor(i / perPage)
                if (Math.abs(p - current) > 1) return null
                const a = map.get(id)
                return (
                  <button
                    key={id}
                    data-member={id}
                    className={preview?.id === id ? 'member-hole' : ''}
                    inert={p !== current}
                    aria-label={a?.label || a?.name || '未インストール'}
                    style={{
                      transform:
                        'translate3d(' +
                        ((i % 3) + p * 3) * 100 +
                        '%,' +
                        (Math.floor(i / 3) % 3) * 100 +
                        '%,0)',
                    }}
                    onClick={() => {
                      if (!edit && Date.now() > block.current) launch(id)
                    }}
                  >
                    {art(id)}
                    {labels && (
                      <span className="member-label">{a?.label || a?.name || '未インストール'}</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
          {count > 1 && (
            <div className="folder-pages">
              {Array.from({ length: count }, (_, i) => (
                <button
                  key={i}
                  aria-label={i + 1 + 'ページ'}
                  aria-current={i === current}
                  onClick={() => go(i)}
                >
                  <i />
                </button>
              ))}
            </div>
          )}
        </Glass>
      </div>
      {preview && (
        <div className="member-ghost" ref={floating}>
          {art(preview.id)}
        </div>
      )}
    </div>
  )
}
