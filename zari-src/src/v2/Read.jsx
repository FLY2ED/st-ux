import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import LineMap from '../LineMap.jsx'
import { useFacts, paras, budgetName, picks } from './facts.js'
import * as maplibregl from 'maplibre-gl'
import { BUDGETS, fits } from '../Report.jsx'
import { words } from './write.jsx'
import { moreParts } from './More.jsx'
import { reverse, inSeoul } from '../search.js'
import { shortAddr } from '../LineMap.jsx'
import { pp } from './data.js'
import { wheelStepper } from './wheel.js'

// 문장 + 원 지도. 문장이 바뀌면 원 안 지도도 그 문장에 맞는 층으로 바뀐다
const TABS = [['bcol', null, -118], ['shops', '모든 가게', -99], ['flow', '생활인구', -81], ['place', '역·학교', -62]]
const MODES = [['flat', '평면', 98], ['3d', '입체', 90], ['sat', '위성', 82]]
const noop = () => {}
// 굵은 값 바로 뒤에 붙는 조사는 떼어 와 한 덩어리로 (줄 앞에 조사만 남지 않게)
function glueSegs(segs) {
  const out = segs.map(s => [...s])
  for (let s = 0; s < out.length - 1; s++) {
    const [t, k] = out[s], nx = out[s + 1]
    if (!k || k === 'bud' || nx[1] || String(t).length > 14) continue
    const m = String(nx[0]).match(/^([가-힣]+[.,!?]?|[.,!?])/)
    if (m) { out[s][2] = m[0]; nx[0] = String(nx[0]).slice(m[0].length) }
  }
  return out
}
// 넓게 보기 덮개: 가장자리가 구름처럼 일렁이는 흰 막(가운데가 뚫림). 필터가 무거워 처음 한 번만 1/4 크기 그림으로 굽는다
const VEIL = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3160 1500" width="790" height="375"><defs><filter id="c" x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".0032" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="240" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="44"/></filter><mask id="m"><rect width="3160" height="1500" fill="#fff"/><circle cx="1580" cy="750" r="560" fill="#000" filter="url(#c)"/></mask></defs><rect width="3160" height="1500" fill="#F7F7F7" fill-opacity=".92" mask="url(#m)"/></svg>'
let veilUrl = null
function bakeVeil() {
  if (veilUrl) return Promise.resolve(veilUrl)
  return new Promise(ok => {
    const im = new Image()
    im.onload = () => { const c = document.createElement('canvas'); c.width = 790; c.height = 375; c.getContext('2d').drawImage(im, 0, 0, 790, 375); veilUrl = c.toDataURL('image/png'); ok(veilUrl) }
    im.onerror = () => ok(null)
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(VEIL)
  })
}
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

// 그림이 바뀔 때 점 잇기: 앞 화면(원 지도 또는 앞 그림)의 점 자리에서 다음 그림의 점 자리로 점들이 날아가 앉는다
const DOTS = '.pip .row i:not(.e),.col i:not(.e),.pgrid i,.calc .grid i,.dots .row i.on,.radar .vd,.ins li .bd,.near li .bd,.alt li .bd'
const MAXB = 64
function dotsIn(root, box) {
  if (!root) return []
  return [...root.querySelectorAll(DOTS)].slice(0, MAXB).map(el => {
    if (el instanceof SVGCircleElement) {
      const m = el.ownerSVGElement.getScreenCTM(), p = new DOMPoint(+el.getAttribute('cx'), +el.getAttribute('cy')).matrixTransform(m)
      return { el, x: (p.x - box.left) / box.k, y: (p.y - box.top) / box.k, s: 2 * el.r.baseVal.value * m.a / box.k, c: getComputedStyle(el).fill }
    }
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    // 속 빈 점은 바탕이 투명하니 테두리 색을 쓴다
    const sh = cs.boxShadow !== 'none' ? cs.boxShadow : ''
    const c = /rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) && sh ? (sh.match(/rgba?\([^)]*\)/) || ['#1E2433'])[0] : cs.backgroundColor
    return { el, x: (r.left + r.width / 2 - box.left) / box.k, y: (r.top + r.height / 2 - box.top) / box.k, s: el.offsetWidth, c, sh, bg: cs.backgroundColor }
  })
}
// 원 지도에서 출발할 때: 원 안에 고르게 깔린 점 자리 (지도 위 흰 점처럼)
function lensDots(lens, box, n) {
  const r = lens.getBoundingClientRect(), cx = (r.left + r.width / 2 - box.left) / box.k, cy = (r.top + r.height / 2 - box.top) / box.k, R = r.width / 2 / box.k
  const out = []
  for (let j = 0; j < n; j++) { const a = j * 2.39996, d = R * .88 * Math.sqrt((j + .5) / n); out.push({ x: cx + d * Math.cos(a), y: cy + d * Math.sin(a), s: 7, c: '#1E2433' }) }
  return out
}

export default function Read(ctx) {
  const { report, bld, budget, setBudget, hidden, veil, onBack, ring, jump, onIdx, onRepin, loading, acts, what, onAgain, onPlaces, onHome, onNudge } = ctx
  const F = useFacts(ctx)
  // 리포트 문장 뒤로 자세히 문장이 이어진다. 그때는 원 지도 대신 오른쪽에 그 문장의 그림
  const P0 = paras(F), last = P0[P0.length - 1]
  const P = [...P0, ...moreParts(F).filter(m => m.id !== 'bubbles').map(m => ({ id: 'm-' + m.id, layer: last.layer, fk: last.fk, vis: m.id, node: m.txt, pic: m.pic }))]
  const [i, setI] = useState(0)
  const [over, setOver] = useState(null)
  const [mode, setMode] = useState('flat')
  const [wide, setWide] = useState(false)
  // 지도를 한 번 끌면 모바일 안내 글을 숨긴다
  const [moved, setMoved] = useState(false)
  const lock = useRef(0)
  // 예산 칩: 문장 속 칩을 누르면 그 아래에 처음 드는 돈 · 매달 내는 돈 고르기가 열린다
  const [bop, setBop] = useState(null)
  // 핀 옮기기 상태 { lon, lat, d, seoul, at, go }
  const [pin, setPin] = useState(null)
  const pinOn = !!pin
  const rootRef = useRef(null)
  const openBudget = el => {
    const b = rootRef.current.getBoundingClientRect(), k = b.width / rootRef.current.offsetWidth || 1, r = el.getBoundingClientRect()
    setBop({ x: (r.left - b.left) / k, y: (r.bottom - b.top) / k + 10 })
  }
  useEffect(() => {
    if (!bop) return
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); setBop(null) } }
    const down = e => { if (!e.target.closest?.('.bpop,.bud')) setBop(null) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', down)
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down) }
  }, [bop])
  const go = j => { const k = Math.max(0, Math.min(P.length - 1, j)); if (k !== i) { setI(k); setOver(null); setBop(null) } }
  // 단계 점(오른쪽)에서 리포트·자세히로 바로 가기, 지금 어느 쪽인지 알리기
  // 새로 열린 리포트는 맨 처음 문장부터. 열리기 전에 남은 이동 요청은 무시한다
  const born = useRef(Date.now())
  useEffect(() => { if (jump && jump.t >= born.current) go(jump.to === 'more' ? P0.length : P0.length - 1) }, [jump])
  useEffect(() => { onIdx?.(i, P0.length, P.length) }, [i, P0.length, P.length])
  useEffect(() => {
    if (hidden || pin) return
    const on = e => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { go(i + 1); e.preventDefault() }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { go(i - 1); e.preventDefault() }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })
  // 핀 옮기기: 원 가운데 핀은 그대로 두고 지도를 끌어 새 자리를 맞춘다. 고르면 그 자리로 리포트를 다시 만든다
  const Q = report.query
  useEffect(() => {
    const map = window.__map
    if (!pinOn || !map) return
    const kx = 111320 * Math.cos((Q.lat * Math.PI) / 180), ky = 110540
    let seq = 0, t = 0
    map.scrollZoom.enable()
    const move = () => {
      const c = map.getCenter()
      setPin(p => p && { ...p, lon: c.lng, lat: c.lat, d: Math.round(Math.hypot((c.lng - Q.lon) * kx, (c.lat - Q.lat) * ky)), seoul: inSeoul(c.lng, c.lat) })
    }
    const end = () => {
      move()
      clearTimeout(t)
      const id = ++seq, c = map.getCenter()
      setPin(p => p && { ...p, at: null })
      t = setTimeout(() => reverse(c.lng, c.lat).then(r => { if (id === seq) setPin(p => p && { ...p, at: r }) }), 250)
    }
    map.on('move', move); map.on('moveend', end)
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPin(null) } }
    addEventListener('keydown', key, true)
    return () => {
      seq++; clearTimeout(t)
      map.off('move', move); map.off('moveend', end)
      removeEventListener('keydown', key, true)
      if (!map.__repin) { map.scrollZoom.disable(); map.easeTo({ center: [Q.lon, Q.lat], duration: 600 }) }
    }
  }, [pinOn])
  // 근처 더 나은 자리: 핀 옮기기 중 지도에 번호 점으로 찍고, 누르면 지도가 그 자리로 간다
  const rec = useMemo(() => picks(report, bld, budget), [report, bld, budget])
  const flyTo = s => window.__map?.easeTo({ center: [s.lon, s.lat], duration: 700 })
  useEffect(() => {
    const map = window.__map
    if (!pinOn || !map || !rec.list.length) return
    const ms = rec.list.map((s, k) => {
      const el = document.createElement('button')
      el.className = 'rpin' + (s.fit ? '' : ' out'); el.textContent = k + 1; el.setAttribute('aria-label', '추천 자리 ' + (k + 1))
      el.onclick = e => { e.stopPropagation(); flyTo(s) }
      return new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map)
    })
    return () => ms.forEach(m => m.remove())
  }, [pinOn, rec])
  const startPin = () => { setBop(null); setPin({ lon: Q.lon, lat: Q.lat, d: 0, seoul: true, at: { address: Q.address, near: Q.near, dong: Q.dong } }) }
  const usePin = () => {
    if (!pin?.at || !pin.seoul || pin.d < 5 || pin.go) return
    if (window.__map) window.__map.__repin = true
    setPin({ ...pin, go: true })
    onRepin?.({ ...pin.at, lon: pin.lon, lat: pin.lat })
  }
  // 마지막 문장: 섬이 열려 다음 갈 곳을 보여 준다. 더 내리면 섬이 한 번 튀어 "여기서 고르세요"를 알린다
  const atEnd = i === P.length - 1 && i >= P0.length && !!onHome
  // 한 번 굴리면 한 문장, 빠르게 이어 굴리면 굴린 만큼 여러 문장 넘긴다(글이 다 나타나길 기다리지 않음)
  const ws = useRef(null); ws.current ||= wheelStepper(260, 140)
  // 이어서 빠르게 넘기는 동안은 문장 이동·글자 또렷해짐을 짧게 해 겹쳐 보이지 않게 한다
  const [fast, setFast] = useState(false), lastStep = useRef(0), fastT = useRef(0)
  useEffect(() => () => clearTimeout(fastT.current), [])
  const wheel = e => {
    if (pin) return
    const d = ws.current(e)
    if (!d) return
    if (atEnd && d > 0) { const now = performance.now(); if (now - lock.current > 700) { lock.current = now; onNudge?.() } return }
    const now = performance.now()
    if (now - lastStep.current < 450) setFast(true)
    lastStep.current = now
    clearTimeout(fastT.current); fastT.current = setTimeout(() => setFast(false), 600)
    go(i + d)
  }
  // 넓게 보기: 지도 칸이 화면만큼 커진 뒤(켤 때 바로, 끌 때 원이 다 줄어든 뒤) 지도 크기를 다시 잰다
  useEffect(() => { window.__map?.resize(); const t = setTimeout(() => window.__map?.resize(), 760); return () => clearTimeout(t) }, [wide])
  // 넓게 볼 때 지도 칸은 화면을 덮을 만큼만(원 가운데를 그대로 두고 위아래·좌우 같은 폭으로). 화면 밖까지 그리면 무겁다
  const lensRef = useRef(null)
  const [span, setSpan] = useState(null)
  const measure = () => {
    const el = lensRef.current; if (!el) return null
    const r = el.getBoundingClientRect(), s = r.width / el.offsetWidth || 1, R = el.offsetWidth / 2
    const wx = Math.ceil(Math.max(r.left, innerWidth - r.right, 0) / s) + 2, wy = Math.ceil(Math.max(r.top, innerHeight - r.bottom, 0) / s) + 2
    return { '--wx': wx + 'px', '--wy': wy + 'px', '--wm': Math.ceil(Math.hypot(wx + R, wy + R)) + 'px' }
  }
  const [veilImg, setVeilImg] = useState(veilUrl)
  useEffect(() => { bakeVeil().then(setVeilImg) }, [])
  const toggleWide = () => { if (!wide) setSpan(measure()); setWide(w => !w) }
  const ty = useRef(null)
  const touch = { onTouchStart: e => { ty.current = e.touches[0].clientY }, onTouchEnd: e => { if (ty.current == null) return; const dy = ty.current - e.changedTouches[0].clientY; ty.current = null; if (atEnd && dy > 40) { onNudge?.(); return } if (Math.abs(dy) > 40) go(i + Math.sign(dy)) } }
  const cur = P[i]
  const layer = over ?? cur.layer
  // 넓게 보기에서 모든 가게·생활인구·역·학교: 지도를 끌고 확대해 둘러본다 (휠은 문장 넘기기 대신 지도 확대)
  // 작게 볼 때는 끌기·확대를 막아 휠이 늘 왼쪽 문장을 넘긴다
  const free = wide && (layer === 'shops' || layer === 'flow' || layer === 'place')
  // 문장이 바뀌어 새 그림이 뜨면 점을 잇는다 (원 지도 → 그림, 그림 → 그림)
  const prev = useRef(i), br = useRef(null), live = useRef([])
  useLayoutEffect(() => {
    const from = P[prev.current], to = P[i]
    prev.current = i
    const host = br.current
    // 빠르게 넘겨 앞 그림으로 날던 점이 남아 있으면, 그 점들이 지금 있는 자리에서 바로 다음 그림으로 이어 날아간다
    const hr = host?.getBoundingClientRect(), box = hr && { left: hr.left, top: hr.top, k: hr.width / host.offsetWidth || 1 }
    const flying = box ? live.current.filter(f => f.d.isConnected).map(f => { const r = f.d.getBoundingClientRect(), cs = getComputedStyle(f.d); return { x: (r.left + r.width / 2 - box.left) / box.k, y: (r.top + r.height / 2 - box.top) / box.k, s: r.width / box.k, c: cs.backgroundColor, o: +cs.opacity } }).filter(p => p.o > .05 && p.s > 0) : []
    live.current.forEach(f => f.stop()); live.current = []
    if (!host || hidden || !to?.vis || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = host.parentNode
    const tgt = dotsIn(root.querySelector('.pv-' + to.vis), box)
    if (!tgt.length) return
    const chain = flying.length > 0
    const lens = !from?.vis && !chain
    let src = chain ? flying : lens ? [] : dotsIn(root.querySelector('.pv-' + from.vis), box)
    // 원 지도에서 올 때는 원 안 곳곳에서 점이 많이 일어나 그림 자리로 모인다
    if (!src.length) src = lensDots(root.querySelector('.lens'), box, Math.max(56, tgt.length))
    // 왼쪽 점은 왼쪽으로, 오른쪽 점은 오른쪽으로 가도록 가로 순서끼리 짝짓는다
    const so = [...src].sort((a, b) => a.x - b.x || a.y - b.y), to2 = [...tgt].sort((a, b) => a.x - b.x || a.y - b.y)
    // 출발 점이 더 많으면 남는 점도 함께 날아가 도착 점에 겹치며 사라진다
    const n = Math.max(so.length, to2.length)
    for (let j = 0; j < n; j++) {
      const t = to2[Math.min(to2.length - 1, Math.floor((j * to2.length) / n))]
      const s = so[Math.min(so.length - 1, Math.floor((j * so.length) / n))]
      const keep = !t.el.classList.contains('bt')
      t.el.classList.add('bt')
      const d = document.createElement('i')
      d.style.cssText = 'left:' + (t.x - t.s / 2) + 'px;top:' + (t.y - t.s / 2) + 'px;width:' + t.s + 'px;height:' + t.s + 'px;background:' + t.c + (t.sh ? ';box-shadow:' + t.sh : '')
      host.appendChild(d)
      const k = s.s / t.s || 1
      // 이어받을 때는 이미 움직이던 점이라 기다리지 않고 바로, 처음부터 빠르게 출발한다
      const a = d.animate([{ transform: 'translate(' + (s.x - t.x) + 'px,' + (s.y - t.y) + 'px) scale(' + k + ')', background: s.c, opacity: lens ? 0 : chain ? s.o : 1 },
        { opacity: 1, offset: .2 }, { transform: 'none', background: t.bg || t.c, opacity: keep ? 1 : 0 }],
        chain ? { duration: 700, delay: (j * 3) % 90, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' }
          : { duration: lens ? 1000 : 900, delay: 60 + (lens ? (j * 7) % 240 : j * 9), easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both' })
      const end = () => { if (keep) t.el.classList.remove('bt'); d.remove() }
      a.onfinish = end
      live.current.push({ d, stop: () => { a.cancel(); end() } })
    }
  }, [i, hidden])
  const ctl = { layer, d3: mode !== 'flat', sat: mode === 'sat', fk: cur.fk || 'both', home: i, look: wide, off: hidden || veil }
  return (
    <div ref={rootRef} style={{ '--kc': what?.color || '#FFFFFF' }} className={'read' + (pin ? ' pinning' : '') + (wide ? ' wide' : '') + (hidden ? ' off' : '') + (cur.vis ? ' pics' : '') + (ring ? ' ringon' : '') + (fast ? ' fast' : '') + (atEnd ? ' end' : '')} onWheel={wheel}>
      <div className="paras" aria-live="polite" {...touch}>
        {P.map((p, j) => {
          const d = j - i, o = {}
          const body = words(p.node ?? glueSegs(p.segs).map(([t, k, tail], s) => (k === 'bud' ? <button key={s} className={'bud' + (bop ? ' on' : '')} onClick={e => { if (j !== i || !setBudget) return; e.stopPropagation(); bop ? setBop(null) : openBudget(e.currentTarget) }} aria-expanded={!!bop}>{t}</button> : k && tail ? <span key={s} className="nw"><b className={k}>{t}</b>{tail}</span> : k ? <b key={s} className={k}>{t}</b> : <span key={s}>{t}</span>)), o)
          return (
            <div key={p.id} className={'para' + (d === 0 && !hidden ? ' on' : '')} style={{ '--d': d, '--n': Math.max(1, o.n - 1) }} data-d={Math.max(-2, Math.min(2, d))} onClick={() => d && go(j)} aria-hidden={d !== 0}>
              {body}
              {atEnd && j === P.length - 1 && (
                <div className="endrow" onClick={e => e.stopPropagation()}>
                  <button className="pri" onClick={onPlaces}>다른 자리 보기</button>
                  <button className="sec" onClick={onHome}>처음으로</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {bop && (
        <div className="bpop" style={{ left: bop.x, top: bop.y }} onWheel={e => e.stopPropagation()} role="dialog" aria-label="예산 고르기">
          {[['start', '처음 드는 돈'], ['month', '매달 내는 돈']].map(([key, name]) => (
            <BudgetSlide key={key} name={name} list={BUDGETS[key].map(([v]) => v)} v={budget[key]}
              label={v => budgetName(key, v)} count={v => F.vac.filter(p => fits(p, { ...budget, [key]: v })).length}
              set={v => setBudget({ ...budget, [key]: v })} />
          ))}
        </div>
      )}
      <div ref={lensRef} style={span || undefined} className={'lens' + (free ? ' free' : '') + (moved ? ' moved' : '')} onWheel={e => free && e.stopPropagation()} onPointerMove={e => { if (e.buttons && !moved) setMoved(true) }}>
        <div className="disc">
          <LineMap report={report} bld={bld} radius={300} center={300} shown budget={budget} bare ctl={ctl} pts={F.pts} kc={what?.color}
            active={null} focus={null} onActive={noop} onPick={noop} onMove={noop} />
        </div>
        {/* 넓게 보기 덮개: 가장자리가 구름처럼 일렁이는 흰 막. 바깥에서부터 안으로 스르륵 덮인다 */}
        <i className="veil">{veilImg && <img src={veilImg} alt="" />}</i>
        {pin && (
          <div className="epin" aria-hidden="true"><i /></div>
        )}
        {pin && (
          <div className="pinbar" role="dialog" aria-label="핀 옮기기">
            <span className="pt">지도를 끌어 가운데 원에 새 자리를 맞춰요{TOUCH ? '' : ' · 휠로 확대'}</span>
            <div className="recs">
              {rec.list.length ? rec.list.map((s, k) => (
                <button key={k} className={s.fit ? '' : 'out'} onClick={() => flyTo(s)} disabled={pin.go}>
                  <i>{k + 1}</i>
                  <span><b>{s.dir}쪽 {s.dist}m</b><em>{F.W} {rec.me.riv}→{s.riv}곳 · 가게 {rec.me.sh}→{s.sh}곳{s.fit ? '' : ' · 예산 밖'}</em></span>
                </button>
              )) : <span className="none">200m 안에 여기보다 나은 공실이 없어요</span>}
            </div>
            <b className="at">{!pin.seoul ? '서울 밖이에요' : pin.at ? shortAddr(pin.at.address) : '주소 찾는 중…'}</b>
            <em className="dist">{pin.go ? '새 자리 리포트를 만드는 중…' : pin.d < 5 ? '지금 자리' : '원래 자리에서 ' + (pin.d < 1000 ? pin.d + 'm' : (pin.d / 1000).toFixed(1) + 'km')}</em>
            <span className="pb">
              <button className="ok" onClick={usePin} disabled={!pin.at || !pin.seoul || pin.d < 5 || pin.go || loading}>이 자리로 보기</button>
              <button onClick={() => setPin(null)} disabled={pin.go}>취소</button>
            </span>
          </div>
        )}
        <p className="look">{free ? '끌어서 둘러보기 · 휠로 확대' : TOUCH ? '끌어서 옮기기 · 두 손가락으로 돌리기' : '끌어서 옮기기 · 오른쪽 버튼으로 끌면 ' + (mode === 'flat' ? '돌려요' : '돌리고 기울여요')}</p>
        <div className="ring" role="group" aria-label="지도에 보이는 것">
          {TABS.map(([k, t, a]) => (
            <button key={k} className={'tab' + (layer === k ? ' on' : '')} style={{ '--a': a + 'deg' }} onClick={() => setOver(k === cur.layer ? null : k)}>
              <span>{t || F.W + '·공실'}</span>
            </button>
          ))}
          {MODES.map(([k, t, a]) => (
            <button key={k} className={'tab low' + (mode === k ? ' on' : '')} style={{ '--a': a + 'deg' }} onClick={() => setMode(k)} aria-pressed={mode === k}>
              <span>{t}</span>
            </button>
          ))}
        </div>
        {/* 범례: 지금 층에 보이는 것만 */}
        <ul className="lgd" aria-label="범례">
          <li><i className="me" />내 자리</li>
          {(layer === 'bcol' || layer === 'shops') && <li><i className="vac" />공실</li>}
          {layer === 'bcol' && <><li><i className="same" />같은 업종</li><li><i className="oth" />다른 가게</li></>}
          {layer === 'shops' && <li><i className="all" />모든 가게</li>}
        </ul>
        <p className="src">출처: {layer === 'flow' ? '서울시 생활인구 2026년 10월 · ' : layer === 'bcol' ? '공실 지방행정 인허가 · ' : ''}{mode === 'sat' ? '위성 Esri World Imagery · ' : ''}<span style={{ whiteSpace: 'nowrap' }}>지도 © OpenStreetMap</span></p>
      </div>
      <div className="rvis" aria-hidden={!cur.vis}>
        {P.filter(p => p.pic).map(p => <div key={p.id} className={'pv pv-' + p.vis + (cur.id === p.id ? ' seen' : '')}><div className="in">{p.pic}</div></div>)}
      </div>
      <div className="bridge" ref={br} aria-hidden="true" />
      {/* 조작 버튼은 오른쪽 위 섬(acts) 안에 들어간다 */}
      {(acts ? ring && !hidden : true) && (acts ? c => createPortal(c, acts) : c => c)(
        atEnd ? <EndActs F={F} what={what} loading={loading} onAgain={onAgain} onPlaces={onPlaces} onHome={onHome} /> : <div className="ctrls">
          <button onClick={onBack}>← 다른 자리 고르기</button>
          {!cur.vis && !pin && rec.list.length > 0 && <button className="rec" onClick={startPin}>근처 더 나은 자리 {rec.list.length}곳 ↗</button>}
          {!cur.vis && !pin && <button onClick={startPin}>핀 옮기기 ↗</button>}
          {!cur.vis && <button onClick={toggleWide}>{wide ? '작게 보기 ↙' : '넓게 보기 ↗'}</button>}
          {cur.vis && <button onClick={() => go(P0.length - 1)}>↑ 지도로</button>}
        </div>
      )}
    </div>
  )
}

// 자세히 마지막 문장에서 섬 안에 뜨는 다음 갈 곳. 가장 맞는 업종이 지금 업종과 다르면 그 업종으로 같은 자리를 다시 본다
function EndActs({ F, what, loading, onAgain, onPlaces, onHome }) {
  const top = F.D.recommend?.[0], name = top?.[0], cats = top?.[3]
  const other = name && name !== F.Q.what && !(cats?.length && cats.includes(what?.cat))
  const stop = e => e.stopPropagation()
  return (
    <div className="endacts" onClick={stop} onWheel={stop}>
      <p>끝까지 봤어요. 다음은?</p>
      {other && <button className="pri" disabled={loading} onClick={() => onAgain?.(name, cats)}><i />{loading ? '불러오는 중…' : pp(name, '으로', '로') + ' 다시 보기'}</button>}
      <button onClick={onPlaces}><i />다른 자리 고르기</button>
      <button onClick={onHome}><i />처음으로</button>
    </div>
  )
}

// 예산 한 줄: 단계가 정해진 슬라이더. 끌거나 눈금을 누르면 바뀌고, 위에 값과 빈 가게 수가 바로 보인다
function BudgetSlide({ name, list, v, label, count, set }) {
  const k = Math.max(0, list.indexOf(v)), last = list.length - 1
  return (
    <div className="brow">
      <p className="bhead"><span>{name}</span><b>{label(v)}</b><i>공실 {count(v)}곳</i></p>
      <div className="bslide" style={{ '--p': k / last }}>
        <i className="bfill" />
        <input type="range" min={0} max={last} step={1} value={k} onChange={e => set(list[+e.target.value])} aria-label={name} aria-valuetext={label(v)} />
        <div className="bticks">{list.map((x, j) => (
          <button key={x} className={j === k ? 'on' : j < k ? 'in' : ''} style={{ '--t': j / last }} onClick={() => set(x)} tabIndex={-1}>{label(x)}</button>
        ))}</div>
      </div>
    </div>
  )
}
