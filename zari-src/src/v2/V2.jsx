import { useEffect, useRef, useState } from 'react'
import { strip, useZari } from './data.js'
import Pick, { kindOf, spotOf, DEF_SPOT } from './Pick.jsx'
import Read from './Read.jsx'
import More from './More.jsx'
import Intro from './Intro.jsx'
import { shortAddr } from '../LineMap.jsx'
import { catsFor } from '../seoulCalc.js'

// 화면은 1440×900 판 하나를 창 크기에 맞춰 줄이고 늘린다 (--k)
function useScale() {
  useEffect(() => {
    const on = () => {
      const s = document.documentElement.style
      s.setProperty('--k', Math.min(innerWidth / 1440, innerHeight / 900))
      s.setProperty('--mk', Math.min(1, (innerWidth - 40) / 740))
      s.setProperty('--pk', Math.min(innerWidth / 1440, innerHeight / 900))
      // 판 밖 남는 폭·높이(판 단위의 반). 로고·섬·안내 글처럼 화면 끝에 붙는 것들이 이만큼 바깥으로 나가 창 끝에 붙는다
      const k = Math.min(innerWidth / 1440, innerHeight / 900), mob = innerWidth <= 760
      s.setProperty('--ex', (mob ? 0 : Math.max(0, (innerWidth / k - 1440) / 2)) + 'px')
      s.setProperty('--ey', (mob ? 0 : Math.max(0, (innerHeight / k - 900) / 2)) + 'px')
    }
    on()
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
}

const wait = ms => new Promise(r => setTimeout(r, ms))
const EI = 'cubic-bezier(.65,0,.35,1)'
// 리포트 바탕을 판 밖 여백까지 넓힌다 (원이 커지고 접히는 동안만)
const SPILL = '0 0 0 calc(var(--ex,0px) + var(--ey,0px) + 40px) var(--bg)'
// 첫 진입 인사 시안 (?intro=a|b|c)
const INTRO_KIND = (new URLSearchParams(location.search).get('intro') || '').match(/^[abc]$/)?.[0]
const NAMES = ['업종', '자리', '리포트', '자세히']
// 페이지를 처음 열 때 한 번만 원 등장 (인사 시안을 볼 때·동작 줄이기 설정이면 생략)
const BOOT_MS = 2450
const BOOT = !INTRO_KIND && !matchMedia('(prefers-reduced-motion: reduce)').matches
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
  // 판 밖 여백까지 덮도록 창 네 귀퉁이까지 잰다 (판만 덮으면 넓은 창에서 양옆이 검은 띠로 남는다)
  const x0 = -b.left / k, y0 = -b.top / k, x1 = (innerWidth - b.left) / k, y1 = (innerHeight - b.top) / k
  const far = Math.hypot(Math.max(cx - x0, x1 - cx), Math.max(cy - y0, y1 - cy)) + 4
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
  // 처음 등장: run(도는 중) → still(끝, 첫 화면 짧은 등장도 다시 안 돎) → ''(다른 단계로 가면 평소대로)
  const [boot, setBoot] = useState(BOOT ? 'run' : '')
  useEffect(() => {
    if (boot !== 'run') return
    const end = () => setBoot('still')
    const t = setTimeout(end, BOOT_MS)
    // 아무 키·클릭·휠이면 바로 끝 모습으로 (그 입력은 삼킨다)
    const skip = e => { e.stopPropagation(); if (e.type === 'click') e.preventDefault(); end() }
    const ev = ['keydown', 'click', 'wheel']
    ev.forEach(n => addEventListener(n, skip, { capture: true }))
    return () => { clearTimeout(t); ev.forEach(n => removeEventListener(n, skip, { capture: true })) }
  }, [boot])
  useEffect(() => { if (step > 1) setBoot('') }, [step])
  // 오른쪽 위 섬: 리포트 조작 버튼이 들어갈 자리(acts), 리포트가 열리면 잠깐 펼쳐 보인다(peek)
  const [acts, setActs] = useState(null)
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    if (!ring) { setPeek(false); return }
    setPeek(true)
    const t = setTimeout(() => setPeek(false), 2600)
    // 펼쳐 보이는 중에 읽기 시작하면(휠·터치·키) 바로 접는다
    const shut = () => setPeek(false), ev = ['wheel', 'touchmove', 'keydown']
    ev.forEach(n => addEventListener(n, shut, { passive: true }))
    return () => { clearTimeout(t); ev.forEach(n => removeEventListener(n, shut)) }
  }, [ring])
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
      Object.assign(rd.style, { animation: 'none', transition: 'none', clipPath: c.small, opacity: 0, boxShadow: SPILL })
      setShown(true)
      await wait(40)
      rd.style.transition = 'opacity .45s'; rd.style.opacity = 1
      await wait(450)
      rd.style.transition = 'clip-path .9s ' + EI; rd.style.clipPath = c.big
      await wait(300)
      f.style.display = 'none'; setRing(true)
      await wait(620)
      Object.assign(rd.style, { transition: '', clipPath: '', boxShadow: '' })
    } else { setShown(true); f.style.display = 'none' }
    setGone(true)
  }
  // 3 → 2: 리포트가 지도 원으로 접히고, 원이 제자리로 돌아간다
  const toPlaces = async () => {
    setRing(false); setGone(false); to(2); setMore(false); clearTimeout(endT.current); setEnd(false)
    const rd = document.querySelector('.v2 .read'), f = fly.current
    if (from.current) { f.style.transition = 'none'; f.style.transform = 'none'; f.style.display = 'block' }
    if (rd) {
      const c = lensClip(rd)
      Object.assign(rd.style, { transition: 'none', clipPath: c.big, boxShadow: SPILL }); rd.offsetWidth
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
  // 자세히 끝에서: 추천 업종으로 같은 자리 다시 보기 · 다른 자리 · 처음으로 (리포트가 지도 원으로 접혀 돌아간다)
  const onAgain = async (name, cats) => {
    if (!cats?.length) cats = await catsFor(name).catch(() => [])
    if (!cats.length) return
    setWhat(cats.map(kindOf).find(Boolean) || { t: name, cat: cats[0], img: null }); setRepin(true)
  }
  const onPlaces = () => lock(toPlaces)
  const onHome = () => lock(async () => { await toPlaces(); setS2(false); to(1); await wait(1000) })
  // 자세히 마지막 문장에 닿으면 섬이 열려 다음 갈 곳(다시 보기·다른 자리·처음으로)을 보여 준다
  const [end, setEnd] = useState(false)
  const endT = useRef(0)
  const onIdx = (i, n0, n) => {
    // 마지막 문장이 자리 잡고 잠깐 머문 뒤에 연다
    clearTimeout(endT.current)
    if (i === n - 1 && i >= n0) endT.current = setTimeout(() => setEnd(true), 900); else setEnd(false)
    if (!busy.current && stepR.current >= 3) to(i >= n0 ? 4 : 3) }
  const navRef = useRef(null)
  const onNudge = () => { const el = navRef.current; if (!el) return; el.classList.remove('nudge'); el.offsetWidth; el.classList.add('nudge') }
  return (
    <div className={'v2 s-' + STEPS[step - 1] + (step === 1 || (s2 && step === 2) ? ' dark' : '') + (boot ? ' ' + (boot === 'run' ? 'boot' : 'still') : '')}>
      <div className="stage">
        {step <= 2 && <button className="brand" onClick={() => run(1)}>ZARI</button>}
        <div className="pk" ref={pk}>
          <Pick open={s2} picked={picked} gone={gone} active={step <= 2} what={what} boot={boot === 'run'}
            onKind={w => lock(async () => { setWhat(w); toPlacesFrom(); await wait(1000) })}
            onPlace={(p, el, img) => lock(toRead, p, el, img)} onBack={() => run(1)} />
          <i className="pk-fly" ref={fly} />
        </div>
        {mount && (Z.ready || repin) && Z.report && <Read key={Z.report.query.lon + ',' + Z.report.query.lat + ',' + Z.report.query.cat} {...ctx} loading={!Z.ready} onRepin={onRepin} hidden={!shown} ring={ring} n={what.n}
          jump={jump} onIdx={onIdx} onMore={() => setMore(true)} onBack={() => run(2)} acts={acts} onAgain={onAgain} onPlaces={onPlaces} onHome={onHome} onNudge={onNudge} />}
        {/* 오른쪽 위 섬: 단계(업종·자리·리포트·자세히). 리포트에선 올리면 펼쳐져 고른 업종›자리와 지도 조작이 나온다 */}
        <nav ref={navRef} onAnimationEnd={e => e.currentTarget.classList.remove('nudge')} className={'isl' + (step >= 3 ? ' lft' : '') + (step >= 3 && ring ? ' rep' : '') + (peek ? ' peek' : '') + (step >= 3 && ring && end ? ' end' : '')} aria-label="단계">
          <div className="isl-bar">
            <span className="isl-av" aria-hidden="true">
              <i style={{ backgroundImage: what.img ? 'url(' + what.img + ')' : undefined }} />
              <i style={{ backgroundImage: spot.img ? 'url(' + spot.img + ')' : undefined }} />
            </span>
            <div className="isl-steps" style={{ '--i': step - 1 }}>
              <i className="isl-hl" aria-hidden="true" />
              {NAMES.map((t, i) => (
                <button key={t} className={step === i + 1 ? 'on' : ''} onClick={e => { e.currentTarget.blur(); run(i + 1) }} aria-current={step === i + 1 ? 'step' : undefined}>{t}</button>
              ))}
            </div>
          </div>
          <div className="isl-more">
            <div>
              <div className="isl-card">
              <div className="isl-crumb">
                <button onClick={() => run(1)}><i style={{ backgroundImage: what.img ? 'url(' + what.img + ')' : undefined }} /><b>{what.t}</b></button>
                <span>›</span>
                <button onClick={() => run(2)}><i style={{ backgroundImage: spot.img ? 'url(' + spot.img + ')' : undefined }} /><b>{spot.label}</b></button>
              </div>
              <div className="isl-acts" ref={setActs} />
              </div>
            </div>
          </div>
        </nav>
      </div>
      {more && Z.ready && <More {...ctx} onBack={() => setMore(false)} />}
      {INTRO_KIND && <Intro kind={INTRO_KIND} />}
    </div>
  )
}
