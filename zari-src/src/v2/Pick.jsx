import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { wheelStepper, spring } from './wheel.js'
import { findCat, search } from '../search.js'
import { loadCats, loadCmp } from '../report.js'
import { PRESETS, pp } from './data.js'
import Sources from './Sources.jsx'

// 업종 사진 원 8개 (사진이 없는 업종은 찾기로 고르면 빈 원으로 나온다)
// 업종마다 원색 하나 (검정 바탕 위 RGB 원색). 파랑은 내 자리, 주황은 공실이라 쓰지 않는다
const KINDS = [['베이커리', '빵/도넛', 'bakery', '#FFFF00'], ['분식', '김밥/만두/분식', 'snack', '#FF00FF'], ['카페', '카페', 'cafe', '#00FFFF'], ['국수집', '국수/칼국수', 'noodle', '#FFFFFF'],
  ['중국집', '중국집', 'chinese', '#FF0000'], ['치킨', '치킨', 'chicken', '#00FF00'], ['고깃집', '돼지고기 구이/찜', 'bbq', '#FF5C8A'], ['미용실', '미용실', 'salon', '#B26BFF']]
  .map(([t, cat, key, color]) => ({ t, cat, key, color, img: './pick/kind-' + key + '-c.jpg' }))
// 자리 사진 원 3개: 화면 자리(x, y 가운데·d 지름)
const SPOTS = [['성수역', 'alley', 360, 330, 250], ['강남역', 'avenue', 650, 280, 210], ['공릉로 232', 'campus', 560, 600, 290]]
  .map(([label, key, x, y, d]) => ({ ...PRESETS.find(p => p.label === label), key, x, y, d, img: './pick/place-' + key + '.jpg' }))
// 업종 × 자리: [걸어서 5분 안 같은 업종, 빈 가게, 그중 예산 안] (리포트 화면 값)
const NUM = { snack: { alley: [14, 4, 0], avenue: [30, 8, 0], campus: [6, 7, 3] }, bakery: { alley: [21, 4, 0], avenue: [15, 8, 0], campus: [4, 7, 3] },
  cafe: { alley: [51, 4, 0], avenue: [92, 8, 0], campus: [13, 10, 5] }, noodle: { alley: [8, 4, 0], avenue: [7, 8, 0], campus: [1, 7, 3] },
  chinese: { alley: [12, 4, 0], avenue: [20, 8, 0], campus: [3, 7, 3] }, chicken: { alley: [5, 4, 0], avenue: [5, 8, 0], campus: [7, 7, 3] },
  bbq: { alley: [20, 4, 0], avenue: [19, 8, 0], campus: [6, 7, 3] }, salon: { alley: [48, 4, 0], avenue: [35, 8, 0], campus: [7, 7, 3] } }
export const kindOf = cat => KINDS.find(k => k.cat === cat)
export const spotOf = label => SPOTS.find(s => s.label === label)
export const DEF_SPOT = SPOTS[2]

// 사진 원 둘레 점 고리 (바깥 한 줄). 점 하나 = 서울 그 업종 가게 300곳.
// 12시 방향부터 시계 방향으로 가게 수만큼 진한 점이 차고, 나머지는 흐리게 남는다
export const DOT_UNIT = 300
const FILL = 800
export function ringDots(n) {
  const out = []
  ;[[272, 88, 4.2]].forEach(([r, c, s], k) => {
    for (let i = 0; i < c; i++) {
      const a = (i / c) * Math.PI * 2 + k * .21 - Math.PI / 2
      out.push({ k, t: ((a + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), x: +(Math.cos(a) * r).toFixed(1), y: +(Math.sin(a) * r).toFixed(1), r: s })
    }
  })
  const on = Math.round((n || 0) / DOT_UNIT)
  out.slice().sort((p, q) => p.t - q.t).forEach((p, j) => { p.f = j >= on; p.o = on ? Math.min(j, on) / on : 0 })
  return out
}
function Ring({ n }) {
  const d = useMemo(() => ringDots(n), [n])
  // 고른 업종이 되면 진한 점이 12시부터 시계 방향으로 차례로 찬다 (알약 숫자가 오르는 시간과 같이)
  return <svg viewBox="-300 -300 600 600" aria-hidden="true">{d.map((p, j) => <circle key={j} cx={p.x} cy={p.y} r={p.r} className={p.f ? 'f' : 'o'} style={{ '--o': p.o, '--t': j / d.length }} />)}</svg>
}

// 알약 숫자는 앞 값에서 굴러 바뀐다
function Roll({ v }) {
  const [n, setN] = useState(v), from = useRef(v)
  useEffect(() => {
    if (v == null) return
    const a = from.current ?? v, t0 = performance.now()
    let id
    const f = t => { const p = Math.min(1, (t - t0) / FILL), e = 1 - Math.pow(1 - p, 3); setN(Math.round(a + (v - a) * e)); if (p < 1) id = requestAnimationFrame(f) }
    id = requestAnimationFrame(f)
    from.current = v
    return () => cancelAnimationFrame(id)
  }, [v])
  return <b className="roll">{(n ?? 0).toLocaleString()}곳</b>
}

const GAP = 520, FA = 12
// 자리 사진 원 셋은 같은 크기로 한 줄 (가운데 x, 가운데 y, 지름)
const LAY = [[360, 440, 280], [720, 440, 280], [1080, 440, 280]]
// 사진 원 둘레 점: 점 하나 = 걸어서 5분 안 가게 1곳. 같은 업종은 업종 색, 공실은 주황, 나머지 칸은 흐리게
function SpotRing({ d, same, vac }) {
  const R = d / 2 + 18, S = 100, half = R + 6
  return <svg className="pk-pr" viewBox={-half + ' ' + -half + ' ' + half * 2 + ' ' + half * 2} style={{ inset: -(half - d / 2) }} aria-hidden="true">
    {Array.from({ length: S }, (_, j) => { const a = (j / S) * Math.PI * 2 - Math.PI / 2; return <circle key={j} cx={(Math.cos(a) * R).toFixed(1)} cy={(Math.sin(a) * R).toFixed(1)} r={2.6} className={j < same ? 's' : j < same + vac ? 'v' : 'e'} style={{ '--j': j / S }} /> })}
  </svg>
}
export default function Pick({ open, picked, gone, active, what, boot, onKind, onPlace, onBack }) {
  const [cats, setCats] = useState([])
  const [cmp, setCmp] = useState(null)
  useEffect(() => { loadCats().then(c => setCats(c || [])); loadCmp().then(setCmp) }, [])
  // 자리 사진 셋은 업종 화면에 있을 때 미리 받아 풀어 둔다 (넘어가는 순간 사진을 푸느라 멈칫하지 않게)
  useEffect(() => { SPOTS.forEach(s => { const im = new Image(); im.src = s.img; im.decode?.().catch(() => {}) }) }, [])
  const [q, setQ] = useState('')
  const list = useMemo(() => (q.trim() ? findCat(q, cats).map(h => kindOf(h.label) || { t: h.label, cat: h.label, img: null }) : KINDS), [q, cats])
  const [cur, setCur] = useState(() => Math.max(0, KINDS.findIndex(k => k.cat === what.cat)))
  useEffect(() => { if (q.trim()) setCur(0) }, [q])
  // 리포트 끝 "다시 보기"처럼 밖에서 업종이 바뀌면 휠도 그 업종에 맞춘다 (8개 밖 업종이면 찾기로 띄운다)
  useEffect(() => {
    if (list[Math.min(cur, list.length - 1)]?.cat === what.cat) return
    const i = KINDS.findIndex(x => x.cat === what.cat)
    if (i >= 0) { setQ(''); setCur(i) } else setQ(what.t)
  }, [what.cat])
  const k = Math.min(cur, Math.max(0, list.length - 1))
  const nOf = c => { const ci = cats.indexOf(c?.cat); return ci >= 0 ? cmp?.cat?.[ci]?.n ?? null : null }
  const kind = list[k], n = nOf(kind)
  const pick = j => { const w = list[j]; if (w) onKind({ ...w, n: nOf(w) }) }
  const step1 = active && !open
  // 첫 화면 등장 중(1.7초)에만 사진 원이 원형으로 열린다. 휠로 넘길 때는 다시 돌지 않게
  const [enter, setEnter] = useState(true)
  useLayoutEffect(() => {
    if (open) return
    setEnter(true)
    const t = setTimeout(() => setEnter(false), 1700)
    return () => clearTimeout(t)
  }, [open])
  const ws = useRef(null); ws.current ||= wheelStepper(200)
  const [fast, setFast] = useState(false), lastStep = useRef(0), fastT = useRef(0)
  useEffect(() => () => clearTimeout(fastT.current), [])
  const wheel = e => {
    if (!step1) return
    const d = ws.current(e)
    if (!d) return
    const now = performance.now()
    if (now - lastStep.current < 400) setFast(true)
    lastStep.current = now
    clearTimeout(fastT.current); fastT.current = setTimeout(() => setFast(false), 500)
    setCur(v => Math.max(0, Math.min(list.length - 1, v + d)))
  }
  // 사진 줄과 업종 부채는 스프링으로 따라간다(빠르게 여러 칸 넘겨도 멈칫하지 않음)
  const colRef = useRef(null), fanRef = useRef(null), sp = useRef(null)
  sp.current ||= spring(x => {
    if (colRef.current) colRef.current.style.transform = 'translateY(' + -x * GAP + 'px)'
    if (fanRef.current) fanRef.current.style.transform = 'rotate(' + -x * FA + 'deg)'
  })
  useLayoutEffect(() => { sp.current.set(k) }, [k])
  useEffect(() => () => sp.current.stop(), [])
  const inp = useRef(null)
  // 데이터 출처 창
  const [srcOpen, setSrcOpen] = useState(false), srcBtn = useRef(null)
  useEffect(() => {
    if (!step1) return
    const on = e => {
      if (e.target.closest?.('.pk-t2,.pk-src') || srcOpen) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { setCur(v => Math.min(list.length - 1, v + 1)); e.preventDefault() }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { setCur(v => Math.max(0, v - 1)); e.preventDefault() }
      else if (e.key === 'Enter') pick(k)
      else if (e.key.length === 1 || e.key === 'Backspace') inp.current?.focus()
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })
  // 자리
  const [hv, setHv] = useState(-1)
  const [typing, setTyping] = useState(false)
  const [txt, setTxt] = useState('')
  const [res, setRes] = useState([])
  const ain = useRef(null)
  useEffect(() => { if (typing) ain.current?.focus() }, [typing])
  useEffect(() => { if (!open) { setTyping(false); setTxt(''); setHv(-1) } }, [open])
  useEffect(() => {
    const s = txt.trim()
    if (s.length < 2) { setRes([]); return }
    let live = true
    const t = setTimeout(() => search(s).then(r => live && setRes(r.slice(0, 4))), 220)
    return () => { live = false; clearTimeout(t) }
  }, [txt])
  const W = what.t, num = what.key ? NUM[what.key] : null
  const spot = (s, el) => { setHv(-1); onPlace(s, el, s.img) }
  const hover = i => ({ onMouseEnter: () => setHv(i), onMouseLeave: () => setHv(-1) })
  return (
    <div className={'pk-in' + (open ? ' s2' : '') + (gone ? ' gone' : '') + (fast ? ' fast' : '') + (enter ? ' enter' : '')} style={{ '--kc': (open ? what.color : kind?.color) || '#FFFFFF' }} onWheel={wheel}>
      {/* 처음 열 때만: 가운데 점이 선 원으로 커진다 (사진 원 자리) */}
      {boot && <svg className="pk-boot" viewBox="-250 -250 500 500" aria-hidden="true"><circle className="bc" r="240" pathLength="1" /><circle className="bd" r="5" /></svg>}
      <div className="pk-col" ref={colRef}>
        {list.map((c, j) => (
          <div key={c.cat + j} className={'pk-kc' + (j === k ? ' on' : '')} style={{ top: 150 + j * GAP, '--dd': Math.abs(j - k), '--kc': c.color || '#FFFFFF' }}>
            <div className="pk-rg"><Ring n={nOf(c)} /></div>
            <div className={'ph' + (c.img ? '' : ' none')} style={{ backgroundImage: c.img ? 'url(' + c.img + ')' : undefined, backgroundPosition: '50% ' + Math.max(0, Math.min(100, 50 + (j - k) * 24)) + '%' }}
              onClick={() => (j === k ? pick(j) : setCur(j))} />
          </div>
        ))}
      </div>
      <ul className="pk-fan" ref={fanRef} role="listbox" aria-label="업종">
        {list.map((c, j) => {
          const d = Math.abs(j - k)
          return (
            <li key={c.cat + j} role="option" aria-selected={j === k} className={j === k ? 'on' : ''} style={{ transform: 'rotate(' + j * FA + 'deg)' }}>
              <span style={{ opacity: j === k ? 1 : Math.max(.08, .75 - d * .22), filter: 'blur(' + (d > 1 ? (d - 1) * 1.6 : 0) + 'px)' }} onClick={() => (j === k ? pick(j) : setCur(j))}>{c.t}</span>
            </li>
          )
        })}
        {!list.length && <li className="on"><span style={{ opacity: .4 }}>찾는 업종이 없어요</span></li>}
      </ul>
      {n != null && <p className="pk-pill"><Roll v={n} />서울 {kind.t} 가게<span className="key"><i />하나 = {DOT_UNIT}곳</span></p>}
      <div className="pk-about">
        <b>서울에서 가게 차릴 자리 찾기</b>
        <p>업종과 자리를 고르면, 걸어서 5분 안의 같은 업종 가게·매출·지나가는 사람·빈 가게·드는 돈을 서울시 공공 데이터로 한 번에 보여 줘요.</p>
        <ol><li>업종 고르기</li><li>자리 고르기</li><li>리포트 읽기</li></ol>
        <button ref={srcBtn} className="pk-src" onClick={() => setSrcOpen(true)} aria-haspopup="dialog">데이터 출처</button>
      </div>
      {srcOpen && <Sources back={srcBtn} onClose={() => setSrcOpen(false)} />}
      <label className="pk-lede"><input ref={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="무엇을 차릴까요 · 업종 이름으로 찾기" aria-label="업종 찾기" /></label>
      <p className="pk-hint">휠로 넘기기 · 사진 원 누르기</p>

      <div className={'pk-c2' + (hv >= 0 ? ' hv' : '') + (picked ? ' picked' : '')}>
        <div className="pk-bg" style={{ backgroundImage: what.img ? 'url(' + what.img + ')' : undefined }} />
        <button className="pk-chip" onClick={onBack}>
          <i style={{ backgroundImage: what.img ? 'url(' + what.img + ')' : undefined }} />
          <span><b>{W}{what.n != null && ' · ' + what.n.toLocaleString() + '곳'}</b><em>← 업종 바꾸기</em></span>
        </button>
        {SPOTS.map((s, i) => {
          const r = num?.[s.key]
          const [x, y, w] = LAY[i]
          return (
            <div key={s.key} className={'pk-pc' + (hv === i ? ' hv' : '')} data-label={s.label}
              style={{ left: x - w / 2, top: y - w / 2, width: w, height: w, '--tx': 560 - x + 'px', '--ty': 450 - y + 'px', '--d': .22 + i * .08 + 's' }}>
              {r && <SpotRing d={w} same={r[0]} vac={r[1]} />}
              <div className="ph" style={{ backgroundImage: 'url(' + s.img + ')' }} {...hover(i)} onClick={e => spot(s, e.currentTarget)} />
              <div className="lb"><b>{s.label}</b><span>{s.sub}</span>{r && <em><strong>{W} {r[0]}곳</strong><u>공실 {r[1]}곳</u></em>}</div>
            </div>
          )
        })}
        <div className="pk-t2">
          <h3><span>{W}<span>{pp(W, '을', '를').slice(W.length)}</span></span><br /><span>어디에 차릴까요?</span></h3>
          <div className={'pk-addr' + (typing ? ' on' : '')} onClick={() => setTyping(true)}>
            <i>+</i>
            <div>{typing
              ? <input ref={ain} value={txt} onChange={e => setTxt(e.target.value)} placeholder="주소나 역 이름" aria-label="주소"
                  onKeyDown={e => { if (e.key === 'Escape') { setTyping(false); setTxt(''); e.stopPropagation() } if (e.key === 'Enter' && res[0]) onPlace(res[0], e.currentTarget.closest('.pk-addr').querySelector('i'), null) }} />
              : <><b>직접 쓰기</b><span>주소나 역 이름</span></>}</div>
          </div>
          {typing && txt.trim().length >= 2 && (
            <ul className="pk-res">
              {res.map((s, j) => <li key={s.label + j} onClick={e => onPlace(s, e.currentTarget.querySelector('i'), null)}><i /><div><b>{s.label}</b>{s.sub && <span>{s.sub}</span>}</div></li>)}
              {!res.length && <li className="none"><div><span>찾는 주소가 없어요</span></div></li>}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
