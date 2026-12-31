/**
 * 이 빌드가 어느 문으로 나가는가 · 검색에는 어느 주소를 내보내는가.
 *
 * 선행쌤은 문이 셋이다 — ssamzip.kr · sunhaengssam.web.app · 옛 ssamzip.com.
 * 학교 망이 ssamzip.com(2026-10-26)에 이어 ssamzip.kr 도 막는 곳이 있어(DNS 127.0.0.1)
 * 검색에서 1등으로 떠도 교실에서는 안 열린다.
 *
 * 2026-12-31 사용자 «학교망에 안 막히는 web.app 이 노출되는 게 더 좋아»
 *   → 검색 대표 주소(SEARCH_URL) = sunhaengssam.web.app.
 *   · web.app 빌드: 모든 페이지 색인 · 자기 주소 canonical · 전체 sitemap
 *   · .kr 빌드: 사람에겐 그대로 · canonical 만 web.app 같은 길을 가리킨다(이미 쌓인 검색 신호를 넘긴다 · 주소 넘김(301)은 안 한다)
 *   · .com 빌드: 지금처럼 전부 noindex(.kr 글자 0)
 *   되돌리려면 SEARCH_URL 을 'https://ssamzip.kr' 로 바꾸고 tools/check-two-doors.mjs 의 SEARCH 도 같이 바꾼다.
 */
export const SEARCH_URL = 'https://sunhaengssam.web.app'

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ssamzip.kr').replace(/\/$/, '')

/** 검색 대표 주소로 나가는 빌드인가(sunhaengssam.web.app). */
export const IS_SEARCH_SITE = SITE_URL === SEARCH_URL

/** 옛 주소 ssamzip.com 문인가 — 사람에겐 사이트를 그대로 보여 주되 검색엔진엔 전부 noindex.
 *  🚫 .kr 을 가리키는 글자가 하나도 없어야 한다(학교 필터가 .com 을 게임으로 묶었다 — 사용자 11-03). 🔒 tools/check-two-doors.mjs(.com 모드) */
export const IS_COM_DOOR = process.env.NEXT_PUBLIC_COM_DOOR === '1'   // tools/deploy-com.sh 가 켠다(주소 글자를 비교하면 본 빌드에 .com 글자가 남는다)

/** canonical·og:url·구조화 데이터가 가리키는 주소 — .com 문만 자기 주소, 나머지는 검색 대표 주소 */
export const CANONICAL_URL = IS_COM_DOOR ? SITE_URL : SEARCH_URL
