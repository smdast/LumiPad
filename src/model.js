const links = {
  files: 'ファイル',
  settings: '設定',
  downloads: 'ダウンロード',
  documents: '書類',
  pictures: 'ピクチャ',
  task: 'タスク マネージャー',
  audio: 'サウンド',
  display: 'ディスプレイ',
  web: 'Web 検索',
  snip: '画面キャプチャ',
}
export const widgetNames = {
  clock: '時計',
  calendar: 'カレンダー',
  weather: '天気',
  notes: 'メモ',
  battery: 'バッテリー',
  photo: '写真',
  timer: 'タイマー',
  disk: 'ストレージ',
  world: '世界時計',
}
const looks = [
  [/windowscalculator/i, 'calc', '電卓'],
  [/windowscamera/i, 'camera', 'カメラ'],
  [/windowsstore/i, 'store', 'Store'],
  [/zunemusic/i, 'music', 'ミュージック'],
  [/windowsalarms/i, 'clock', 'クロック'],
  [/microsoft\.(windows\.|onedrive\.)?photos/i, 'photos', 'フォト'],
  [/windowsSoundRecorder/i, 'record', 'ボイスメモ'],
  [/microsoft\.paint/i, 'paint', 'ペイント'],
  [/outlookforwindows/i, 'mail', 'メール'],
  [/windowsTerminal/i, 'terminal', 'ターミナル'],
  [/zunevideo/i, 'video', 'ムービー'],
  [/screensketch/i, 'snip', 'Snipping Tool'],
]
export function catalog(list) {
  const builtin = Object.entries(links).map(([id, name]) => ({ id: '!' + id, name, art: id }))
  for (const id of ['notes', 'timer', 'weather'])
    builtin.push({ id: ':' + id, name: widgetNames[id], art: id })
  const apps = list.map((a) => {
    const rule = looks.find((r) => r[0].test(a.id))
    return { ...a, art: rule?.[1], label: rule?.[2] }
  })
  return [...apps, ...builtin]
}
export function initial(apps) {
  const used = new Set()
  function select(keys) {
    return keys
      .map((k) => {
        const a = apps.find(
          (a) => !used.has(a.id) && (typeof k == 'string' ? a.art === k : k.test(a.id + ' ' + a.name)),
        )
        if (a) used.add(a.id)
        return a?.id
      })
      .filter(Boolean)
  }
  const dock = select([
    'files',
    /^MSEdge |Google Chrome/i,
    'mail',
    'photos',
    'music',
    'notes',
    'settings',
  ])
  let pins = select([
    'weather',
    'camera',
    'store',
    'video',
    'calc',
    'paint',
    'pictures',
    'record',
    'timer',
    'snip',
    /Microsoft\.Office\.WINWORD|^Word | Word$/i,
    /Microsoft\.Office\.EXCEL| Excel$/i,
    /Microsoft\.Office\.POWERPNT| PowerPoint$/i,
    'terminal',
    /WindowsNotepad/i,
    'downloads',
    /Google Chrome|Firefox/i,
    /Spotify/i,
    /Code\.exe|Visual Studio Code/i,
    /OneDriveSync| OneDrive$/i,
    /MicrosoftTeams|MSTeams/i,
    'task',
    'documents',
    'audio',
    'clock',
    'display',
    'web',
  ])
  if (!dock.length) dock.push(...pins.splice(-3))
  const home = [
    '@clock',
    ...pins.slice(0, 2),
    '@calendar',
    ...pins.slice(2, 16),
    '@world',
    '@disk',
    ...pins.slice(16),
  ]
  return { home, dock, recent: [] }
}
// Fill free cells in reading order. Each widget occupies four cells.
export function createPacker(cols, rows) {
  let page = 0
  const occupied = new Uint8Array(cols * rows)
  function find(id, commit = false) {
    const size = id.startsWith('@') ? 2 : 1
    for (let i = 0; i <= occupied.length; i++) {
      const overflow = i === occupied.length
      const n = overflow ? 0 : i
      const x = n % cols,
        y = Math.floor(n / cols)
      if (x + size > cols || y + size > rows) continue
      if (
        !overflow &&
        (occupied[n] ||
          (size === 2 && (occupied[n + 1] || occupied[n + cols] || occupied[n + cols + 1])))
      )
        continue
      const slot = { x, y, size, id, page: page + Number(overflow) }
      if (commit) {
        if (overflow) {
          page++
          occupied.fill(0)
        }
        occupied[n] = 1
        if (size === 2) occupied[n + 1] = occupied[n + cols] = occupied[n + cols + 1] = 1
      }
      return slot
    }
  }
  return { peek: (id) => find(id), add: (id) => find(id, true) }
}
export function pack(home, cols, rows) {
  const pages = [[]],
    packer = createPacker(cols, rows)
  for (const id of home) {
    const { page, ...tile } = packer.add(id)
    if (page === pages.length) pages.push([])
    pages[page].push(tile)
  }
  return pages
}
export const send = (op, id = '', value) => window.chrome?.webview?.postMessage({ op, id, value })
export const pad = (x) => String(x).padStart(2, '0')
export const time = (d) => d.getHours() + ':' + pad(d.getMinutes())
export const days = '日月火水木金土'
export const cities = {
  札幌: [43.06, 141.35],
  仙台: [38.27, 140.87],
  東京: [35.68, 139.69],
  横浜: [35.44, 139.64],
  名古屋: [35.18, 136.91],
  京都: [35.01, 135.77],
  大阪: [34.69, 135.5],
  神戸: [34.69, 135.2],
  広島: [34.39, 132.46],
  福岡: [33.59, 130.4],
  那覇: [26.21, 127.68],
}
export async function forecast(city) {
  const [lat, lon] = cities[city]
  const r = await fetch(
    'https://api.open-meteo.com/v1/forecast?latitude=' +
      lat +
      '&longitude=' +
      lon +
      '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo&forecast_days=1',
    { signal: AbortSignal.timeout(12000) },
  )
  if (!r.ok) throw Error()
  const { current: c, daily: d } = await r.json()
  const w = c.weather_code
  return {
    city,
    updated: Date.now(),
    temp: Math.round(c.temperature_2m),
    max: Math.round(d.temperature_2m_max[0]),
    min: Math.round(d.temperature_2m_min[0]),
    sky:
      w <= 1
        ? '晴れ'
        : w <= 3
          ? 'くもり'
          : w <= 48
            ? '霧'
            : w >= 95
              ? '雷雨'
              : (w >= 71 && w <= 77) || w >= 85
                ? '雪'
                : '雨',
  }
}
