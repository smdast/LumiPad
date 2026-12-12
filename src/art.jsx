import { memo, useEffect, useState } from 'react'
import { Glass } from 'glisse'
import {
  Settings,
  Folder,
  Store,
  Timer,
  Images,
  Mail,
  Music2,
  Camera,
  Globe,
  Video,
  Mic,
  CloudSun,
  Calculator,
  NotebookPen,
  Download,
  PanelTop,
  Paintbrush,
  Scissors,
  Terminal,
  FileText,
  ChartNoAxesCombined,
  Clock,
  HardDrive,
  Sun,
  AppWindow,
  MonitorCog,
  Headphones,
  MapPin,
} from 'lucide-react'
const colors = {
  files: ['#fff', '#e6f1ff', Folder],
  photos: ['white', '#fafafa', Images],
  mail: ['#0053fc', '#53d7ff', Mail],
  clock: ['#303139', '#06060a', Clock],
  music: ['#ff5c7a', '#f90933', Music2],
  camera: ['#e4e5e9', '#969ba8', Camera],
  store: ['#5bdcff', '#0064fd', Store],
  weather: ['#1469ea', '#57c9ff', CloudSun],
  video: ['#54f77b', '#02b82d', Video],
  paint: ['#ffb650', '#ff4622', Paintbrush],
  calc: ['#393943', '#101014', Calculator],
  notes: ['#fff', '#e7e7ec', NotebookPen],
  settings: ['#d8dbe2', '#818794', Settings],
  timer: ['#ffb744', '#ff6500', Timer],
  record: ['#2d2d34', '#020206', Mic],
  snip: ['#fe5a90', '#cf1150', Scissors],
  terminal: ['#4e5368', '#151523', Terminal],
  task: ['#21e9ab', '#04a19e', ChartNoAxesCombined],
  downloads: ['#47dcff', '#255af7', Download],
  documents: ['#30b3ff', '#0276fc', FileText],
  pictures: ['#ffca34', '#ff7210', Images],
  web: ['#36daff', '#005ce8', Globe],
  audio: ['#ad71fd', '#5c22c2', Headphones],
  display: ['#6583ff', '#5340d9', MonitorCog],
  battery: ['#79ed6e', '#06b944', HardDrive],
  custom: ['#fff', '#e9e9f1', AppWindow],
  library: ['#f4f6ff69', '#dde7ff38', PanelTop],
}
export function Dial() {
  const [date, setDate] = useState(() => new Date())
  useEffect(() => {
    let timeout
    const update = () => {
      if (!document.hidden) setDate(new Date())
      clearTimeout(timeout)
      timeout = setTimeout(update, 1010 - (Date.now() % 1000))
    }
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  let h = date.getHours(),
    m = date.getMinutes(),
    s = date.getSeconds()
  return (
    <svg viewBox="0 0 100 100" className="dial">
      <circle cx="50" cy="50" r="49.5" fill="#fff" />
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          d={'M50 2.6v' + (i % 5 ? 2 : 4)}
          stroke={i % 5 ? '#98989b' : '#19191d'}
          strokeWidth={i % 5 ? 0.45 : 0.95}
          transform={'rotate(' + i * 6 + ' 50 50)'}
        />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <text
          key={i}
          x={50 + 35 * Math.sin((i * Math.PI) / 6)}
          y={54.5 - 35 * Math.cos((i * Math.PI) / 6)}
          textAnchor="middle"
          fontFamily="Arial"
          fontSize={13.8}
          fill="#0a0a0b"
        >
          {i || 12}
        </text>
      ))}
      {[
        [30 * h + m / 2, 25, 3.3],
        [m * 6 + s / 10, 37, 2.35],
        [s * 6, 46, 0.95],
      ].map(([a, l, w], i) => (
        <path
          key={i}
          d={'M50 ' + (i == 2 ? 60 : 53) + 'V' + (50 - l)}
          strokeLinecap="round"
          stroke={i === 2 ? '#fa8200' : '#111'}
          strokeWidth={w}
          transform={'rotate(' + a + ' 50 50)'}
        />
      ))}
      <circle cx="50" cy="50" r="2.5" fill="#fa8200" />
      <circle cx="50" cy="50" r="1.15" fill="black" />
    </svg>
  )
}
export function SunCloud() {
  return (
    <svg viewBox="0 0 100 100">
      <circle cx="36" cy="39" r="21" fill="#ffce09" />
      <path d="M31 77a15 15 0 1 1 1-30 22 22 0 0 1 43 2 14 14 0 1 1 1 28Z" fill="white" opacity=".95" />
    </svg>
  )
}
function Drawing({ k, date, app }) {
  const [broken, fail] = useState(false)
  let C = (colors[k] || colors.custom)[2]
  switch (k) {
    case 'clock':
      return <Dial date={date} />
    case 'weather':
      return <SunCloud />
    case 'photos':
      return (
        <svg viewBox="0 0 100 100">
          {['#ffa300', '#ffdd00', '#90d508', '#11cdb3', '#048eff', '#7950ed', '#fa3783', '#ff5430'].map(
            (c, i) => (
              <rect
                key={c}
                x="38"
                y="5"
                width="24"
                height="43"
                rx="12"
                fill={c}
                opacity=".84"
                style={{ mixBlendMode: 'multiply' }}
                transform={'rotate(' + i * 45 + ' 50 50)'}
              />
            ),
          )}
        </svg>
      )
    case 'camera':
      return (
        <svg viewBox="0 0 100 100">
          <path
            fill="#171819"
            d="M14 39Q14 31 22 31H30L36 22H64L70 31H78Q86 31 86 39V70Q86 78 78 78H22Q14 78 14 70Z"
          />
          <circle cx="50" cy="53" r="19" stroke="#c7c9ce" strokeWidth="3" />
          <circle cx="74" cy="40" r="3" fill="#ffcf3e" />
          <circle cx="55" cy="48" r="6" fill="#424959" />
        </svg>
      )
    case 'files':
      return (
        <svg viewBox="0 0 100 100">
          <path
            fill="#0367df"
            d="M10 30Q10 23 17 23H39L48 31H83Q90 31 90 38V71Q90 78 83 78H17Q10 78 10 71Z"
          />
          <path d="M14 39H86V56H14Z" fill="white" />
          <rect x="10" y="42" width="80" height="38" rx="6" fill="#39b9ff" />
          <path fill="#138bff" d="M10 52Q42 66 90 48V73Q90 80 83 80H17Q10 80 10 73Z" />
        </svg>
      )
    case 'notes':
      return (
        <svg viewBox="0 0 100 100">
          <path fill="#ffcb24" d="M0 0H100V30H0Z" />
          <path d="M0 36H100" stroke="#a3a3ab" strokeDasharray="2 2" />
          <path d="M0 52H100M0 68H100M0 84H100" stroke="#b9bac0" />
        </svg>
      )
    case 'settings':
      return (
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="#484a52" stroke="#eef0f5" strokeWidth="2" />
          {[39, 31, 23].map((r) => (
            <circle
              key={r}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="#bec1cc"
              strokeWidth="5.8"
              strokeDasharray="2 2.4"
            />
          ))}
          <path d="M50 13V50L18 69M50 50L82 69" stroke="#e5e6ee" strokeWidth="5" />
          <circle cx="50" cy="50" r="13" fill="#666972" stroke="#e0e1eb" strokeWidth="5" />
        </svg>
      )
    case 'calc':
      return (
        <svg viewBox="0 0 100 100">
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={26 + 24 * (i % 3)}
              cy={19 + 21 * Math.floor(i / 3)}
              r="9.2"
              fill={i % 3 == 2 ? '#ff9f0a' : i < 2 ? '#d5d5d9' : '#77777b'}
            />
          ))}
          <path
            stroke="white"
            strokeWidth="2"
            d="M68 82h12M68 61H80M74 55v12M68 40h12M69 14l10 10M79 14L69 24"
          />
        </svg>
      )
    case 'record':
      return (
        <svg viewBox="0 0 100 100">
          {[7, 18, 29, 13, 39, 68, 45, 20, 32, 58, 79, 32, 16, 22, 11, 5].map((l, i) => (
            <path
              key={i}
              stroke={i < 8 ? '#ff3c39' : 'white'}
              strokeWidth="3.4"
              strokeLinecap="round"
              d={'M' + (6 + i * 5.9) + ' ' + (50 - l / 2) + 'v' + l}
            />
          ))}
        </svg>
      )
    case 'mail':
      return (
        <svg viewBox="0 0 100 100">
          <rect x="12" y="23" width="76" height="54" rx="8" fill="white" />
          <path
            d="M12 27L46 53Q50 56 54 53L88 27M13 74L39 48M87 74L61 48"
            fill="none"
            stroke="#288eff"
            strokeWidth="2.5"
          />
        </svg>
      )
    case 'music':
      return (
        <svg viewBox="0 0 100 100">
          <path
            fill="white"
            d="M34 29Q34 25 39 24L75 16Q80 15 80 20V66Q80 77 66 78C52 79 52 62 65 60L73 58V35L41 42V74Q41 85 28 86C12 88 12 70 24 68L34 66Z"
          />
        </svg>
      )
    case 'library':
      return (
        <span className="minigrid">
          {[
            '#2bceff',
            '#ff5264',
            '#ffbe30',
            '#67ee77',
            '#8e72ff',
            '#48c6ff',
            '#ff7171',
            '#40debb',
            '#eee',
          ].map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </span>
      )
    case 'custom':
      return !broken ? (
        <img
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          onLoad={(e) => e.currentTarget.classList.add('loaded')}
          src={'/icon/' + encodeURIComponent(app.id)}
          onError={() => fail(true)}
        />
      ) : (
        <b>{app.name[0]}</b>
      )
    default:
      return <C className="lineart" strokeWidth={1.95} />
  }
}
export const Art = memo(
  function Art({ app, date, clear = false, pending = false }) {
    let k = app.art || 'custom',
      [a, b] = colors[k] || colors.custom
    let inner =
      pending && k === 'custom' ? <b>{app.name[0]}</b> : <Drawing k={k} app={app} date={date} />
    if (clear)
      return (
        <Glass className={'art ice ' + k} style={{ borderRadius: '23.5%' }}>
          {inner}
        </Glass>
      )
    return (
      <span
        data-first={app.name?.[0]}
        className={'art ' + k}
        style={{ '--hue': a, background: 'linear-gradient(165deg,' + a + ',' + b + ')' }}
      >
        {inner}
      </span>
    )
  },
  (a, b) =>
    a.app.id === b.app.id &&
    a.app.art === b.app.art &&
    a.app.name === b.app.name &&
    a.clear === b.clear &&
    a.pending === b.pending,
)
