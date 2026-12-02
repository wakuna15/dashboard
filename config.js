/*
 * 소피의 대시보드 설정.
 *
 * 1) modules 목록이 처음 화면 순서예요. 위에서부터 나와요.
 *      on: true  → 보여요 / on: false → 숨겨요
 *      size: 'half' → 반 칸 / 'full' → 한 줄 전체
 * 2) 날씨 기본 지역은 weather 의 settings 예요.
 *      placeA, placeB: valletta, sliema, stjulians, mdina, seoul, gangnam, incheon, busan, jeju
 * 3) 이미 이 브라우저에서 대시보드를 연 적이 있으면, 화면에서 바꾼 배치가 우선이에요.
 *    이 파일의 배치를 다시 적용하려면 version 숫자를 1 올리세요.
 *    (일정·체크·표 내용은 지워지지 않아요. 내용까지 지우려면 설정 화면의 '모두 지우기'를 쓰세요.)
 */
window.DASHBOARD_CONFIG = {
  version: 1,
  title: '소피의 대시보드 · 몰타와 서울',
  siteName: '소피',
  tagline: '몰타 · 서울',
  profile: { name: '소피', role: '몰타 · 서울' },

  modules: [
    { id: 'summary', on: true, size: 'full' },
    { id: 'advice', on: true, size: 'full' },
    { id: 'weather', on: true, size: 'full', settings: { placeA: 'valletta', placeB: 'seoul' } },
    { id: 'routine', on: true, size: 'half' },
    { id: 'news', on: true, size: 'half' },
    { id: 'calendar', on: true, size: 'half' },
    { id: 'schedule', on: true, size: 'half' },
    { id: 'braindump', on: true, size: 'full' },
    { id: 'projects', on: true, size: 'full' },
    { id: 'auction', on: true, size: 'full' },
    { id: 'bot-jani', on: true, size: 'half' },
    { id: 'bot-auction', on: true, size: 'half' },
    { id: 'bot-english', on: true, size: 'half' },
    { id: 'bot-stocks', on: true, size: 'half' },
    { id: 'bot-food', on: true, size: 'half' },
    { id: 'bot-malta', on: true, size: 'half' },
    { id: 'bot-realty', on: true, size: 'half' },
    { id: 'bot-travel', on: true, size: 'half' },
    { id: 'bot-blog', on: true, size: 'half' },
    { id: 'bot-korea', on: true, size: 'half' },
    { id: 'bot-shorts', on: true, size: 'half' }
  ]
};
