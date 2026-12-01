// 휠 한 번(띄엄띄엄 굴림)은 바로 한 칸, 빠르게 이어 굴리면 굴린 만큼 여러 칸 넘긴다.
// 한 동작(사이가 GAP보다 짧게 이어진 휠) 안에서는 굴린 양을 모아 TH마다 한 칸, 칸 사이는 적어도 MIN
const GAP = 180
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
