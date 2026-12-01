import { useEffect, useRef, useState } from 'react'
import { strip, useZari } from './data.js'
import Pick, { kindOf, spotOf, DEF_SPOT } from './Pick.jsx'
import Read from './Read.jsx'
import More from './More.jsx'
import { shortAddr } from '../LineMap.jsx'

// 화면은 1440×900 판 하나를 창 크기에 맞춰 줄이고 늘린다 (--k)
function useScale() {
  useEffect(() => {
    const on = () => {
      const s = document.documentElement.style
      s.setProperty('--k', Math.min(innerWidth / 1440, innerHeight / 900))
      s.setProperty('--mk', Math.min(1, (innerWidth - 40) / 740))
      s.setProperty('--pk', Math.min(innerWidth / 1440, innerHeight / 900))
    }
    on()
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
}

const wait = ms => new Promise(r => setTimeout(r, ms))
const EI = 'cubic-bezier(.65,0,.35,1)'
const NAMES = ['업종', '자리', '리포트', '자세히']
const STEPS = ['what', 'where', 'read', 'read']

// 리포트 지도 원이 놓일 화면 자리 (리포트가 아직 안 떴을 때도 같은 자리)
function lensRect() {
  const el = document.querySelector('.v2 .read .lens')
  if (el) return el.getBoundingClientRect()
  if (innerWidth <= 760) return { left: innerWidth * .06, top: 64, width: innerWidth * .88 }
  const s = document.querySelector('.v2 .stage').getBoundingClientRect(), k = s.width / 1440
  return { left: s.left + 608 * k, top: s.top + 78 * k, width: 744 * k }
}
// 리포트 화면 안에서 지도 원 가운데와 반지름 (리포트를 원 모양으로 열고 닫을 때)
function lensClip(rd) {
  const b = rd.getBoundingClientRect(), k = b.width / rd.offsetWidth || 1, l = lensRect()
  const cx = (l.left + l.width / 2 - b.left) / k, cy = (l.top + l.width / 2 - b.top) / k, R = l.width / 2 / k
  const far = Math.hypot(Math.max(cx, rd.offsetWidth - cx), Math.max(cy, rd.offsetHeight - cy)) + 4
  return { small: 'circle(' + R + 'px at ' + cx + 'px ' + cy + 'px)', big: 'circle(' + far + 'px at ' + cx + 'px ' + cy + 'px)' }
}

// 화면 흐름: 업종(1) → 자리(2) → 리포트(3) → 자세히(4). 누른 원이 커져 다음 화면이 되고, 돌아가면 다시 원으로 접힌다
export default function V2() {
  useScale()
  const [step, setStep] = useState(1)
  const [what, setWhat] = useState(() => ({ ...kindOf('카페') }))
  const [spot, setSpot] = useState(DEF_SPOT)
  const [place, setPlace] = useState(() => strip(DEF_SPOT))
  const [budget, setBudget] = useState({ start: 10000, month: 300 })
  const Z = useZari(place, what.cat)
  const zr = useRef(Z); zr.current = Z
  const [s2, setS2] = useState(false)
  const [picked, setPicked] = useState(false)
  const [mount, setMount] = useState(false)
  const [shown, setShown] = useState(false)
  const [gone, setGone] = useState(false)
  const [ring, setRing] = useState(false)
  const [jump, setJump] = useState(null)
  const [more, setMore] = useState(false)
  // 리포트에서 핀을 옮기면 새 자리 리포트가 다 될 때까지 지금 리포트를 그대로 둔다
  const [repin, setRepin] = useState(false)
  useEffect(() => { if (Z.ready) setRepin(false) }, [Z.ready])
  const onRepin = p => {
    const label = /역$|입구$/.test(p.near || '') ? p.near : shortAddr(p.address)
    setSpot({ ...p, label, img: null }); setPlace(strip(p)); setRepin(true)
  }
  const busy = useRef(false), fly = useRef(null), pk = useRef(null), from = useRef(null)
  const stepR = useRef(step)
  const to = x => { stepR.current = x; setStep(x) }

  // 데이터가 오고, 지도에 건물 층(ob)까지 다 그려지면 (늦어도 데이터 뒤 8초)
  const drawn = async () => {
    await wait(60)
    while (!zr.current.ready) await wait(80)
    await new Promise(ok => {
      const cap = setTimeout(ok, 8000)
      const f = () => { const m = window.__map; if (m && m.getSource('ob')) { m.once('idle', () => { clearTimeout(cap); ok() }); m.triggerRepaint() } else setTimeout(f, 80) }
      f()
    })
  }
  const box = el => {
    const b = pk.current.getBoundingClientRect(), k = b.width / 1440, r = el.getBoundingClientRect()
    return { x: (r.left - b.left) / k, y: (r.top - b.top) / k, d: r.width / k }
  }
  const srcT = () => { const { S, T } = from.current; return 'translate(' + (S.x - T.x) + 'px,' + (S.y - T.y) + 'px) scale(' + S.d / T.d + ')' }

  // 2 → 3: 고른 원이 날아가 지도 원 자리에 앉고, 지도가 다 그려지면 그 원에서부터 리포트가 열린다
  const toRead = async (p, el, img) => {
    const lab = p.label
    setSpot(spotOf(lab) || { ...p, img: null }); setPlace(strip(p)); window.__map = null
    setPicked(true); to(3); setMount(true)
    const f = fly.current, T = box({ getBoundingClientRect: lensRect })
    from.current = { S: box(el), T, el }
    Object.assign(f.style, { left: T.x + 'px', top: T.y + 'px', width: T.d + 'px', height: T.d + 'px', backgroundImage: img ? 'url(' + img + ')' : 'none', transition: 'none', display: 'block' })
    f.classList.toggle('blank', !img)
    f.style.transform = srcT()
    el.style.visibility = 'hidden'
    f.offsetWidth
    f.style.transition = 'transform .9s cubic-bezier(.3,1.18,.6,1)'
    f.style.transform = 'none'
    await Promise.all([wait(900), drawn()])
    const rd = document.querySelector('.v2 .read')
    if (rd) {
      const c = lensClip(rd)
      Object.assign(rd.style, { animation: 'none', transition: 'none', clipPath: c.small, opacity: 0 })
      setShown(true)
      await wait(40)
      rd.style.transition = 'opacity .45s'; rd.style.opacity = 1
      await wait(450)
      rd.style.transition = 'clip-path .9s ' + EI; rd.style.clipPath = c.big
      await wait(300)
      f.style.display = 'none'; setRing(true)
      await wait(620)
      Object.assign(rd.style, { transition: '', clipPath: '' })
    } else { setShown(true); f.style.display = 'none' }
    setGone(true)
  }
  // 3 → 2: 리포트가 지도 원으로 접히고, 원이 제자리로 돌아간다
  const toPlaces = async () => {
    setRing(false); setGone(false); to(2); setMore(false)
    const rd = document.querySelector('.v2 .read'), f = fly.current
    if (from.current) { f.style.transition = 'none'; f.style.transform = 'none'; f.style.display = 'block' }
    if (rd) {
      const c = lensClip(rd)
      Object.assign(rd.style, { transition: 'none', clipPath: c.big }); rd.offsetWidth
      rd.style.transition = 'clip-path .6s ' + EI; rd.style.clipPath = c.small
      await wait(600)
      rd.style.transition = 'opacity .38s'; rd.style.opacity = 0
      await wait(380)
    }
    setShown(false); setMount(false); window.__map = null
    if (from.current) {
      f.style.transition = 'transform .8s ' + EI; f.style.transform = srcT()
      setPicked(false)
      await wait(800)
      f.style.display = 'none'; from.current.el.style.visibility = ''
    } else setPicked(false)
    await wait(150)
  }
  const lock = async (fn, ...a) => { if (busy.current) return; busy.current = true; try { await fn(...a) } finally { busy.current = false } }
  const toPlacesFrom = () => { setS2(true); to(2) }
  const run = t => lock(async () => {
    while (stepR.current !== t) {
      const s = stepR.current
      if (s < t) {
        if (s === 1) { toPlacesFrom(); await wait(1000) }
        else if (s === 2) {
          const el = document.querySelector('.pk-pc[data-label="' + spot.label + '"] .ph') || document.querySelector('.pk-pc[data-label="' + DEF_SPOT.label + '"] .ph')
          const p = spotOf(spot.label) || DEF_SPOT
          await toRead(p, el, p.img)
        } else { setJump({ to: 'more', t: Date.now() }); to(4); await wait(700) }
      } else {
        if (s === 4) { setJump({ to: 'report', t: Date.now() }); to(3); await wait(550) }
        else if (s === 3) await toPlaces()
        else { setS2(false); to(1); await wait(1000) }
      }
    }
  })
  useEffect(() => {
    const on = e => { if (e.key === 'Escape' && stepR.current > 1 && !e.defaultPrevented) run(stepR.current - 1) }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })
  useEffect(() => { document.documentElement.dataset.step = STEPS[step - 1] }, [step])
  const ctx = { ...Z, what, place, budget, setBudget }
  const onIdx = (i, n0) => { if (!busy.current && stepR.current >= 3) to(i >= n0 ? 4 : 3) }
  return (
    <div className={'v2 s-' + STEPS[step - 1] + (s2 && step === 2 ? ' dark' : '')}>
      <div className="stage">
        {step <= 2 && <button className="brand" onClick={() => run(1)}>ZARI</button>}
        <div className="pk" ref={pk}>
          <Pick open={s2} picked={picked} gone={gone} active={step <= 2} what={what}
            onKind={w => lock(async () => { setWhat(w); toPlacesFrom(); await wait(1000) })}
            onPlace={(p, el, img) => lock(toRead, p, el, img)} onBack={() => run(1)} />
          <i className="pk-fly" ref={fly} />
        </div>
        {mount && (Z.ready || repin) && Z.report && <Read key={Z.report.query.lon + ',' + Z.report.query.lat + ',' + Z.report.query.cat} {...ctx} loading={!Z.ready} onRepin={onRepin} hidden={!shown} ring={ring} n={what.n}
          jump={jump} onIdx={onIdx} onMore={() => setMore(true)} onBack={() => run(2)} />}
        <div className={'pk-crumb' + (step >= 3 && ring ? ' on' : '')}>
          <button onClick={() => run(1)}><i style={{ backgroundImage: what.img ? 'url(' + what.img + ')' : undefined }} /><b>{what.t}</b></button>
          <span>›</span>
          <button onClick={() => run(2)}><i style={{ backgroundImage: spot.img ? 'url(' + spot.img + ')' : undefined }} /><b>{spot.label}</b></button>
        </div>
        <div className="pk-dial" aria-label="단계">
          <svg viewBox="0 0 80 900" aria-hidden="true">
            <defs><filter id="pkg" x="-100%" y="-20%" width="300%" height="140%"><feGaussianBlur stdDeviation="5" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" /></filter></defs>
            <g filter="url(#pkg)" fill="currentColor">
              {NAMES.map((_, i) => <circle key={i} cx="40" cy={380 + i * 60} r="5" />)}
              <circle className="b2" cx="40" cy="380" r="8" style={{ transform: 'translateY(' + (step - 1) * 60 + 'px)' }} />
              <circle className="b1" cx="40" cy="380" r="12" style={{ transform: 'translateY(' + (step - 1) * 60 + 'px)' }} />
            </g>
            <g fill="currentColor" opacity=".55">{NAMES.map((_, i) => <circle key={i} cx="40" cy={380 + i * 60} r="4" />)}</g>
          </svg>
          {NAMES.map((t, i) => (
            <button key={t} style={{ top: 380 + i * 60 }} onClick={e => { e.currentTarget.blur(); run(i + 1) }} aria-label={t} aria-current={step === i + 1}>
              <span className={step === i + 1 ? 'on' : ''}>{t}</span>
            </button>
          ))}
        </div>
      </div>
      {more && Z.ready && <More {...ctx} onBack={() => setMore(false)} />}
    </div>
  )
}
