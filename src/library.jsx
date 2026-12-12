import { useEffect, useRef, useMemo, useState } from 'react'
import { Glass, SearchField, Button } from 'glisse'
import { RefreshCw, ChevronLeft, Plus, Minus, PanelBottom } from 'lucide-react'
import { Art } from './art'

// Only mount rows in and immediately around the visible area.
export function Library({
  apps,
  home,
  dock,
  launch,
  toggle,
  back,
  loading,
  reload,
  focus,
  scale,
  active,
  clear,
}) {
  const [query, setQuery] = useState(''),
    [menu, show] = useState(null),
    [scroll, row] = useState(0)
  const [bounds, measure] = useState([innerWidth * 0.88, innerHeight * 0.65])
  const viewport = useRef(null),
    hold = useRef(),
    block = useRef(0),
    input = useRef(),
    root = useRef()
  const [w, h] = bounds
  const icon = Math.round((Math.max(42, Math.min(84, innerHeight * 0.086)) * scale) / 100)
  const columns = Math.max(3, Math.floor(w / (icon + 57)))
  const stride = icon + 57,
    start = Math.max(0, scroll - 1)
  const filtered = useMemo(() => {
    const text = query.trim().normalize('NFKC').toLowerCase()
    return apps.filter(
      (a) => !text || (a.name + ' ' + (a.label || '')).normalize('NFKC').toLowerCase().includes(text),
    )
  }, [apps, query])
  function cancel() {
    clearTimeout(hold.current?.timer)
    hold.current = null
  }
  useEffect(() => {
    const obs = new ResizeObserver(([r]) => measure([r.contentRect.width, r.contentRect.height]))
    obs.observe(viewport.current)
    return () => {
      obs.disconnect()
      cancel()
    }
  }, [])
  useEffect(() => {
    if (active && focus) input.current?.focus()
    if (!active) {
      cancel()
      show(null)
      setQuery('')
      input.current?.blur()
    }
  }, [active, focus])
  useEffect(() => {
    viewport.current.scrollTop = 0
    row(0)
    show(null)
  }, [query, columns, stride, apps])
  useEffect(() => {
    if (!active) return
    function key(e) {
      if (e.key === 'Escape' && !e.isComposing) {
        if (menu) show(null)
        else if (query) setQuery('')
        else back()
        e.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [menu, query, active, back])
  function open(app, target) {
    if (!app) return
    block.current = Date.now() + 500
    const box = root.current.getBoundingClientRect(),
      r = target.getBoundingClientRect()
    const cx = r.x + r.width / 2 - box.x
    show({
      app,
      left: Math.max(8, Math.min(box.width - 260, cx - 126)),
      top: Math.max(4, Math.min(box.height - 168, r.bottom - box.y + 4)),
    })
  }
  function begin(e) {
    if (e.button !== 0 || !e.isPrimary) return
    cancel()
    const target = e.target.closest('[data-index]')
    const g = { x: e.clientX, y: e.clientY, id: e.pointerId, target }
    hold.current = g
    if (target) {
      target.setPointerCapture(e.pointerId)
      g.timer = setTimeout(() => {
        g.long = true
        open(filtered[+target.dataset.index], target)
      }, 480)
    }
  }
  function moving(e) {
    let g = hold.current
    if (!g || g.id !== e.pointerId) return
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 9) {
      g.moved = true
      clearTimeout(g.timer)
    }
  }
  function end(e) {
    let g = hold.current
    if (!g || g.id !== e.pointerId) return
    cancel()
    if (g.long || g.moved) block.current = Date.now() + 380
    const dx = e.clientX - g.x
    if (!g.long && dx > 50 && dx > Math.abs(e.clientY - g.y) * 1.3) back()
  }
  const a = menu?.app
  const first = start * columns
  return (
    <div
      className="library-page"
      ref={root}
      inert={!active}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="lib-header">
        <Button icon={<ChevronLeft />} aria-label="ホームに戻る" onClick={back} />
        <strong>アプリライブラリ</strong>
        <SearchField
          ref={input}
          aria-label="アプリを検索"
          placeholder="アプリを検索"
          value={query}
          onValueChange={setQuery}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && filtered.length)
              launch(filtered[0].id)
          }}
        />
        <Button icon={<RefreshCw />} loading={loading} aria-label="再読み込み" onClick={reload} />
      </div>
      <div
        className="lib-scroll"
        ref={viewport}
        onPointerDown={begin}
        onPointerMove={moving}
        onPointerUp={end}
        onPointerCancel={cancel}
        onScroll={(e) => {
          row(Math.floor(e.target.scrollTop / stride))
          show(null)
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) e.stopPropagation()
        }}
      >
        <div
          className="lib-grid"
          style={{ height: Math.ceil(filtered.length / columns) * stride, '--lib-icon': icon + 'px' }}
        >
          {filtered.slice(first, (start + Math.ceil(h / stride) + 3) * columns).map((app, i) => {
            const n = i + first
            return (
              <button
                key={app.id}
                className="lib-icon"
                data-index={n}
                title={app.name}
                style={{
                  top: Math.floor(n / columns) * stride,
                  left: ((n % columns) * 100) / columns + '%',
                  width: 100 / columns + '%',
                  height: stride,
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (hold.current) {
                    clearTimeout(hold.current.timer)
                    hold.current.long = true
                  }
                  open(app, e.currentTarget)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
                    e.preventDefault()
                    open(app, e.currentTarget)
                  }
                }}
                onClick={(e) => {
                  if (!menu && (e.detail === 0 || Date.now() > block.current)) launch(app.id)
                }}
              >
                <Art app={app} clear={clear} />
                <span>{app.name}</span>
              </button>
            )
          })}
          {!filtered.length && <p>該当するアプリがありません</p>}
        </div>
      </div>
      {menu && (
        <div
          className="menu-shield"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault()
              show(null)
            } else block.current = 0
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (Date.now() > block.current || e.detail === 0) show(null)
          }}
          onClickCapture={(e) => {
            if (e.detail && Date.now() < block.current) e.stopPropagation()
          }}
          onWheel={(e) => e.stopPropagation()}
        >
          <Glass
            role="menu"
            aria-label={a.name}
            className="lib-menu"
            style={{ borderRadius: 22, position: 'absolute', left: menu.left, top: menu.top }}
          >
            <strong>{a.name}</strong>
            <button role="menuitem" onClick={() => toggle(a.id, 'home')}>
              {home.includes(a.id) ? (
                <>
                  <Minus />
                  ホーム画面から外す
                </>
              ) : (
                <>
                  <Plus />
                  ホーム画面に追加
                </>
              )}
            </button>
            <button role="menuitem" onClick={() => toggle(a.id, 'dock')}>
              <PanelBottom />
              {dock.includes(a.id) ? 'Dock から外す' : 'Dock に追加'}
            </button>
          </Glass>
        </div>
      )}
    </div>
  )
}
