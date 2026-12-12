// 문장에 쓰는 숫자: 지금 화면 Report와 같은 계산(useStats · plan · 예산 맞춤)
import { useMemo } from 'react'
import { DEMO } from '../demo.js'
import { useStats, plan, fits, BUDGETS } from '../Report.jsx'
import { shortAddr } from '../LineMap.jsx'
import { pp, fmt } from './data.js'

const pct = v => (v * 100).toFixed(1) + '%'
const LV = ['적은 편', '보통', '높은 편']
// 근처 빈 가게 견주기: 100m 안 같은 업종 수와 모든 가게 수(지나가는 사람 대신)
const AR = 100
const DIRS = ['동', '북동', '북', '북서', '서', '남서', '남', '남동']
function alts(R, bld) {
  const Q = R.query, kx = 111320 * Math.cos((Q.lat * Math.PI) / 180), ky = 110540
  const at = (x, y) => {
    const riv = R.competitors.filter(c => Math.hypot(c.x - x, c.y - y) <= AR).length
    const sh = R.shops.filter(s => s[2] !== Q.cat && Math.hypot(s[0] - x, s[1] - y) <= AR).length
    // 같은 업종 1곳(나 포함)이 나눠 갖는 주변 가게 수
    return { riv, sh, v: sh / (riv + 1) }
  }
  const cen = g => { const r = (g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0]).slice(0, -1); return [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length] }
  // 가게 자료가 300m까지라 100m 원이 그 안에 들도록 200m 안 빈 가게만
  const spots = (bld?.features || []).filter(f => f.properties.empty === 1 && !f.properties.tgt && f.properties.dist <= 200).map(f => {
    const [lon, lat] = cen(f.geometry), x = (lon - Q.lon) * kx, y = (lat - Q.lat) * ky
    return { x, y, dist: f.properties.dist, dir: DIRS[Math.round(Math.atan2(y, x) / (Math.PI / 4) + 8) % 8], ...at(x, y) }
  })
  return { me: { x: 0, y: 0, dist: 0, me: true, ...at(0, 0) }, spots, rivals: R.competitors.map(c => [c.x, c.y]) }
}

// 근처 더 나은 자리: 200m 안 빈 가게 중 같은 업종이 더 적고 주변 가게 수 비율(v)이 지금의 85% 이상이거나, v가 지금보다 뚜렷이 많은 곳. 예산 안인 곳 먼저
export function picks(R, bld, budget) {
  if (!R || !bld) return { me: null, list: [] }
  const Q = R.query, kx = 111320 * Math.cos((Q.lat * Math.PI) / 180), ky = 110540
  const A = alts(R, bld)
  const props = (bld.features || []).filter(f => f.properties.empty === 1 && !f.properties.tgt && f.properties.dist <= 200)
  const all = A.spots.map((s, k) => ({ ...s, lon: Q.lon + s.x / kx, lat: Q.lat + s.y / ky, fit: fits(props[k].properties, budget), cost: props[k].properties.cost }))
    .filter(s => s.dist >= 20 && ((s.riv < A.me.riv && s.v >= A.me.v * .85) || (s.v > A.me.v * 1.1 && s.riv <= A.me.riv)))
    .sort((a, b) => b.fit - a.fit || b.v - a.v)
  const list = []
  for (const s of all) { if (list.length >= 3) break; if (!list.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 40)) list.push(s) }
  return { me: A.me, list }
}

export function useFacts({ report: R, bld, what, budget }) {
  const S = useStats(R, 300)
  return useMemo(() => {
    const Q = R.query, C = R.compare, D = DEMO
    const W = what.t
    const vac = bld ? bld.features.map(f => f.properties).filter(p => p.empty === 1 && !p.tgt && p.dist <= 300) : []
    const fit = vac.filter(p => fits(p, budget))
    const near = [...S.near].sort((a, b) => a.dist - b.dist)
    const P = plan()
    const crowd = (100 - C.topPct + (100 - C.sharePct)) / 2
    const level = crowd >= 70 ? 2 : crowd >= 40 ? 1 : 0
    // 공공 모집 공고(1.5km 안): 같은 자리는 한 점으로, "청년가게 3·4호점"처럼
    const L = D.real?.listings
    const items = L?.items || []
    const closed = items.filter(x => x.until && x.until < L.asOf)
    const only = [...new Set(items.map(x => x.only).filter(Boolean))]
    const groups = new Map()
    for (const x of items) if (x.lon && x.lat) { const k = x.lon.toFixed(4) + ',' + x.lat.toFixed(4); groups.set(k, [...(groups.get(k) || []), x]) }
    const pts = [...groups.values()].map(g => {
      const nm = g[0].name.replace(/^\S+구?\s+(?=청년)/, '').replace(/^노원\s+/, '')
      const nos = g.map(x => x.name.match(/(\d+)호점/)?.[1]).filter(Boolean)
      return { lon: g[0].lon, lat: g[0].lat, t: nos.length > 1 ? nm.replace(/\d+호점/, nos.join('·') + '호점') : nm }
    })
    const kind = items.length && items.every(x => /청년가게/.test(x.name)) ? '청년가게 공고' : '공공 상가 공고'
    return { B: budget, alt: alts(R, bld), Q, C, D, S, W, vac, fit, near, P, level, LV: LV[level], items, closed, only, pts, kind, addr: shortAddr(Q.address), pct, fmt, vacOk: !D.sales.none && D.sales.vac >= 5 }
  }, [R, bld, what, budget, S])
}

// 예산 칩 글: 처음 드는 돈 · 매달 내는 돈 ("1억 · 월 300만")
export const budgetName = (k, v) => (BUDGETS[k].find(b => b[0] === v)?.[1] ?? fmt(v) + '만 원').replace(/ 원$/, '')
export const budgetLabel = b => (b ? budgetName('start', b.start) + ' · 월 ' + budgetName('month', b.month) : '')

// 왼쪽 문장들. 조각: [글, 'k'(진하게) | 'o'(공실 주황) | undefined(회색)]
// 문장마다 원 지도에 보일 것: layer(층) · fk(밝힐 건물)
export function paras(F) {
  const { W, S, C, D, near, vac, fit, P, items, closed, only, kind } = F
  const out = []
  out.push({ id: 'sum', layer: 'bcol', fk: 'both', segs: [
    [F.addr, 'k'], ['에 ' + pp(W, '을', '를') + ' 차리면, 걸어서 5분 안에 '], [pp(W, '이', '가') + '\u00a0' + S.count + '곳', 'k'], [' 있어요. '],
    ['공실은 ' + vac.length + '곳', 'o'], [', 그중 '], [fit.length + '곳', 'k'], ['이 예산 '], [budgetLabel(F.B), 'bud'], [' 안', 'k'], ['이에요.'],
  ] })
  out.push({ id: 'comp', layer: 'bcol', fk: 'cafe', segs: [
    ['걸어서 5분 안 가게 ' + fmt(S.total) + '곳 중 '], [pp(W, '은', '는') + '\u00a0' + S.count + '곳, ' + F.pct(S.share), 'k'], ['이에요. 서울 평균 ' + F.pct(C.seoulShare) + '보다 '],
    [S.share > C.seoulShare ? '많아요' : '적어요', 'k'], ['. '],
    ...(near[0] ? [['가장 가까운 ' + pp(W, '은', '는') + ' '], [near[0].dist + 'm', 'k'], ['\u00a0거리에 있어요.']] : []),
  ] })
  if (!D.sales.none) out.push({ id: 'sales', layer: 'flow', segs: [
    ['주변 ' + W + ' 1곳의 한 달 '], ['매출', 'k'], ['은 평균 '], [fmt(D.sales.month) + '만 원', 'k'], ['이에요(비용을 빼기 전 금액). 서울 평균 ' + fmt(D.sales.seoul) + '만 원보다 '],
    [D.sales.month >= D.sales.seoul ? '많고' : '적고', 'k'],
    ...(F.vacOk ? [[', 방학이 낀 1·3분기엔 '], [D.sales.vac + '%쯤 줄어요', 'k'], ['.']] : [[', 하루 유동인구는 '], [fmt(D.flow.day) + '명', 'k'], ['이에요.']]),
  ] })
  else out.push({ id: 'sales', layer: 'flow', segs: [['이 업종은 서울시 매출 자료가 없어요. 대신 하루 유동인구는 '], [fmt(D.flow.day) + '명', 'k'], ['이에요.']] })
  const T = S.top
  if (T.length) out.push({ id: 'mix', layer: 'shops', segs: [
    ['이 근처에 가장 많은 건 '], [T[0][0] + '\u00a0' + T[0][1] + '곳', 'k'], ['. 그다음이 '],
    ...T.slice(1, 4).flatMap(([c, n], j) => [[c + '\u00a0' + n + '곳', c === F.Q.what ? 'k' : undefined], [j < Math.min(2, T.length - 2) ? ', ' : '']]),
    ['이에요.'],
  ] })
  const eok = v => (v >= 10000 ? (v / 10000).toFixed(1).replace(/\.0$/, '') + '억 원' : fmt(Math.round(v / 100) * 100) + '만 원')
  out.push({ id: 'cost', layer: 'bcol', fk: 'empty', segs: [
    ['10평 기준 처음 드는 돈은 '], [eok(P.total), 'k'], ['. '],
    ...(P.K && P.profit > 0 ? [['하루 110명이 온다고 치면 재료비·월세·인건비를 빼고 매달 '], [fmt(P.profit) + '만 원', 'k'], ['쯤 남아요. '], [P.payback + '개월', 'k'], ['이면 보증금 말고 처음 든 돈을 되찾아요.']]
      : P.K ? [['하루 110명이 온다고 치면 재료비·월세·인건비를 빼고 '], ['남는 돈이 없어요', 'k'], ['.']]
      : [['월세는 약 '], [fmt(Math.round(P.C0.rent * 33)) + '만 원', 'k'], ['이에요.']]),
  ] })
  if (items.length) out.push({ id: 'list', layer: 'list', segs: [
    ['1.5km 안에 ' + kind + ' '], [items.length + '곳', 'k'], ['이 있었지만 '],
    ...(closed.length === items.length ? [['모두 마감됐고', 'k']] : [['그중 ' + (items.length - closed.length) + '곳은 아직 받고 있고', 'k']]),
    ...(only.length ? [[', '], [only[0].replace(/\s*제외$/, '') + '는 받지 않아요', 'k'], ['.']] : [['요.']]),
  ] })
  else out.push({ id: 'list', layer: 'list', segs: [['1.5km 안에 올라온 '], ['공공 상가 공고는 없어요', 'k'], ['.']] })
  return out
}
