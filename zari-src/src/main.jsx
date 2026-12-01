// 기본은 새 화면(v2). 예전 화면은 ?v=1
const v1 = new URLSearchParams(location.search).get('v') === '1'
if (v1) import('./main1.jsx')
else import('./v2/main.jsx')
