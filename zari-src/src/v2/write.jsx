import { Children, Fragment, cloneElement, isValidElement } from 'react'

// 글을 낱말 단위로 쪼개 --w(순서)를 단다. CSS가 흐릿한 낱말을 차례로 또렷하게 띄운다 (줄바꿈은 그대로)
// out을 주면 out.n에 낱말 수를 적는다
const CLAUSE = 12
export function words(children, out) {
  let n = 0, N = 0
  const count = c => Children.forEach(c, ch => {
    if (typeof ch === 'string' || typeof ch === 'number') N += String(ch).split(/\s+/).filter(Boolean).length
    else if (isValidElement(ch)) count(ch.props.children)
  })
  count(children)
  // 줄은 쉼표·마침표로 끊긴 말토막 사이에서 바뀌는 게 자연스럽다.
  // 짧은 말토막(한 줄에 들어가는 길이)은 안쪽 띄어쓰기를 붙여 통째로 다음 줄로 넘기고, 긴 말토막도 끝 낱말 하나만 남지 않게 한다
  const toks = []
  const scan = c => Children.forEach(c, ch => {
    if (typeof ch === 'string' || typeof ch === 'number') String(ch).split(/\s+/).filter(Boolean).forEach(w => toks.push(w))
    else if (isValidElement(ch)) {
      // 예산 버튼처럼 값을 담은 칸은 앞 낱말(예산)과 떨어지지 않게
      if (/\bbud\b/.test(ch.props.className || '')) glue.add(toks.length)
      const s = toks.length
      scan(ch.props.children)
      // 굵게 묶인 짧은 말("카페 수는 중간보다 적지만")은 한 덩어리로 넘긴다
      if (toks.length - s > 1 && toks.slice(s).join('').length <= CLAUSE) for (let j = s + 1; j < toks.length; j++) glue.add(j)
    }
  })
  const glue = new Set()
  scan(children)
  for (let a = 0; a < toks.length;) {
    let b = a
    while (b < toks.length - 1 && !/[,.!?]$/.test(toks[b])) b++
    const len = toks.slice(a, b + 1).join('').length
    if (len <= CLAUSE) for (let j = a + 1; j <= b; j++) glue.add(j)
    else if (b > a && toks[b].length <= 4) glue.add(b)
    a = b + 1
  }
  // 문장이 끝나면 줄을 바꾸므로, 그 뒤 공백을 붙이면 새 줄 맨 앞에 빈칸이 남는다
  for (const j of [...glue]) if (j > 0 && /[.!?]$/.test(toks[j - 1])) glue.delete(j)
  const walk = c => Children.map(c, ch => {
    if (typeof ch === 'string' || typeof ch === 'number') {
      // 문장이 끝나는 낱말 뒤엔 줄을 바꿔 한 문장씩 읽히게 한다
      // "백반/한정식"처럼 빗금 뒤에서 끊기지 않게 단어 잇기 문자(U+2060)를 넣는다
      return String(ch).split(/(\s+)/).map((w, i) => (!w ? w : /^\s+$/.test(w) ? (glue.has(n) ? '\u00A0' : w) : /[.!?]$/.test(w) && n < N - 1
        ? <Fragment key={i}><span className="wd" style={{ '--w': n++ }}>{w.replace(/\//g, '/\u2060')}</span><i className="sb" /></Fragment>
        : <span key={i} className="wd" style={{ '--w': n++ }}>{w.replace(/\//g, '/\u2060')}</span>))
    }
    if (isValidElement(ch)) return ch.type === Fragment ? walk(ch.props.children) : cloneElement(ch, {}, walk(ch.props.children))
    return ch
  })
  const r = walk(children)
  if (out) out.n = n
  return r
}
