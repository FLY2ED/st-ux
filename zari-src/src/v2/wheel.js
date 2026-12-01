// 휠 한 번(띄엄띄엄 굴림)은 바로 한 칸, 빠르게 이어 굴리면 굴린 만큼 여러 칸 넘긴다.
// 한 동작(사이가 GAP보다 짧게 이어진 휠) 안에서는 굴린 양을 모아 TH마다 한 칸, 칸 사이는 적어도 MIN
const GAP = 180
// 목표가 자주 바뀌어도 속도를 이어받는 스프링(임계 감쇠). 한 칸이면 부드럽게 출발·도착, 빠르게 여러 칸이면 끊기지 않고 미끄러진다
export function spring(apply, { w = 11 } = {}) {
  const s = { x: null, v: 0, to: 0, raf: 0, t: 0 }
  const tick = now => {
    const dt = Math.min(.05, (now - s.t) / 1000); s.t = now
    const a = -w * w * (s.x - s.to) - 2 * w * s.v
    s.v += a * dt; s.x += s.v * dt
    if (Math.abs(s.x - s.to) < .0005 && Math.abs(s.v) < .005) { s.x = s.to; s.v = 0; s.raf = 0; apply(s.x); return }
    apply(s.x); s.raf = requestAnimationFrame(tick)
  }
  return {
    set(to) {
      s.to = to
      if (s.x == null || matchMedia('(prefers-reduced-motion: reduce)').matches) { s.x = to; s.v = 0; apply(to); return }
      if (!s.raf) { s.t = performance.now(); s.raf = requestAnimationFrame(tick) }
    },
    stop() { cancelAnimationFrame(s.raf); s.raf = 0 },
  }
}
export function wheelStepper(TH = 240, MIN = 110) {
  const s = { last: 0, step: 0, acc: 0, dir: 0 }
  return e => {
    const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 33 : 1), d = Math.sign(dy)
    if (Math.abs(dy) < 2) return 0
    const fresh = now - s.last > GAP || d !== s.dir
    s.last = now; s.dir = d
    if (fresh) { s.acc = 0; if (Math.abs(dy) < 4) return 0; s.step = now; return d }
    s.acc += dy
    if (Math.abs(s.acc) >= TH && now - s.step >= MIN) { s.acc = 0; s.step = now; return d }
    return 0
  }
}
