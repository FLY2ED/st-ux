// 리포트 안 지도 보기: 리포트 원 지도(LineMap 렌즈)를 그대로 띄우고, 층·보기는 바깥 화면이 postMessage로 정한다
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import './v2.css'
import LineMap from '../LineMap.jsx'
import { useZari, strip, PRESETS } from './data.js'
import { kindOf } from './Pick.jsx'

const KN = { bakery: '빵/도넛', snack: '김밥/만두/분식', cafe: '카페', noodle: '국수/칼국수', chinese: '중국집', chicken: '치킨', bbq: '돼지고기 구이/찜', salon: '미용실' }
const u = new URLSearchParams(location.search)
const what = kindOf(KN[u.get('k')] || '카페') || kindOf('카페')
const lon = +u.get('lon'), lat = +u.get('lat'), a = u.get('a') || ''
const place = lon && lat ? { address: '서울 ' + a, near: a, dong: '', lon, lat } : strip(PRESETS[0])
const noop = () => {}
const BUD = { start: 10000, month: 300 }

function App() {
  const Z = useZari(place, what.cat)
  const [c, setC] = useState({ layer: u.get('l') || 'bcol', mode: u.get('m') || 'flat' })
  // 입체·위성으로 바꾸면 건물과 사진을 받는 동안 몇 초 걸려서, 다 그릴 때까지 불러오는 중이라고 알린다
  const [busy, setBusy] = useState('')
  const prev = useRef(c.mode)
  useEffect(() => {
    const on = e => { if (e.source === parent && e.data && e.data.zariMap) setC(x => ({ ...x, ...e.data.zariMap })) }
    const key = e => { if (e.key === 'Escape' && parent !== window) parent.postMessage({ zariMapClose: true }, '*') }
    addEventListener('message', on); addEventListener('keydown', key)
    return () => { removeEventListener('message', on); removeEventListener('keydown', key) }
  }, [])
  useEffect(() => { if (Z.ready && parent !== window) parent.postMessage({ zariMapReady: true }, '*') }, [Z.ready])
  useEffect(() => {
    if (!Z.ready || prev.current === c.mode) return
    prev.current = c.mode
    setBusy(c.mode === 'sat' ? '위성 사진을 불러오는 중' : c.mode === '3d' ? '입체 건물을 불러오는 중' : '평면 지도로 바꾸는 중')
    let done = false
    const end = () => { if (!done) { done = true; setBusy('') } }
    const t = setTimeout(() => { const m = window.__map; if (!m) return end(); m.once('idle', end) }, 300)
    const cap = setTimeout(end, 20000)
    return () => { clearTimeout(t); clearTimeout(cap) }
  }, [c.mode, Z.ready])
  // 지도 보기에선 어느 층에서든 휠로 확대
  useEffect(() => { const t = setTimeout(() => window.__map?.scrollZoom.enable(), 120); return () => clearTimeout(t) }, [c, Z.ready])
  // 역·학교 층에서도 위성 버튼이 위성 사진을 켜게 (원 지도는 이 층에서 위성을 끔)
  useEffect(() => {
    if (!Z.ready) return
    const t = setTimeout(() => {
      const m = window.__map; if (!m?.getLayer('sat')) return
      // 역·학교 표시가 위성에 덮이지 않게 이 층에선 위성을 건물 아래로 내린다
      if (c.layer === 'place') { m.moveLayer('sat', 'building'); m.setPaintProperty('sat', 'raster-opacity', c.mode === 'sat' ? 1 : 0) }
      else if (m.getLayer('radius-fill')) m.moveLayer('sat', 'radius-fill')
    }, 150)
    return () => clearTimeout(t)
  }, [c, Z.ready])
  if (!Z.ready) return <p className="mg-ld">지도를 불러오는 중</p>
  const ctl = { layer: c.layer, d3: c.mode !== 'flat', sat: c.mode === 'sat', fk: 'both', home: 0, look: true, off: false, free: true }
  return (
    <div className="mg">
      <LineMap report={Z.report} bld={Z.bld} radius={300} center={300} shown budget={BUD} bare ctl={ctl} pts={[]} kc={what.color}
        active={null} focus={null} onActive={noop} onPick={noop} onMove={noop} />
      {busy && <p className="mg-busy" role="status"><i />{busy}</p>}
    </div>
  )
}

const css = document.createElement('style')
css.textContent = 'html,body{background:#08090B!important;overflow:hidden}#root,.mg{position:fixed;inset:0}.mg{--ink:#08090B}.mg-ld{position:fixed;inset:0;display:grid;place-items:center;margin:0;color:#A3A8B2;font:500 15px/1.4 Pretendard,sans-serif}.maplibregl-ctrl-attrib{display:none}.mg-busy{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:10px;margin:0;padding:10px 16px;border-radius:999px;background:rgba(8,9,11,.82);color:#fff;font:500 14px/1.2 Pretendard,sans-serif;pointer-events:none}.mg-busy i{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;animation:mgspin .8s linear infinite}@keyframes mgspin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.mg-busy i{animation:none}}'
document.head.append(css)
createRoot(document.getElementById('root')).render(<App />)
