import {
  Cloud,
  Sun,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  ImagePlus,
  Timer,
  BatteryCharging,
  Laptop,
  HardDrive,
  MapPin,
} from 'lucide-react'
import { Glass } from 'glisse'
import { Dial, SunCloud } from './art'
import { days, pad, time } from './model'
export function Month({ date, offset = 0 }) {
  const first = new Date(date.getFullYear(), date.getMonth() + offset, 1)
  const start = first.getDay(),
    n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return (
    <div className="month">
      <strong>{first.getMonth() + 1}月</strong>
      <div style={{ gridTemplateRows: 'repeat(' + (1 + Math.ceil((n + start) / 7)) + ',1fr)' }}>
        {[...days].map((d) => (
          <b key={d}>{d}</b>
        ))}
        {Array.from({ length: start + n }, (_, i) => (
          <span className={!offset && i - start + 1 === date.getDate() ? 'today' : ''} key={i}>
            {i >= start ? i - start + 1 : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
export function remaining(timer, date) {
  let s = timer.end ? Math.max(0, Math.ceil((timer.end - date) / 1000)) : timer.rest
  return pad(Math.floor(s / 60)) + ':' + pad(s % 60)
}
export function Widget({ kind, ctx }) {
  const { date, sys, note, photo, weather, city, timer, zone } = ctx
  const battery = sys.battery,
    used = sys.total ? Math.round((1 - sys.free / sys.total) * 100) : 0
  const Sky =
    { 晴れ: Sun, くもり: Cloud, 雨: CloudRain, 雪: CloudSnow, 霧: CloudFog, 雷雨: CloudLightning }[
      weather?.sky
    ] || Cloud
  const wd = kind === 'world' ? new Date(date.toLocaleString('en-US', { timeZone: zone[1] })) : null
  const body = {
    clock: () => <Dial date={date} />,
    calendar: () => <Month date={date} />,
    photo: () =>
      photo ? (
        <img src={photo} draggable={false} />
      ) : (
        <>
          <ImagePlus />
          写真を選択
        </>
      ),
    battery: () => (
      <>
        <div className="ring" style={{ '--amount': (battery ?? 100) + '%' }}>
          {sys.charging ? <BatteryCharging /> : <Laptop />}
        </div>
        <strong>{battery == null ? 'AC 電源' : battery + '%'}</strong>
      </>
    ),
    notes: () => (
      <>
        <b>メモ</b>
        <p>{note || 'タップしてメモを作成'}</p>
      </>
    ),
    weather: () =>
      weather && weather.city === city ? (
        <>
          <strong>
            <MapPin />
            {city}
          </strong>
          <em>{weather.temp}°</em>
          <Sky />
          <b>{weather.sky}</b>
          <span>
            最高 {weather.max}°　最低 {weather.min}°
          </span>
        </>
      ) : (
        <>
          <SunCloud />
          {city ? '天気を確認' : '都市を選択'}
        </>
      ),
    timer: () => (
      <>
        <Timer />
        <em>{remaining(timer, date)}</em>
        <span>{timer.end ? 'カウントダウン中' : 'タイマー'}</span>
      </>
    ),
    world: () => (
      <>
        <strong>{zone[0]}</strong>
        <em>{time(wd)}</em>
        <span>
          {wd.getMonth() + 1}月{wd.getDate()}日 {days[wd.getDay()]}曜日
        </span>
      </>
    ),
    disk: () => (
      <>
        <HardDrive />
        <strong>{sys.total ? Math.round(sys.free / 2 ** 30) + ' GB' : '—'}</strong>空き容量
        <div className="meter">
          <i style={{ width: used + '%' }} />
        </div>
      </>
    ),
  }
  if (ctx.clear)
    return (
      <Glass className={'widget glass-widget w-' + kind} style={{ borderRadius: '18%' }}>
        {body[kind]?.()}
      </Glass>
    )
  return <div className={'widget w-' + kind}>{body[kind]?.()}</div>
}
