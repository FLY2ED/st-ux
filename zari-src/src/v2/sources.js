// 이 앱이 쓰는 자료 목록. 첫 화면 '데이터 출처' 창과 public/sources/index.html(scripts/build_sources.mjs로 만듦)이 함께 읽는다.
// 기준 시점은 public/data 파일과 자료 만드는 스크립트에서 확인한 것만 적는다. 확인 못 한 것은 비워 둔다.
export const SOURCES_INTRO = 'ZARI가 화면에 보여 주는 숫자와 지도는 아래 자료로 만들어요. 기준 시점이 적힌 자료는 그때 받은 것이에요.'

export const SOURCES = [
  {
    name: '서울시 상권분석서비스',
    use: '같은 업종 평균 매출과 추세, 지나가는 사람, 사는 사람과 일하는 사람, 상권 점수, 맞는 업종, 뜨는 상권',
    asOf: '매출 2025년 4분기 · 지나가는 사람 2026년 2분기',
    by: '서울 열린데이터광장',
    links: [['상권분석서비스(추정매출-상권)', 'https://data.seoul.go.kr/dataList/OA-15572/S/1/datasetView.do']],
  },
  {
    name: '소상공인시장진흥공단 상가(상권)정보',
    use: '첫 화면 점 고리와 서울 가게 수, 걸어서 5분 안 같은 업종 가게, 지도 위 가게 점',
    asOf: '2026년 6월',
    by: '공공데이터포털',
    links: [['상가(상권)정보', 'https://www.data.go.kr/data/15083033/fileData.do']],
  },
  {
    name: '지방행정 인허가 이력',
    use: '같은 업종 가게가 1·3·5년 뒤에도 문을 열고 있는 비율, 문 연 지 몇 년 됐는지, 최근 문 닫은 가게가 있던 건물(공실 표시)',
    asOf: '2026년 11월',
    by: '행정안전부 지방행정 인허가 데이터',
    links: [['지방행정 인허가 데이터개방', 'https://www.localdata.go.kr']],
  },
  {
    name: '서울 생활인구 (내국인, 250m 칸)',
    use: '리포트 지도의 생활인구 층과 24시간 시계 (평일 시간대 평균)',
    asOf: '2026년 10월 평일',
    by: '서울 열린데이터광장',
    links: [['[내국인] 서울 생활인구(250m)', 'https://data.seoul.go.kr/dataList/OA-22784/F/1/datasetView.do']],
  },
  {
    name: '상업용부동산 임대동향조사',
    use: '가장 가까운 조사 상권의 1층 임대료와 공실률, 공실 월세',
    asOf: '2026년 3분기',
    by: '한국부동산원 R-ONE',
    links: [['R-ONE 부동산통계', 'https://www.reb.or.kr/r-one/']],
  },
  {
    name: '서울시 상가임대차 실태조사',
    use: '처음 드는 돈(보증금, 시설투자비)과 관리비, 권리금',
    asOf: '2023년',
    by: '서울특별시',
    links: [],
  },
  {
    name: '서비스업조사',
    use: '매출에서 인건비, 임대료, 재료비 같은 비용이 차지하는 비율 (남는 돈 계산)',
    asOf: '2024년',
    by: '통계청 KOSIS',
    links: [['KOSIS 서비스업조사 (DT_3KB9001)', 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_3KB9001']],
  },
  {
    name: '근로소득 연말정산 신고현황 (시·군·구별, 주소지)',
    use: '이 구에 사는 직장인 월 급여와 서울 구 평균',
    asOf: '2024년 귀속',
    by: '국세청 국세통계',
    links: [['국세통계포털', 'https://tasis.nts.go.kr']],
  },
  {
    name: '공공 임대 모집 공고',
    use: '자리 근처 공공 임대 가게의 공고 조건 (노원 청년가게, SH 임대상가). 모두 마감된 공고이고, 지금 비어 있는지는 확인하지 않았어요',
    asOf: '2026년 11월 21일에 옮김',
    by: '노원구, SH 서울주택도시공사',
    links: [['SH 서울주택도시공사', 'https://www.i-sh.co.kr']],
  },
  {
    name: 'Overture Maps 건물',
    use: '지도 위 건물 모양과 높이, 건물마다 칠한 색',
    by: 'Overture Maps Foundation',
    links: [['overturemaps.org', 'https://overturemaps.org']],
  },
  {
    name: 'OpenStreetMap',
    use: '지도 바탕(길, 물, 땅), 가까운 역, 역·학교·버스 정류장 층',
    by: 'OpenStreetMap 기여자 · 지도 조각 OpenFreeMap',
    links: [['OpenStreetMap 저작권', 'https://www.openstreetmap.org/copyright'], ['OpenFreeMap', 'https://openfreemap.org']],
  },
  {
    name: 'Esri World Imagery',
    use: '리포트 지도의 위성 사진 보기',
    by: 'Esri',
    links: [['World Imagery', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9']],
  },
  {
    name: 'Photon',
    use: '주소와 역 이름 찾기, 지도에서 옮긴 자리의 주소',
    by: 'komoot · OpenStreetMap 자료',
    links: [['photon.komoot.io', 'https://photon.komoot.io']],
  },
]
