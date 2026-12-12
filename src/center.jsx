import { useEffect, useState, useRef } from 'react'
import { Glass, Button } from 'glisse'
import {
  Wifi,
  WifiOff,
  Plane,
  Bluetooth,
  SkipBack,
  SkipForward,
  Play,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Minus,
  Power,
  Radio,
  Camera,
  Timer,
  Calculator,
  Monitor,
  Headphones,
  Contrast,
  AudioLines,
  Check,
  ChevronLeft,
  RefreshCw,
  Palette,
  Scissors,
} from 'lucide-react'
import { send } from './model'
function Vertical({ icon: Icon, value, name, op, open }) {
  const [temp, set] = useState(null)
  const current = temp ?? value
  useEffect(() => {
    if (temp === null) return
    const t = setTimeout(() => {
      send(op, '', temp)
      setTimeout(() => set((x) => (x === temp ? null : x)), 500)
    }, 65)
    return () => clearTimeout(t)
  }, [temp])
  return (
    <Glass className="vertical" style={{ borderRadius: 100 }}>
      {value == null ? (
        <button onClick={open} title={name + 'の設定'}>
          <Icon />
          {name}
        </button>
      ) : (
        <>
          <div className="level" style={{ height: current + '%' }} />
          <input
            aria-label={name}
            type="range"
            value={current}
            min="0"
            max="100"
            onChange={(e) => set(+e.target.value)}
          />
          <Icon style={{ color: current > 26 ? '#323440' : '#fff' }} />
          <small>{current}</small>
        </>
      )}
    </Glass>
  )
}
function Round({ icon: C, onClick, label, active }) {
  return (
    <Glass
      interactive
      className={'round ' + (active ? 'active' : '')}
      tint={active ? '#067aff' : undefined}
      style={{ borderRadius: '50%' }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      title={label}
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick()
      }}
    >
      <C />
    </Glass>
  )
}
export function Center({ sys, full, close, panel, open, launchArt, dark, setDark }) {
  const link = (id) => () => open(id)
  const [devices, pick] = useState(false),
    [data, update] = useState({ outputs: [] }),
    [waiting, busy] = useState(false)
  const swipe = useRef(null),
    block = useRef(false)
  useEffect(() => {
    const listen = ({ data: m }) => {
      if (m.type === 'outputs') {
        update(m)
        busy(false)
      }
    }
    window.chrome?.webview?.addEventListener('message', listen)
    return () => window.chrome?.webview?.removeEventListener('message', listen)
  }, [])
  function refresh() {
    busy(true)
    pick(true)
    send('outputs')
  }
  function down(e) {
    if (!e.isPrimary || e.button !== 0) return
    block.current = false
    if (e.target.closest('input,.device-list')) return
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  function move(e) {
    const g = swipe.current
    if (!g || g.id !== e.pointerId) return
    const dy = g.y - e.clientY
    if (dy > 10 && dy > Math.abs(g.x - e.clientX)) {
      block.current = true
      if (!e.currentTarget.hasPointerCapture(g.id)) e.currentTarget.setPointerCapture(g.id)
    }
    if (block.current) e.currentTarget.style.setProperty('--rise', Math.min(0, -dy * 0.58) + 'px')
  }
  function up(e) {
    const g = swipe.current
    if (!g || g.id !== e.pointerId) return
    swipe.current = null
    const dy = g.y - e.clientY
    if (e.type !== 'pointercancel' && dy > 43 && dy > Math.abs(g.x - e.clientX)) {
      block.current = true
      const node = e.currentTarget
      node.classList.add('dismissing')
      setTimeout(close, 150)
    } else e.currentTarget.style.removeProperty('--rise')
  }
  return (
    <div
      className="veil"
      onClick={close}
      onPointerDownCapture={down}
      onPointerMoveCapture={move}
      onPointerUpCapture={up}
      onPointerCancelCapture={up}
      onClickCapture={(e) => {
        if (block.current) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      {devices ? (
        <Glass
          role="dialog"
          aria-label="再生デバイス"
          className="output-card"
          style={{ borderRadius: 32 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="tools">
            <Button icon={<ChevronLeft />} aria-label="戻る" onClick={() => pick(false)} />
            <strong>再生デバイス</strong>
            <Button icon={<RefreshCw />} aria-label="更新" loading={waiting} onClick={refresh} />
          </div>
          <div className="device-list">
            {data.outputs.map((d) => (
              <button
                key={d.id}
                aria-pressed={data.current === d.id}
                disabled={waiting}
                onClick={() => {
                  busy(true)
                  send('output', d.id)
                }}
              >
                <Headphones />
                <span>{d.name}</span>
                {data.current === d.id && <Check />}
              </button>
            ))}
            {!waiting && !data.outputs.length && <p>利用できる再生デバイスがありません。</p>}
          </div>
          {data.error && <p>{data.error}</p>}
          <Button onClick={link('audio')}>サウンド設定</Button>
        </Glass>
      ) : (
        <section
          className="center"
          role="dialog"
          aria-label="コントロールセンター"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="cc-head">
            <button title="カスタマイズ" onClick={() => panel('options')}>
              <Palette />
            </button>
            <button
              className="night-toggle"
              title={dark ? 'ダークモードをオフ' : 'ダークモードをオン'}
              aria-label="ダークモード"
              aria-pressed={dark}
              onClick={() => setDark(!dark)}
            >
              <Contrast />
            </button>
            <button title="ランチャーを終了" onClick={() => send('exit')}>
              <Power />
            </button>
          </div>
          <Glass className="radios square" style={{ borderRadius: '23%' }}>
            <Round icon={Plane} label="機内モード設定" onClick={link('airplane')} />
            <Round icon={Radio} label="ネットワーク設定" active={sys.online} onClick={link('network')} />
            <Round
              icon={sys.wifi ? Wifi : WifiOff}
              label="Wi-Fi 設定"
              active={sys.wifi}
              onClick={link('wifi')}
            />
            <Round icon={Bluetooth} label="Bluetooth 設定" onClick={link('bluetooth')} />
          </Glass>
          <Glass className="media square" style={{ borderRadius: '23%' }}>
            <div>
              <button aria-label="メディア プレーヤー" onClick={() => launchArt('music', 'audio')}>
                <Headphones />
              </button>
              <button
                className="output-btn"
                title="再生デバイス"
                aria-label="再生デバイス"
                onClick={refresh}
              >
                <AudioLines />
              </button>
            </div>
            <button className="output-link" onClick={refresh}>
              再生デバイス
            </button>
            <div>
              {[
                [SkipBack, 'prev', '前へ'],
                [Play, 'play', '再生・一時停止'],
                [SkipForward, 'next', '次へ'],
              ].map(([C, id, t]) => (
                <button key={id} title={t} onClick={() => send('media', id)}>
                  <C fill="currentColor" />
                </button>
              ))}
            </div>
          </Glass>
          <Glass
            interactive
            role="button"
            tabIndex={0}
            className="focus"
            style={{ borderRadius: 90 }}
            onClick={link('focus')}
            onKeyDown={(e) => e.key === 'Enter' && open('focus')}
          >
            <Moon fill="white" />
            集中モード
          </Glass>
          <Vertical name="明るさ" icon={Sun} value={sys.brightness} op="light" open={link('display')} />
          <Vertical
            name="音量"
            icon={sys.muted ? VolumeX : Volume2}
            value={sys.vol}
            op="volume"
            open={link('audio')}
          />
          <Round
            icon={sys.muted ? VolumeX : Volume2}
            label="消音切替"
            active={sys.muted}
            onClick={() => (sys.vol == null ? open('audio') : send('mute'))}
          />
          <Round
            icon={full ? Minimize : Maximize}
            label="全画面切替"
            onClick={() => {
              send('full')
              close()
            }}
          />
          <Round icon={Scissors} label="画面キャプチャ" onClick={link('snip')} />
          <Round icon={Timer} label="タイマー" onClick={() => panel('timer')} />
          <Round icon={Calculator} label="電卓" onClick={() => launchArt('calc', 'settings')} />
          <Round icon={Camera} label="カメラ" onClick={() => launchArt('camera', 'settings')} />
          <Glass
            interactive
            className="focus"
            style={{ borderRadius: 90 }}
            role="button"
            tabIndex={0}
            onClick={link('settings')}
            onKeyDown={(e) => e.key === 'Enter' && open('settings')}
          >
            <Settings />
            設定
          </Glass>
          <Round icon={Monitor} label="ディスプレイ" onClick={link('display')} />
          <Round
            icon={Minus}
            label="最小化"
            onClick={() => {
              close()
              send('minimize')
            }}
          />
        </section>
      )}
    </div>
  )
}
