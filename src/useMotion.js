import { useLayoutEffect, useRef, useMemo } from 'react'
import { axis, edge, destination } from './motion'
export function usePages(strip, width, current, count, reduce, go, toLibrary, edit) {
  const page = useMemo(
    () =>
      axis((x) => {
        if (strip.current) strip.current.style.transform = 'translate3d(' + x + 'px,0,0)'
      }),
    [],
  )
  const w = useRef(0)
  useLayoutEffect(() => {
    if (w.current !== width) {
      page.stop()
      page.set(-current * width)
      w.current = width
    } else page.settle(-current * width, reduce)
  }, [current, width])
  useLayoutEffect(() => () => page.stop(), [])
  const max = edit ? count - 1 : count
  return {
    begin(g) {
      g.px = page.grab()
      g.startPage = current
    },
    move(g, dx) {
      page.track(edge(g.px + dx, -max * width, 0))
    },
    end(g, cancel) {
      const target = cancel ? current : destination(page.value, page.velocity(), width, g.startPage, max)
      if (target === current)
        page.settle(-target * width, reduce, undefined, cancel ? 0 : page.velocity())
      else if (target === count) toLibrary()
      else go(target)
    },
  }
}

export function useControlSheet(root, screen, show, reduce, height) {
  const travel = Math.min(height * 0.86, 610)
  const active = useRef(false)
  const distance = useRef(travel)
  distance.current = travel
  const sheet = useMemo(
    () =>
      axis((x) => {
        const node = root.current
        if (!node) return
        const p = Math.max(0, Math.min(1, x / distance.current))
        node.style.setProperty('--cc-progress', p)
        node.style.setProperty('--cc-slide', x - distance.current + 'px')
      }, 27),
    [],
  )
  function settle(open, cancel = false) {
    active.current = false
    sheet.settle(
      open ? distance.current : 0,
      reduce,
      () => {
        if (!open) show((s) => (s === 'center' ? '' : s))
      },
      cancel ? 0 : sheet.velocity(),
    )
  }
  useLayoutEffect(() => {
    if (screen !== 'center') {
      sheet.stop()
      sheet.set(0)
      active.current = false
    } else if (!active.current) settle(true)
  }, [screen, travel])
  useLayoutEffect(() => () => sheet.stop(), [])
  return {
    grab() {
      active.current = true
      return sheet.grab()
    },
    track(x) {
      sheet.track(edge(x, 0, distance.current))
    },
    finish(opening, cancel) {
      const v = sheet.velocity()
      const predicted = sheet.value + v * 0.115
      const open = cancel
        ? !opening
        : Math.abs(v) > 520
          ? v > 0
          : opening
            ? predicted > Math.min(105, distance.current * 0.3)
            : predicted > distance.current - Math.min(98, distance.current * 0.32)
      settle(open, cancel)
    },
    close() {
      settle(false)
    },
  }
}
