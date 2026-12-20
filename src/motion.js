// Pixel positions live outside React. A grab stops the spring at its current frame.
export function axis(paint, rate = 20) {
  let frame = 0,
    value = 0,
    speed = 0,
    samples = []
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
  }
  function set(x) {
    value = x
    paint(x)
  }
  function grab() {
    stop()
    samples = [[performance.now(), value]]
    return value
  }
  function track(x) {
    const now = performance.now()
    samples.push([now, x])
    while (samples.length > 2 && now - samples[0][0] > 85) samples.shift()
    const [t, p] = samples[0]
    speed = ((x - p) * 1000) / Math.max(8, now - t)
    set(x)
  }
  function velocity() {
    if (samples.length < 2 || performance.now() - samples.at(-1)[0] > 90) return 0
    return Math.min(3600, Math.max(-3600, speed))
  }
  function settle(target, reduced, done, v = frame ? speed : velocity()) {
    stop()
    samples = []
    let last = performance.now()
    speed = v
    function finish() {
      speed = 0
      frame = 0
      set(target)
      done?.()
    }
    if (reduced || Math.abs(value - target) < 0.25) {
      finish()
      return
    }
    function tick(now) {
      const dt = Math.min(0.1, Math.max(0, now - last))
      last = now
      // Exact solution of a critically damped spring.
      const offset = value - target,
        k = speed + rate * offset,
        decay = Math.exp(-rate * dt)
      speed = (speed - rate * k * dt) * decay
      const next = target + (offset + k * dt) * decay
      if (Math.abs(next - target) < 0.25 && Math.abs(speed) < 5) {
        finish()
        return
      }
      set(next)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  return {
    stop,
    set,
    grab,
    track,
    settle,
    velocity,
    get value() {
      return value
    },
  }
}
export function edge(x, min, max) {
  if (x >= min && x <= max) return x
  const b = x < min ? min : max
  const distance = x - b
  return b + (distance * 0.42) / (1 + Math.abs(distance) / 240)
}
export function destination(x, v, width, current, max) {
  const predicted = x + v * 0.16
  const delta = predicted + current * width
  const step = Math.abs(delta) > Math.min(170, width * 0.21) ? -Math.sign(delta) : 0
  return Math.max(0, Math.min(max, current + step))
}
