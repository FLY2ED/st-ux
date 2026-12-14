// src/v2/sources.js 로 public/sources/index.html(데이터 출처 페이지)을 만든다
// 쓰는 법: cd zari-src && node scripts/build_sources.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { SOURCES, SOURCES_INTRO } from '../src/v2/sources.js'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const items = SOURCES.map(s => `    <li>
      <h2>${esc(s.name)}</h2>
      <p>${esc(s.use)}</p>
      <div class="m">${[
        s.asOf && `<span>기준 ${esc(s.asOf)}</span>`,
        `<span>${esc(s.by)}</span>`,
        ...s.links.map(([t, h]) => `<a href="${esc(h)}" rel="noopener noreferrer">${esc(t)}</a>`),
      ].filter(Boolean).join('')}</div>
    </li>`).join('\n')

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>데이터 출처 · ZARI</title>
<meta name="description" content="ZARI가 쓰는 공공 데이터 목록이에요. 서울시 상권분석서비스, 상가(상권)정보, 지방행정 인허가, 서울 생활인구, 임대동향조사, KOSIS 서비스업조사 등 자료별 쓰임과 기준 시점, 제공처를 정리했어요.">
<link rel="canonical" href="https://st.naldadev.com/zari/sources/">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#0B0D11">
<link rel="icon" href="../favicon.ico" sizes="48x48">
<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="../apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ZARI">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="https://st.naldadev.com/zari/sources/">
<meta property="og:title" content="데이터 출처 · ZARI">
<meta property="og:description" content="ZARI가 쓰는 공공 데이터 목록이에요. 서울시 상권분석서비스, 상가(상권)정보, 지방행정 인허가, 서울 생활인구, 임대동향조사, KOSIS 서비스업조사 등 자료별 쓰임과 기준 시점, 제공처를 정리했어요.">
<meta property="og:image" content="https://st.naldadev.com/zari/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"ZARI","item":"https://st.naldadev.com/zari/"},{"@type":"ListItem","position":2,"name":"데이터 출처","item":"https://st.naldadev.com/zari/sources/"}]}</script>
<style>
  *{box-sizing:border-box}
  html{background:#0B0D11;color:#F2F3F5;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif}
  body{margin:0;padding:48px 24px 96px}
  main{max-width:720px;margin:0 auto}
  .back{display:inline-block;font-size:14px;color:#A3A8B2;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(163,168,178,.45)}
  .back:hover{color:#F2F3F5}
  h1{margin:36px 0 10px;font-size:34px;font-weight:600;letter-spacing:-.02em}
  .lede{margin:0 0 28px;font-size:15px;line-height:1.65;color:#A3A8B2;word-break:keep-all}
  ul{margin:0;padding:0;list-style:none;border-top:1px solid rgba(255,255,255,.1)}
  li{padding:22px 0;border-bottom:1px solid rgba(255,255,255,.1)}
  h2{margin:0;font-size:17px;font-weight:600}
  li p{margin:6px 0 10px;font-size:15px;line-height:1.6;color:#C9CDD4;word-break:keep-all}
  .m{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;line-height:1.5;color:#A3A8B2}
  .m a{color:#E4E7EC;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(228,231,236,.35)}
  .m a:hover{text-decoration-color:currentColor}
  a:focus-visible{outline:1.5px solid #F2F3F5;outline-offset:2px}
</style>
</head>
<body>
<main>
  <a class="back" href="../">ZARI로 돌아가기</a>
  <h1>데이터 출처</h1>
  <p class="lede">${esc(SOURCES_INTRO)}</p>
  <ul>
${items}
  </ul>
</main>
</body>
</html>
`

const out = new URL('../public/sources/', import.meta.url)
mkdirSync(out, { recursive: true })
writeFileSync(new URL('index.html', out), html)
console.log('public/sources/index.html', SOURCES.length, '개')
