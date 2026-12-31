import { IS_COM_DOOR } from '@/lib/siteUrl'

// 2026-12-31 검색 대표가 sunhaengssam.web.app 으로 바뀌어 제목의 «(학교와이파이 막힌경우)»를 뺐다 — 이제 이쪽이 본 이름이다.
//   (그 표시는 2026-10-30 .kr 과 나란히 뜰 때 고르라고 붙인 것) 🔒 tools/check-two-doors.mjs
export const SITE_NAME = '선행쌤'
export const HOME_TITLE = `${SITE_NAME} | 교실에서 쓰라고 만든 교실 놀이·학습 사이트 모음`

// og:title·og:description 은 홈만 갖는다 — 레이아웃에 두면 모든 하위 페이지가 홈 제목을 물려받아
//   구글이 홈·문의를 한 묶음으로 보고 «문의»를 대표로 띄웠다(2026-10-30 사용자 «쌤집이 문의가 젤 먼저 뜬다»).
//   page 의 openGraph 는 레이아웃 것을 통째로 갈아 끼우므로 공통 칸을 여기 둔다. 🔒 tools/check-seo-unique.mjs og:title
export const OG_BASE = { type: 'website' as const, locale: 'ko_KR', url: './', siteName: '선행쌤' }

// 옛 .com 문만 전부 noindex. web.app 은 하위 페이지까지 색인하고(2026-12-31 검색 대표), .kr 은 canonical 로 web.app 을 가리킨다
//   (.kr 에 noindex 를 걸면 canonical 이 넘겨 줄 신호까지 버려진다 — 구글 «중복 URL 통합» 문서).
export const MIRROR_ROBOTS = IS_COM_DOOR ? { index: false, follow: false } : undefined
export const HOME_ROBOTS = IS_COM_DOOR ? { index: false, follow: false } : { index: true, follow: true }
