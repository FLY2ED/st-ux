import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { SOURCES, SOURCES_INTRO } from './sources.js'

// 데이터 출처 창: Esc·바깥 누르기·닫기로 닫고, 닫히면 연 단추로 포커스를 돌려준다
export default function Sources({ onClose, back }) {
  const box = useRef(null), shut = useRef(null)
  useEffect(() => {
    const prev = back?.current
    shut.current?.focus()
    return () => prev?.focus()
  }, [])
  const key = e => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
    if (e.key !== 'Tab') return
    // 창 안에서만 돈다
    const f = [...box.current.querySelectorAll('a[href],button')]
    if (!f.length) return
    const a = f[0], z = f[f.length - 1]
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
  }
  return createPortal(
    <div className="srcm" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }} onKeyDown={key} onWheel={e => e.stopPropagation()}>
      <div className="srcm-box" ref={box} role="dialog" aria-modal="true" aria-labelledby="srcm-t">
        <div className="srcm-head">
          <h2 id="srcm-t">데이터 출처</h2>
          <button ref={shut} className="srcm-x" onClick={onClose}>닫기</button>
        </div>
        <div className="srcm-body">
          <p className="srcm-lede">{SOURCES_INTRO}</p>
          <ul>
            {SOURCES.map(s => (
              <li key={s.name}>
                <b>{s.name}</b>
                <p>{s.use}</p>
                <small>
                  {s.asOf && <span>기준 {s.asOf}</span>}
                  <span>{s.by}</span>
                  {s.links.map(([t, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer">{t}</a>)}
                </small>
              </li>
            ))}
          </ul>
        </div>
        <a className="srcm-page" href="./sources/">페이지로 보기</a>
      </div>
    </div>,
    document.body,
  )
}
