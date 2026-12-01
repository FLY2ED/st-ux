import { useEffect, useRef, useState } from 'react'

// 첫 진입 인사 (시안 비교용: ?intro=a|b|c). 업종 화면의 점 바퀴와 사진 원 위치를 그대로 읽어 그 자리로 이어진다
const wait = ms => new Promise(r => setTimeout(r, ms))
const EZ = 'cubic-bezier(.22,1,.36,1)'
const rnd = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

// 업종 화면이 자리를 잡은 뒤(처음 펼쳐지는 동안 크기가 바뀐다) 위치를 읽는다
async function target() {
  let prev = null
  for (let i = 0; i < 100; i++) {
    const cs = [...document.querySelectorAll('.pk-kc.on .pk-rg circle')], ph = document.querySelector('.pk-kc.on .ph')
    if (cs.length && ph) {
      const dots = cs.map(c => { const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, d: b.width, f: c.classList.contains('f') } })
      const p = ph.getBoundingClientRect(), img = (getComputedStyle(ph).backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1]
      const v = { dots, cx: p.left + p.width / 2, cy: p.top + p.height / 2, r: p.width / 2, img }
      if (prev && Math.abs(prev.r - v.r) < .5 && Math.abs(prev.dots[0].x - v.dots[0].x) < .5 && Math.abs(prev.cy - v.cy) < .5) return v
      prev = v
    }
    await wait(60)
  }
}
const loaded = src => new Promise(ok => { if (!src) return ok(); const i = new Image(); i.onload = i.onerror = ok; i.src = src })

export default function Intro({ kind }) {
  const [t, setT] = useState(null)
  const [done, setDone] = useState(false)
  const root = useRef(null)
  useEffect(() => { target().then(v => v ? setT(v) : setDone(true)) }, [])
  useEffect(() => {
    if (!t) return
    let live = true
    const el = root.current, bg = el.querySelector('.in-bg'), ds = [...el.querySelectorAll('.in-dots i')]
    const hole = (r, ms, x = t.cx, y = t.cy) => {
      bg.style.setProperty('--hx', x + 'px'); bg.style.setProperty('--hy', y + 'px')
      return bg.animate([{ '--h': getComputedStyle(bg).getPropertyValue('--h') || '0px' }, { '--h': r + 'px' }], { duration: ms, easing: EZ, fill: 'forwards' }).finished
    }
    // 첫 화면 요소들(섬·업종 목록·숫자 알약·로고)이 차례로 들어오게 표시를 단다
    const html = document.documentElement
    html.dataset.intro = 'on'
    const out = () => { html.dataset.intro = 'out'; setTimeout(() => { if (html.dataset.intro === 'out') delete html.dataset.intro }, 2200) }
    const fin = async () => { await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }).finished; if (live) setDone(true) }
    const settle = (ms, dl = 0) => ds.forEach((d, j) => d.animate([{}, { opacity: t.dots[j].f ? .14 : 1 }], { duration: ms, delay: dl, fill: 'forwards' }))
    const far = Math.hypot(innerWidth, innerHeight)
    ;(async () => {
      const img = loaded(t.img)
      if (kind === 'a') {
        const R = rnd(7), w = el.querySelector('.in-word')
        ds.forEach((d, j) => {
          const a = R() * Math.PI * 2, r = far * (.35 + R() * .4)
          d.animate([{ transform: 'translate(' + Math.cos(a) * r + 'px,' + Math.sin(a) * r + 'px) scale(.4)', opacity: 0 }, { offset: .25, opacity: .5 }, { transform: 'none', opacity: 1 }],
            { duration: 1300, delay: 350 + R() * 450, easing: EZ, fill: 'both' })
        })
        w.animate([{ opacity: 0, letterSpacing: '.6em' }, { opacity: 1, letterSpacing: '.32em' }], { duration: 700, easing: EZ, fill: 'both' })
        await wait(1100); w.animate([{}, { opacity: 0, filter: 'blur(6px)' }], { duration: 500, fill: 'forwards' })
        await Promise.all([wait(1100), img])
        settle(500); await hole(t.r, 800); out(); await fin()
      } else if (kind === 'b') {
        const ws = [...el.querySelectorAll('.in-say .wd')]
        ws.forEach((w, j) => w.animate([{ opacity: 0, filter: 'blur(8px)', transform: 'translateY(8px)' }, { opacity: 1, filter: 'none', transform: 'none' }], { duration: 700, delay: 150 + j * 110, easing: EZ, fill: 'both' }))
        await Promise.all([wait(150 + ws.length * 110 + 1100), img])
        el.querySelector('.in-say').animate([{}, { opacity: 0, filter: 'blur(8px)', transform: 'translateY(-10px)' }], { duration: 450, fill: 'forwards' })
        await wait(250); out(); await hole(far, 1100); if (live) setDone(true)
      } else {
        const lab = el.querySelector('.in-lab b'), n = ds.length
        // 점이 시계 방향으로 하나씩 차오른다. 사진이 늦게 오면 마지막 몇 칸에서 기다린다
        let ok = false; img.then(() => { ok = true })
        const t0 = performance.now(), T = 1300
        await new Promise(res => {
          const f = now => {
            if (!live) return res()
            let p = Math.min(1, (now - t0) / T); if (!ok) p = Math.min(p, .9)
            const m = Math.round(p * n)
            ds.forEach((d, j) => d.classList.toggle('on', j < m)); lab.textContent = Math.round(p * 100)
            p >= 1 ? res() : requestAnimationFrame(f)
          }
          requestAnimationFrame(f)
        })
        el.querySelector('.in-lab').animate([{}, { opacity: 0 }], { duration: 300, fill: 'forwards' })
        // 바퀴 가운데 ZARI가 가운데 한 점으로 모이며 사라지고, 사진은 그 점에서 열린다 (로고는 나머지와 함께 제자리에 나타남)
        el.querySelector('.in-word').animate([{ opacity: 1, letterSpacing: '.32em', filter: 'none' }, { opacity: 0, letterSpacing: '-.1em', filter: 'blur(4px)', transform: 'scale(.5)' }],
          { duration: 420, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards' })
        settle(600, 100); await wait(380)
        // 사진이 반쯤 열렸을 때부터 나머지가 들어오기 시작한다
        hole(t.r, 900); await wait(500); out(); await fin()
      }
    })()
    return () => { live = false; if (html.dataset.intro === 'on') delete html.dataset.intro }
  }, [t, kind])
  if (done) return null
  return (
    <div className={'intro in-' + kind} ref={root} aria-hidden="true">
      <div className="in-bg" />
      {t && kind !== 'b' && <div className="in-dots">{t.dots.map((d, j) => <i key={j} style={{ left: d.x, top: d.y, width: d.d, height: d.d }} />)}</div>}
      {t && kind !== 'b' && <b className="in-word" style={{ left: t.cx, top: t.cy, fontSize: Math.max(10, Math.min(20, t.r * .085)) }}>ZARI</b>}
      {t && kind === 'b' && <p className="in-say">{'서울에서 내 가게 자리, 같이 찾아볼까요?'.split(' ').map((w, j) => <span key={j} className="wd">{w} </span>)}<em className="wd">업종 하나 고르면 자리와 리포트까지 이어져요</em></p>}
      {t && kind === 'c' && <p className="in-lab" style={{ left: t.cx, top: t.cy + t.r + 70 }}>서울 가게 불러오는 중 <b>0</b>%</p>}
    </div>
  )
}
