import { FolderIcon, FolderEditor } from './folders'
import { FolderView, FolderMenu } from './FolderView'
import { writeFolder, groupOn, unpin, folderOf } from './groups'
import { useControlSheet, usePages } from './useMotion'
import { insertAt, beginPreview, closestSlot, capturePositions, animateReflow } from './reorder'
import React, { useLayoutEffect, useState, useEffect, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { Glass, Button, Slider, Switch, Modal, Stepper, Spinner } from 'glisse'
import {
  Plus,
  Minus,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  Wifi,
  WifiOff,
  Monitor,
  Zap,
  SlidersHorizontal,
  Grid2X2,
  FolderPlus,
  ImagePlus,
  Palette,
  PlugZap,
} from 'lucide-react'
import { catalog, initial, pack, send, days, time, pad, widgetNames, cities, forecast } from './model'
import { Art } from './art'
import { Widget, Month, remaining } from './widgets'
import { Library } from './library'
import { Center } from './center'
import './style.css'
import './changes.css'
import './night.css'
import './interaction.css'
import './folder.css'
const zones = [
  ['ニューヨーク', 'America/New_York'],
  ['ロンドン', 'Europe/London'],
  ['パリ', 'Europe/Paris'],
  ['シドニー', 'Australia/Sydney'],
  ['東京', 'Asia/Tokyo'],
  ['ロサンゼルス', 'America/Los_Angeles'],
  ['ソウル', 'Asia/Seoul'],
  ['シンガポール', 'Asia/Singapore'],
]
const wallpapers = ['フロー', 'オーロラ', '夕映え', 'ミッドナイト']
function stored(name, fallback) {
  const [val, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(name)) ?? fallback
    } catch {
      return fallback
    }
  })
  function update(x) {
    try {
      localStorage.setItem(name, JSON.stringify(x))
      set(x)
    } catch {
      window.dispatchEvent(new Event('quota'))
    }
  }
  return [val, update]
}
function App() {
  let [cached, cache] = stored('pins', []),
    [list, setList] = useState(null),
    [layout, save] = stored('layout', null),
    [page, go] = useState(0),
    [menu, setMenu] = useState(null),
    [folderKey, chooseFolder] = useState(null),
    [merge, setMerge] = useState(null),
    [glass, setGlass] = stored('glass', 65),
    [screen, show] = useState(''),
    [focusLibrary, focusSearch] = useState(0),
    [edit, editing] = useState(false),
    [sys, status] = useState({}),
    [full, fullscreen] = useState(false),
    [date, tick] = useState(new Date()),
    [toast, notify] = useState(''),
    [loading, load] = useState(true),
    [offset, month] = useState(0)
  let [wall, setWall] = stored('wall', 0),
    [custom, setCustom] = stored('custom', ''),
    [photo, setPhoto] = stored('photo', ''),
    [note, setNote] = stored('note', ''),
    [zone, setZone] = stored('zone', zones[0]),
    [timer, setTimer] = stored('timer', { rest: 300 }),
    [city, setCity] = stored('city', ''),
    [weather, report] = stored('weather', null),
    [grid, setGrid] = stored('grid', {
      icon: localStorage.getItem('large') === 'true' ? 110 : 100,
      dock: 100,
      cols: 0,
      rows: 0,
    }),
    [labels, showLabels] = stored('labels', true),
    [reduce, motion] = stored('reduce', false),
    [wx, wxState] = useState(''),
    [dark, setDark] = stored('night', false),
    [clear, setClear] = stored('clear', false)
  const [dims, resize] = useState([innerWidth, innerHeight]),
    [drag, move] = useState(null)
  const gesture = useRef(null),
    clickBlock = useRef(0),
    wheel = useRef(0),
    strip = useRef(null),
    root = useRef(null),
    reset = useRef(0)
  const [width, height] = dims,
    autoCols = width / height < 0.9 ? 4 : width < 790 ? 5 : 6,
    autoRows = autoCols === 4 ? 6 : 4,
    cols = grid.cols || autoCols,
    rows = grid.rows || autoRows
  const source = list || cached
  const apps = useMemo(() => catalog(source), [source])
  const map = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps])
  const { home, dock, recent } = layout || { home: [], dock: [], recent: [] }
  const folders = drag?.folders || layout?.folders || {}
  const folder = folders[folderKey]
  const members = Object.values(folders).flatMap((f) => f.items)
  const previewHome = drag?.area === 'home' ? drag.order : home
  const previewDock = drag?.area === 'dock' ? drag.order : dock
  const pages = useMemo(() => pack(previewHome, cols, rows), [previewHome, cols, rows])
  const floating = useRef(null),
    reflow = useRef(null)
  function remember(g, drop) {
    if (!reduce) reflow.current = { positions: capturePositions(g.area), area: g.area, id: g.id, drop }
  }
  useLayoutEffect(() => {
    const f = reflow.current
    if (f) {
      reflow.current = null
      animateReflow(f.positions, f.area, f.id, f.drop)
    }
    if (floating.current && gesture.current?.translation)
      floating.current.style.transform = gesture.current.translation
  }, [drag, layout])
  const endRef = useRef(end)
  useLayoutEffect(() => {
    endRef.current = end
  })
  useEffect(() => {
    function cancel() {
      if (gesture.current) endRef.current({ pointerId: gesture.current.pointer }, true)
    }
    window.addEventListener('blur', cancel)
    return () => window.removeEventListener('blur', cancel)
  }, [])
  const inLibrary = page === 'library'
  const current = inLibrary ? pages.length : Math.min(page, pages.length - 1)
  const pageMotion = usePages(strip, width, current, pages.length, reduce, go, toLibrary, edit)
  const control = useControlSheet(root, screen, show, reduce, height)
  const [libraryReady, prepare] = useState(false)
  const [pullingLibrary, pulling] = useState(false)
  useEffect(() => {
    if (inLibrary || pullingLibrary) {
      prepare(true)
      return
    }
    const timeout = setTimeout(() => prepare(false), 530)
    return () => clearTimeout(timeout)
  }, [inLibrary, pullingLibrary])
  function toLibrary(focus = false) {
    editing(false)
    go('library')
    focusSearch(focus ? Date.now() : 0)
  }
  const back = () => go(pages.length - 1)
  const ctx = { clear, date, sys, photo, note, timer, zone, city, weather }
  const alert = (t) => {
    notify(t)
    clearTimeout(reset.current)
    reset.current = setTimeout(() => notify(''), 2600)
  }
  function panel(target) {
    if (target === 'apps') {
      show('')
      toLibrary(true)
      return
    }
    show(target)
    month(0)
    if (target === 'center') send('state', 'refresh')
  }
  function close() {
    if (screen === 'center') control.close()
    else panel('')
  }
  function finishFolder(name, items) {
    const id = folderKey || 'folder:' + crypto.randomUUID()
    const updated = writeFolder(layout, id, name, items)
    save(updated)
    const target = items.length > 0 ? id : folder?.items[0]
    go(
      Math.max(
        0,
        pack(updated.home, cols, rows).findIndex((p) => p.some((t) => t.id === target)),
      ),
    )
    show('')
    editing(false)
  }
  const title = {
    manage: folder ? 'フォルダを編集' : '新規フォルダ',
    widgets: 'ウィジェットを追加',
    options: 'ホーム画面をカスタマイズ',
    reset: 'ホーム画面をリセット',
    ...widgetNames,
  }[screen]
  const changePage = (d) => {
    if (current + d >= pages.length) {
      if (!edit && !inLibrary) toLibrary()
    } else go(Math.max(0, current + d))
  }
  useEffect(() => {
    const handler = ({ data: m }) => {
      if (m.type === 'apps') {
        setList(m.list)
        load(false)
      }
      if (m.type === 'powerChanged') send('state')
      if (m.type === 'state')
        status((prev) => (Object.keys(m).every((k) => m[k] === prev[k]) ? prev : m))
      if (m.type === 'full') fullscreen(m.full)
      if (m.type === 'toast') alert(m.message)
      if (m.type === 'picture') {
        if (m.id === 'wall') {
          setCustom(m.src)
          setWall(4)
        } else setPhoto(m.src)
      }
    }
    const res = () => resize([innerWidth, innerHeight]),
      quota = () => alert('保存容量が不足しています')
    const p = setInterval(() => {
      if (!document.hidden) send('state')
    }, 15000)
    const resume = () => {
      if (!document.hidden) {
        tick(new Date())
        send('state')
      }
    }
    document.addEventListener('visibilitychange', resume)
    window.chrome?.webview?.addEventListener('message', handler)
    window.addEventListener('resize', res)
    window.addEventListener('quota', quota)
    send('scan')
    send('state')
    if (!window.chrome?.webview) {
      setList([])
      load(false)
    }
    return () => {
      document.removeEventListener('visibilitychange', resume)
      clearInterval(p)
      window.removeEventListener('resize', res)
      window.removeEventListener('quota', quota)
      window.chrome?.webview?.removeEventListener('message', handler)
    }
  }, [])
  useEffect(() => {
    if (list && !layout) save(initial(apps))
  }, [list])
  useEffect(() => {
    if (list?.length && layout) {
      const pins = new Set([...home, ...dock, ...recent, ...members])
      const next = list.filter((a) => pins.has(a.id))
      if (JSON.stringify(next) !== JSON.stringify(cached)) cache(next)
    }
  }, [list, layout])
  useEffect(() => {
    const interval = timer.end || screen === 'clock' ? 1000 : 60000
    let tid
    function schedule() {
      tid = setTimeout(
        () => {
          tick(new Date())
          schedule()
        },
        interval - (Date.now() % interval) + 10,
      )
    }
    if (interval === 1000) tick(new Date())
    schedule()
    return () => clearTimeout(tid)
  }, [timer.end, screen === 'clock'])
  useEffect(() => {
    if (timer.end && date >= timer.end) {
      setTimer({ rest: 0 })
      send('bell')
      alert('タイマーが終了しました')
    }
  }, [date, timer])
  useEffect(() => {
    if (!city) return
    let live = true
    const get = async () => {
      wxState('取得中…')
      try {
        const f = await forecast(city)
        if (live) {
          report(f)
          wxState('')
        }
      } catch {
        if (live) wxState('天気を取得できません。接続を確認してください。')
      }
    }
    get()
    const id = setInterval(get, 1800000)
    return () => {
      live = false
      clearInterval(id)
    }
  }, [city])
  useEffect(() => {
    function key(e) {
      if (gesture.current?.preview || gesture.current?.axis) {
        if (e.key === 'Escape') end({ pointerId: gesture.current.pointer }, true)
        e.preventDefault()
        return
      }
      if (e.key === 'F11') {
        e.preventDefault()
        send('full')
        return
      }
      if (e.key === 'Escape') {
        if (screen) close()
        else if (edit) editing(false)
        else if (full) send('full')
        return
      }
      if (screen || e.isComposing || e.target?.matches?.('input,textarea')) return
      if (e.ctrlKey && e.key === 'e') {
        e.preventDefault()
        if (inLibrary) back()
        editing(!edit)
      }
      if (e.key === 'ArrowLeft') changePage(-1)
      if (e.key === 'ArrowRight') changePage(1)
      if ((e.ctrlKey && e.key === 'k') || e.key === '/') {
        e.preventDefault()
        panel('apps')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [screen, current, edit, full, pages.length])
  function open(id) {
    close()
    send('open', id)
  }
  function launch(id) {
    if (folders[id]) {
      chooseFolder(id)
      panel('folder')
      return
    }
    if (id[0] === '@' || id[0] === ':') {
      const name = id.slice(1)
      if (name === 'battery') open('battery')
      else if (name === 'disk') open('files')
      else panel(name)
      return
    }
    if (!list && id[0] !== '!') {
      alert('アプリを読み込み中です')
      return
    }
    if (!map.has(id)) {
      alert('アプリが見つかりません。ライブラリを更新してください')
      return
    }
    if (!dock.includes(id))
      save({ ...layout, recent: [id, ...recent.filter((r) => r !== id)].slice(0, 2) })
    if (id[0] === '!') open(id.slice(1))
    else {
      close()
      send('start', id)
    }
  }
  function launchArt(k, fallback) {
    const a = apps.find((a) => a.art === k)
    a ? launch(a.id) : open(fallback)
  }
  function toggle(id, target) {
    if (target === 'home' && folders[id]) {
      chooseFolder(id)
      panel('manage')
      return
    }
    if (target === 'home' && folderOf(layout, id)) {
      save(unpin(layout, id))
      alert('ホーム画面から外しました')
      return
    }
    const remove = layout[target].includes(id)
    if (!remove && target === 'dock' && dock.length >= 9) {
      alert('Dock には9個まで追加できます')
      return
    }
    let next = {
      ...layout,
      [target]: remove ? layout[target].filter((i) => i !== id) : [...layout[target], id],
      recent: recent.filter((x) => x !== id),
    }
    save(next)
    if (target === 'home' && !remove) {
      go(pack(next.home, cols, rows).findIndex((p) => p.some((t) => t.id === id)))
      if (id.startsWith('@')) close()
    }
    if (remove && !inLibrary) go(Math.min(current, pack(next.home, cols, rows).length - 1))
    if (inLibrary)
      alert((target === 'dock' ? 'Dock' : 'ホーム画面') + (remove ? 'から外しました' : 'に追加しました'))
  }
  function folderMenu(id, x, y) {
    chooseFolder(id)
    setMenu({ x, y })
    panel('quick')
  }
  function pullOut(e, id) {
    const base = writeFolder(
      layout,
      folderKey,
      folder.name,
      folder.items.filter((x) => x !== id),
    )
    const x = e.clientX,
      y = e.clientY
    gesture.current = {
      id,
      pointer: e.pointerId,
      x,
      y,
      base,
      area: 'home',
      drag: true,
      moved: true,
      pickup: { left: x - size / 2, top: y - size / 2, width: size, height: size },
    }
    editing(true)
    show('')
    moving({ pointerId: e.pointerId, clientX: x, clientY: y, currentTarget: root.current })
  }
  function begin(e, id, area) {
    if (e.button !== 0 || screen || !e.isPrimary || gesture.current) return
    let el = e.currentTarget
    let g = { x: e.clientX, y: e.clientY, id, area, el, pointer: e.pointerId, drag: edit && !!id }
    gesture.current = g
    ;(e.target.closest('button') || el).setPointerCapture(e.pointerId)
    if (!edit && area !== 'corner' && !inLibrary)
      g.long = setTimeout(() => {
        if (folders[id]) {
          folderMenu(id, g.x, g.y)
          g.quick = true
          g.more = setTimeout(() => {
            g.quick = false
            show('')
            editing(true)
          }, 650)
        } else editing(true)
        g.drag = !!id && area !== 'recent'
        clickBlock.current = Date.now() + 650
      }, 490)
  }
  function moving(e) {
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    const x = e.clientX - g.x,
      y = e.clientY - g.y
    if (Math.abs(x) + Math.abs(y) > 7) {
      clearTimeout(g.long)
      if (g.quick) {
        clearTimeout(g.more)
        g.quick = false
        show('')
        editing(true)
      }
      g.moved = true
    }
    if (g.moved && !g.drag && !g.axis) {
      if (g.area === 'corner' && y > 0 && y > Math.abs(x)) {
        g.axis = 'center'
        g.startY = control.grab()
        panel('center')
      } else if (Math.abs(x) > Math.abs(y)) {
        g.axis = 'page'
        pageMotion.begin(g)
        if (!edit && current === pages.length - 1) pulling(true)
      } else g.axis = 'other'
    }
    if (g.axis === 'center') {
      control.track(g.startY + y)
      return
    }
    if (g.axis === 'page') {
      pageMotion.move(g, x)
      return
    }
    if (g.drag && g.moved) {
      if (!g.preview) {
        // Capture on a stable ancestor so changing pages cannot lose the pointer.
        e.currentTarget.setPointerCapture(g.pointer)
        beginPreview(g, strip.current, (g.base || layout)[g.area], cols, rows, current, labels)
        if (g.area === 'home' && !g.id.startsWith('@') && !folders[g.id]) {
          const stage = strip.current.getBoundingClientRect()
          const style = getComputedStyle(strip.current.firstElementChild)
          const left = parseFloat(style.paddingLeft),
            top = parseFloat(style.paddingTop)
          g.targets = (g.base ? pack(g.base.home, cols, rows) : pages).map((p) =>
            p
              .filter((t) => t.id !== g.id && t.size === 1)
              .map((t) => ({
                id: t.id,
                x: left + ((t.x + 0.5) * (stage.width - 2 * left)) / cols,
                y: stage.top + top + ((t.y + 0.5) * (stage.height - top)) / rows - (labels ? 9 : 0),
              })),
          )
        }
      }
      g.translation = 'translate3d(' + (g.left + x) + 'px,' + (g.top + y) + 'px,0)'
      if (floating.current) floating.current.style.transform = g.translation
      let page = g.page
      if (
        g.area === 'home' &&
        (e.clientX < 32 || e.clientX > width - 32) &&
        Date.now() - (g.edge || 0) > 700
      ) {
        const next = page + (e.clientX < 32 ? -1 : 1)
        if (g.slots.some((s) => s.page === next)) {
          page = next
          g.edge = Date.now()
          go(page)
        }
      }
      const candidate = g.targets?.[page]?.find(
        (t) => Math.hypot(t.x - e.clientX - g.ox, t.y - e.clientY - g.oy) < Math.max(17, size * 0.39),
      )?.id
      if (candidate !== g.candidate) {
        clearTimeout(g.dwell)
        g.candidate = candidate
        if (g.merge) {
          g.merge = null
          setMerge(null)
          g.index = -1
        }
        if (candidate)
          g.dwell = setTimeout(() => {
            if (gesture.current !== g || g.candidate !== candidate) return
            g.merge = candidate
            remember(g)
            setMerge(candidate)
            move({ id: g.id, area: 'home', folders: g.base?.folders, order: g.order })
          }, 370)
      }
      if (g.merge) return
      const slot = closestSlot(g, e.clientX, e.clientY, page)
      if (!g.preview || (slot && slot.index !== g.index)) {
        remember(g)
        g.page = page
        g.index = slot?.index ?? g.index
        g.preview = insertAt(g.order, g.id, g.index)
        move({ id: g.id, area: g.area, folders: g.base?.folders, order: g.preview })
      }
    }
  }
  function end(e, cancel = false) {
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    clearTimeout(g.long)
    clearTimeout(g.more)
    if (g.quick) clickBlock.current = Date.now() + 360
    gesture.current = null
    move(null)
    clearTimeout(g.dwell)
    setMerge(null)
    if (g.axis === 'page' || g.axis === 'center') {
      clickBlock.current = Date.now() + 260
      if (g.axis === 'center') control.finish(true, cancel)
      else {
        pulling(false)
        pageMotion.end(g, cancel)
      }
      return
    }
    if (g.preview) {
      clickBlock.current = Date.now() + 340
      remember(g, floating.current?.getBoundingClientRect())
      if (cancel) go(g.origin)
      else if (g.merge) {
        const key = 'folder:' + crypto.randomUUID()
        const next = groupOn(g.base || layout, g.id, g.merge, key)
        const target = next.folders?.[key] ? key : g.merge
        save(next)
        go(
          Math.max(
            0,
            pack(next.home, cols, rows).findIndex((p) => p.some((t) => t.id === target)),
          ),
        )
        chooseFolder(target)
        editing(true)
        panel('folder')
      } else if (g.base || g.index !== g.from) save({ ...(g.base || layout), [g.area]: g.preview })
      return
    }
    if (cancel || !g.moved) return
    clickBlock.current = Date.now() + 240
    if (g.drag) return
    let x = e.clientX - g.x,
      y = e.clientY - g.y
    if (g.area === 'corner' && y > 40 && y > Math.abs(x)) {
      panel('center')
      return
    }
    if (Math.abs(x) > Math.abs(y) && Math.abs(x) > 44) changePage(x < 0 ? 1 : -1)
    else if (y > 55 && !edit) panel(g.x > width * 0.75 && g.y < 100 ? 'center' : 'apps')
  }
  function tile(id, area, style) {
    const widget = id.startsWith('@'),
      kind = id.slice(1),
      app = map.get(id) || { name: '未インストール', id },
      name = widget ? widgetNames[kind] : folders[id]?.name || app.label || app.name
    const moving = drag?.id === id && drag?.area === area
    if (moving)
      return (
        <div
          key={id}
          style={style}
          data-area={area}
          data-tile={id}
          className={
            'tile vacancy ' + (widget ? 'wide ' : '') + (area === 'home' && labels ? 'labeled' : '')
          }
          aria-label="移動先"
        />
      )
    return (
      <div
        key={id}
        className={['tile', widget ? 'wide' : '', merge === id && area === 'home' ? 'merge' : ''].join(
          ' ',
        )}
        data-tile={id}
        data-area={area}
        style={style}
      >
        <button
          onContextMenu={(e) => {
            if (!folders[id]) return
            e.preventDefault()
            e.stopPropagation()
            if (!edit && !gesture.current) folderMenu(id, e.clientX, e.clientY)
          }}
          title={name}
          className="launch"
          aria-label={name}
          onPointerDown={(e) => {
            e.stopPropagation()
            begin(e, id, area)
          }}
          onClick={(e) => {
            e.stopPropagation()
            if ((!edit || folders[id]) && Date.now() > clickBlock.current) {
              if (!reduce)
                e.currentTarget.animate(
                  [
                    { transform: 'scale(.88)' },
                    { transform: 'scale(1.19)', offset: 0.42, filter: 'brightness(1.32)' },
                    { transform: 'scale(1)' },
                  ],
                  { duration: 390, easing: 'ease-out' },
                )
              launch(id)
            }
          }}
        >
          {folders[id] ? (
            <FolderIcon folder={folders[id]} map={map} clear={clear} />
          ) : widget ? (
            <Widget ctx={ctx} kind={kind} />
          ) : (
            <Art key={list ? 'ready' : 'waiting'} app={app} date={date} clear={clear} pending={!list} />
          )}
          {area === 'home' && labels && <span className="caption">{name}</span>}
        </button>
        {edit && area !== 'floating' && area !== 'recent' && (
          <button
            className="remove"
            aria-label={name + (folders[id] ? 'を編集' : 'を外す')}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              toggle(id, area)
            }}
          >
            {folders[id] ? <SlidersHorizontal /> : <Minus />}
          </button>
        )}
      </div>
    )
  }
  const dockRecent = edit
    ? []
    : recent.filter((x) => map.has(x) && !dock.includes(x)).slice(0, Math.min(2, 9 - dock.length))
  const base = Math.min(width / (autoCols * 1.87), (height - 104) / (autoRows * 1.77 + 1.5), 104)
  const ds = Math.min(
    (base * 0.98 * grid.dock) / 100,
    (width - 68) / (dock.length + dockRecent.length + 1) / 1.28,
    height * 0.16,
  )
  const cellH = (height - (height <= 620 ? 75 : 104) - ds * 1.38 - height * 0.026) / rows
  const cellW = (width * 0.89) / cols
  const size = Math.max(14, Math.min((base * grid.icon) / 100, cellW * 0.83, cellH - (labels ? 24 : 6)))
  const wd = Math.min(cellW * 1.78, cellH * 1.72, cellH * 2 - (labels ? 25 : 6), 295)
  const background = wall === 4 && custom ? custom : '/flow.jpg'
  return (
    <main
      ref={root}
      tabIndex={-1}
      autoFocus
      className={
        (reduce ? 'quiet ' : '') +
        (dark ? 'night ' : '') +
        (screen === 'center' ? 'cc-active ' : '') +
        (clear ? 'clear-mode' : '')
      }
      style={{
        '--glass-t': glass / 100,
        '--size': size + 'px',
        '--ds': ds + 'px',
        '--wd': wd + 'px',
        '--cols': cols,
        '--rows': rows,
      }}
      onContextMenu={(e) => {
        if (!screen && !inLibrary) {
          e.preventDefault()
          editing(true)
        }
      }}
      onPointerMove={moving}
      onPointerUp={end}
      onPointerCancel={(e) => end(e, true)}
      onWheel={(e) => {
        if (screen || gesture.current || Date.now() - wheel.current < 470) return
        let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        if (Math.abs(delta) > 12) {
          changePage(Math.sign(delta))
          wheel.current = Date.now()
        }
      }}
    >
      <img
        src={background}
        key={background}
        className={'wall wall' + wall}
        data-glisse-backdrop=""
        draggable={false}
      />
      <div className="shade" />
      {!layout && (
        <div className="loading">
          <Spinner />
          アプリを読み込み中…
        </div>
      )}
      <div
        onPointerDownCapture={(e) => {
          if (
            !(edit && e.target.closest('.tile')) &&
            e.clientX >= width * 0.72 &&
            e.clientY < Math.max(66, height * 0.105) &&
            !e.target.closest('nav,input')
          ) {
            begin(e, null, 'corner')
            e.stopPropagation()
          }
        }}
        onClickCapture={(e) => {
          if (e.detail && Date.now() < clickBlock.current) {
            e.stopPropagation()
            e.preventDefault()
          }
        }}
        style={{ visibility: layout ? 'visible' : 'hidden' }}
        inert={['folder', 'rename', 'quick'].includes(screen) && !gesture.current?.quick}
        className={
          'home ' +
          (screen === 'folder' || screen === 'rename'
            ? 'folder-back '
            : screen === 'quick'
              ? 'menu-back '
              : screen && screen !== 'center'
                ? 'behind '
                : '') +
          (edit ? 'editing ' : '')
        }
      >
        <header onPointerDown={(e) => begin(e)}>
          <button title="時計" onClick={() => panel('clock')}>
            {time(date)}　{date.getMonth() + 1}月{date.getDate()}日({days[date.getDay()]})
          </button>
          <button
            className="system"
            aria-label="コントロールセンター"
            onClick={() => {
              if (!screen) panel('center')
            }}
          >
            {sys.wifi ? <Wifi /> : sys.online ? <Monitor /> : <WifiOff />}
            {sys.battery != null ? (
              <>
                {sys.battery}%
                <i
                  className={sys.charging ? 'charging' : ''}
                  title={sys.charging ? '充電中' : sys.plugged ? '電源に接続' : 'バッテリー駆動'}
                >
                  <b style={{ width: sys.battery + '%' }} />
                  {sys.charging && <Zap fill="currentColor" />}
                </i>
              </>
            ) : (
              <PlugZap />
            )}
            <SlidersHorizontal />
          </button>
        </header>
        {edit && (
          <nav>
            <Button icon={<Plus />} onClick={() => panel('apps')}>
              アプリ
            </Button>
            <Button icon={<Grid2X2 />} onClick={() => panel('widgets')}>
              ウィジェット
            </Button>
            <Button
              aria-label="新規フォルダ"
              title="新規フォルダ"
              icon={<FolderPlus />}
              onClick={() => {
                chooseFolder(null)
                panel('manage')
              }}
            />
            <Button aria-label="カスタマイズ" icon={<Palette />} onClick={() => panel('options')} />
            <Button variant="filled" onClick={() => editing(false)}>
              完了
            </Button>
          </nav>
        )}
        <section
          className="stage"
          onPointerDown={(e) => begin(e)}
          onClick={() => {
            if (Date.now() > clickBlock.current) editing(false)
          }}
        >
          <div className="strip" ref={strip}>
            {pages.map((p, i) => (
              <div key={i} className="page" inert={i !== current && !drag ? true : undefined}>
                {(Math.abs(current - i) <= 1 || (drag?.id && p.some((t) => t.id === drag.id))) &&
                  p.map(({ x, y, size, id }) =>
                    tile(id, 'home', {
                      gridColumn: x + 1 + ' / span ' + size,
                      gridRow: y + 1 + ' / span ' + size,
                    }),
                  )}
              </div>
            ))}
            {(inLibrary || libraryReady || pullingLibrary) && (
              <Library
                apps={apps}
                home={[...home, ...members]}
                onSwipeStart={(e) => begin(e, null, 'library')}
                dock={dock}
                toggle={toggle}
                launch={launch}
                back={back}
                active={inLibrary && !screen}
                focus={focusLibrary}
                scale={grid.icon}
                clear={clear}
                loading={loading}
                reload={() => {
                  load(true)
                  send('scan')
                }}
              />
            )}
          </div>
        </section>
        <div className="pager">
          {!edit && (
            <Button
              aria-label="ホーム画面を編集"
              size="sm"
              icon={<Plus />}
              onClick={() => {
                if (inLibrary) back()
                editing(true)
              }}
            />
          )}
          <Glass className="dots" style={{ borderRadius: 50 }}>
            {pages.map((p, i) => (
              <button
                key={i}
                aria-label={i + 1 + 'ページ'}
                aria-current={current === i}
                onClick={() => go(i)}
              >
                <i />
              </button>
            ))}
            <button aria-label="ライブラリのページ" aria-current={inLibrary} onClick={() => toLibrary()}>
              <Grid2X2 size={12} />
            </button>
          </Glass>
          <Button aria-label="検索" icon={<Search />} size="sm" onClick={() => panel('apps')} />
        </div>
        <footer>
          <Glass className="dock" style={{ borderRadius: ds * 0.48 }}>
            {previewDock.map((id) => tile(id, 'dock'))}
            {dock.length > 0 && <i className="separator" />}
            {dockRecent.map((id) => tile(id, 'recent'))}
            <button className="library" aria-label="アプリライブラリ" onClick={() => toLibrary()}>
              <Art app={{ art: 'library' }} date={date} />
            </button>
          </Glass>
        </footer>
      </div>
      {merge && (
        <div className="merge-hint">
          {folders[merge] ? '「' + folders[merge].name + '」に追加' : '離してフォルダを作成'}
        </div>
      )}
      {drag && (
        <div
          className={'floating ' + (drag.area === 'dock' ? 'from-dock' : '')}
          ref={floating}
          aria-hidden="true"
          inert
        >
          {tile(drag.id, 'floating')}
        </div>
      )}
      {screen === 'center' && (
        <Center {...{ sys, full, close, panel, open, launchArt, dark, setDark, control }} />
      )}
      {screen === 'quick' && menu && (
        <FolderMenu
          menu={menu}
          close={close}
          rename={() => panel('rename')}
          manage={() => panel('manage')}
          edit={() => {
            close()
            editing(true)
          }}
        />
      )}
      {(screen === 'folder' || screen === 'rename') && folder && (
        <FolderView
          {...{ folder, folderKey, map, clear, labels, launch, edit, editing, reduce, pullOut, close }}
          rename={screen === 'rename'}
          update={(name, items) => save(writeFolder(layout, folderKey, name, items))}
          manage={() => panel('manage')}
        />
      )}
      {title && (
        <Modal
          open
          title={title}
          size="lg"
          className={'modal ' + screen}
          onOpenChange={(o) => {
            if (!o) close()
          }}
        >
          {screen === 'manage' && (
            <FolderEditor {...{ folderKey, layout, apps, map }} finish={finishFolder} />
          )}
          {screen === 'widgets' && (
            <div className="gallery">
              {Object.entries(widgetNames).map(([kind, name]) => (
                <button key={kind} disabled={!layout} onClick={() => toggle('@' + kind, 'home')}>
                  <Widget kind={kind} ctx={ctx} />
                  <span>
                    {name}
                    {home.includes('@' + kind) ? <Check /> : <Plus />}
                  </span>
                </button>
              ))}
            </div>
          )}
          {screen === 'options' && (
            <div className="options">
              <div className="theme-option">
                ダークモード
                <Switch aria-label="ダークモード" checked={dark} onCheckedChange={setDark} />
              </div>
              <div className="scale-option">
                <span>ガラスの透明度</span>
                <Slider
                  aria-label="ガラスの透明度"
                  min={0}
                  max={100}
                  step={1}
                  value={glass}
                  onValueChange={setGlass}
                />
                <output>{glass}%</output>
              </div>
              <div className="theme-option">
                クリアアイコンとウィジェット
                <Switch aria-label="クリアアイコン" checked={clear} onCheckedChange={setClear} />
              </div>
              <strong>アイコンと配置</strong>
              {[
                ['icon', 'アイコンの大きさ'],
                ['dock', 'Dock の大きさ'],
              ].map(([key, label]) => (
                <div className="scale-option" key={key}>
                  <span>{label}</span>
                  <Slider
                    aria-label={label}
                    min={60}
                    max={140}
                    step={5}
                    value={grid[key]}
                    onValueChange={(v) => setGrid({ ...grid, [key]: v })}
                  />
                  <output>{grid[key]}%</output>
                </div>
              ))}
              {[
                ['cols', '列数', 4, 10, cols],
                ['rows', '行数', 3, 7, rows],
              ].map(([key, label, min, max, value]) => (
                <div className="grid-option" key={key}>
                  <span>{label}</span>
                  <output>{grid[key] ? value : '自動（' + value + '）'}</output>
                  <Stepper
                    aria-label={label}
                    min={min}
                    max={max}
                    value={value}
                    onValueChange={(v) => setGrid({ ...grid, [key]: v })}
                  />
                </div>
              ))}
              <small>画面に収まる範囲で大きさを調整します。</small>
              <div>
                <Button onClick={() => setGrid({ cols: 0, rows: 0, icon: 100, dock: 100 })}>
                  大きさと配置を自動に戻す
                </Button>
              </div>
              <strong>壁紙</strong>
              <div className="swatches">
                {wallpapers.map((w, i) => (
                  <button key={w} aria-pressed={i === wall} onClick={() => setWall(i)}>
                    <img className={'wall' + i} src="/flow.jpg" />
                    {w}
                  </button>
                ))}
              </div>
              <Button icon={<ImagePlus />} onClick={() => send('picture', 'wall')}>
                画像を選択
              </Button>
              {custom && (
                <Button
                  onClick={() => {
                    setCustom('')
                    if (wall === 4) setWall(0)
                  }}
                  destructive
                >
                  画像を削除
                </Button>
              )}
              {[
                [labels, showLabels, '名前を表示'],
                [reduce, motion, '動きを減らす'],
              ].map(([v, fn, l]) => (
                <div key={l}>
                  {l}
                  <Switch aria-label={l} checked={v} onCheckedChange={fn} />
                </div>
              ))}
              <Button destructive onClick={() => panel('reset')}>
                配置をリセット
              </Button>
            </div>
          )}
          {screen === 'reset' && (
            <>
              <p>ホームと Dock を初期配置に戻します。メモや壁紙は残ります。</p>
              <Button onClick={close}>キャンセル</Button>{' '}
              <Button
                destructive
                onClick={() => {
                  save(initial(apps))
                  go(0)
                  close()
                }}
              >
                リセット
              </Button>
            </>
          )}
          {screen === 'calendar' && (
            <>
              <div className="tools">
                <Button aria-label="前月" icon={<ChevronLeft />} onClick={() => month(offset - 1)} />
                <b>{new Date(date.getFullYear(), date.getMonth() + offset, 1).getFullYear()}年</b>
                <Button onClick={() => month(0)}>今月</Button>
                <Button aria-label="翌月" icon={<ChevronRight />} onClick={() => month(offset + 1)} />
              </div>
              <div className="calendar-big">
                <Month date={date} offset={offset} />
              </div>
            </>
          )}
          {screen === 'clock' && (
            <div className="big">
              <Widget kind="clock" ctx={ctx} />
              <strong>
                {time(date)}:{pad(date.getSeconds())}
              </strong>
              <Button onClick={() => panel('timer')}>タイマー</Button>
            </div>
          )}
          {screen === 'notes' && (
            <textarea
              aria-label="メモ"
              autoFocus
              placeholder="メモを入力…"
              maxLength={12000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
          {screen === 'photo' && (
            <div className="big">
              <Widget kind="photo" ctx={ctx} />
              <Button onClick={() => send('picture', 'photo')}>写真を選択</Button>
              {photo && (
                <Button destructive onClick={() => setPhoto('')}>
                  写真を外す
                </Button>
              )}
            </div>
          )}
          {screen === 'world' && (
            <div className="choices">
              {zones.map((z) => (
                <Button
                  variant={z[0] === zone[0] ? 'filled' : 'glass'}
                  key={z[0]}
                  onClick={() => {
                    setZone(z)
                    close()
                  }}
                >
                  {z[0]}
                </Button>
              ))}
            </div>
          )}
          {screen === 'weather' && (
            <div className="big">
              {city && <Widget kind="weather" ctx={ctx} />}
              <small>都市を選ぶと Open-Meteo から天気を取得します。</small>
              <div className="choices">
                {Object.keys(cities).map((c) => (
                  <Button key={c} variant={city === c ? 'filled' : 'glass'} onClick={() => setCity(c)}>
                    {c}
                  </Button>
                ))}
              </div>
              {wx && <small>{wx}</small>}
              {weather && city === weather.city && (
                <small>更新 {new Date(weather.updated).toLocaleString('ja-JP')}</small>
              )}
              <div className="choices">
                <Button onClick={() => open('weatherCredit')}>Open-Meteo ↗</Button>
                {city && (
                  <Button
                    onClick={() => {
                      setCity('')
                      report(null)
                      wxState('')
                    }}
                  >
                    取得を停止
                  </Button>
                )}
              </div>
            </div>
          )}
          {screen === 'timer' && (
            <div className="big">
              <strong>{remaining(timer, date)}</strong>
              {!timer.end && (
                <div className="choices">
                  {[1, 3, 5, 10, 15, 25, 30, 60].map((m) => (
                    <Button key={m} onClick={() => setTimer({ rest: m * 60 })}>
                      {m}分
                    </Button>
                  ))}
                </div>
              )}
              <div className="tools">
                <Button onClick={() => setTimer({ rest: 300 })}>リセット</Button>
                <Button
                  variant="filled"
                  disabled={!timer.end && !timer.rest}
                  onClick={() =>
                    setTimer(
                      timer.end
                        ? { rest: Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) }
                        : { end: Date.now() + timer.rest * 1000 },
                    )
                  }
                >
                  {timer.end ? '一時停止' : '開始'}
                </Button>
              </div>
            </div>
          )}
          {toast && <div className="message">{toast}</div>}
        </Modal>
      )}
      {toast && !title && (
        <Glass className="toast" style={{ borderRadius: 30 }}>
          {toast}
        </Glass>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
