// 게임 ↔ 수업 도구 나누기 — 순수 함수(시험이 바로 부른다). 2026-10-24 사용자 «수업도구는 게임 사이트 옆으로 정식 종목으로 빼자».
//   수업 도구 쪽(/tools) = «수업 도구» 꼬리표가 붙은 사이트 전부. 선생님 책상 프로그램(teacherTools)은 /teacher(2026-11-04).
//   게임 쪽(홈) = 나머지 + 게임이기도 한 수업 도구(다른 «종류» 꼬리표가 하나라도 있으면 양쪽에 다 선다).
//   새 수업 도구를 올릴 땐 projects.ts 에 꼬리표만 붙이면 된다 — 따로 옮기지 않는다.
//   계기교육(독도의 날 등 그날 수업)은 통째로 수업 도구 쪽으로 옮긴다 — 게임 쪽엔 안 선다(2026-10-24 «계기 교육도 수업도구 쪽으로 옮기자»).
import { SITE_KINDS, SITE_SUBJECTS, type LearningSite, type TeacherTool } from '../data/projects'

export const TOOL_TAG = '수업 보조 도구'   // 2026-10-24 «수업 도구» → «보조 도구»(정규 교과용으로 읽히지 않게) · 10-25 «수업 보조 도구로»
export const OCCASION_TAG = '계기교육'
// 게임 쪽에도 서게 하는 «게임 종류». 공부·연습·만들기는 게임이 아니다 — 수업 도구 꼬리표가 붙으면 도구 쪽에만
// (2026-10-24 사용자 «게임과 수업 도구는 중복 제거하는 게 낫나» → 연습·만들기 도구 8곳을 게임 쪽에서 뺐다).
const NOT_GAME_KINDS = new Set<string>([TOOL_TAG, '공부·연습', '만들기'])
const OTHER_KINDS = new Set<string>(SITE_KINDS.filter((k) => !NOT_GAME_KINDS.has(k)))
// 위 규칙의 예외 — 연습뿐이어도·계기교육이어도 양쪽에 다 선다(2026-10-25 «메쓰스탭은 양쪽에 같이» · 11-01 다정섬 «교실 놀이 쪽에도 보이게»)
const ALSO_GAME = new Set<string>(['mathstep', 'dajeong-postman'])

export const isOccasion = (s: Pick<LearningSite, 'tags'>) => s.tags.includes(OCCASION_TAG)
export const isClassTool = (s: Pick<LearningSite, 'tags'>) => s.tags.includes(TOOL_TAG) || isOccasion(s)
/** 게임 쪽에 안 서는 곳 — 계기교육 · 게임 종류 꼬리표가 없는 수업 도구(뽑기ON·또박이·코드스쿨 등) */
export const isToolOnly = (s: Pick<LearningSite, 'tags'> & { slug?: string }) =>
  !ALSO_GAME.has(s.slug ?? '') && (isOccasion(s) || (s.tags.includes(TOOL_TAG) && !s.tags.some((t) => OTHER_KINDS.has(t))))
export const gameSites = <T extends Pick<LearningSite, 'tags'> & { slug?: string }>(list: T[]) => list.filter((s) => !isToolOnly(s))
export const classToolSites = <T extends Pick<LearningSite, 'tags'>>(list: T[]) => list.filter(isClassTool)
/** 홈 «종류» 칩 — 수업 도구는 따로 칸이 생겼으니 뺀다 */
export const GAME_KINDS = SITE_KINDS.filter((k) => k !== TOOL_TAG)
/** 홈 «과목» 칩 — 계기교육도 옮겼으니 뺀다 */
export const GAME_SUBJECTS = SITE_SUBJECTS.filter((k) => k !== OCCASION_TAG)
/** 홈 맨 위 인기 순위 = 게임·수업 도구 통합(2026-10-24 사용자 «인기 순위는 그대로 통합으로») — 게임 쪽에서 뺀 도구도 순위엔 선다 */
export const rankingSites = <T extends Pick<LearningSite, 'tags'>>(list: T[]) => list

/** 수업 보조 도구 판 순서 — 새로 올린 것이 맨 위(게임 목록과 같은 규칙). 2026-11-10 사용자 «신규 도구가 왜 맨 밑으로 가니 맨위로 와야지»
 *  (조회수 순이면 갓 올린 도구는 늘 0 이라 맨 밑) · 시험 tests/tools-order.test.ts */
export function toolBoardOrder<T extends { slug: string; added: string; tags: string[] }>(all: T[]) {
  const byNew = (l: T[]) => [...l].sort((a, b) => b.added.localeCompare(a.added))
  const tools = classToolSites(all as never) as unknown as T[]
  return { sites: byNew(tools.filter((s) => !isOccasion(s as never))), occasions: byNew(tools.filter((s) => isOccasion(s as never))) }
}

/** 찾기 — 띄어쓰기·대소문자 무시 */
const norm = (t: string) => t.toLowerCase().replace(/\s+/g, '')
type Findable = Pick<LearningSite, 'name' | 'tagline' | 'subject' | 'tags'>
/** 이름·한 줄 소개·과목·꼬리표에서 찾는다(빈 말이면 전부) */
export function findSites<T extends Findable>(list: T[], q: string): T[] {
  const k = norm(q)
  if (!k) return list
  return list.filter((s) => norm(`${s.name}${s.tagline}${s.subject}${s.tags.join('')}`).includes(k))
}
/** 교실 놀이 탭 찾기 칸이 다른 세 탭도 뒤진다 — 2026-11-30 사용자 «교실놀이에서 검색하면 수업보조도구 선생님 도구 출시전 모두 검색되게».
 *  찾는 말이 없으면 셋 다 빈 목록(평소 화면은 그대로). 교실 놀이 쪽에 이미 서는 도구는 다시 안 보인다. 시험 tests/catalog-search.test.ts */
export function findElsewhere<S extends Findable & { slug: string; added: string }, P extends Findable & { slug: string }>(
  q: string,
  all: { sites: S[]; teacher: TeacherTool[]; preview: P[] },
): { tools: S[]; teacher: TeacherTool[]; preview: P[] } {
  const k = norm(q)
  if (!k) return { tools: [], teacher: [], preview: [] }
  const inGames = new Set(gameSites(all.sites).map((s) => s.slug))
  const tools = findSites(classToolSites(all.sites), q)
    .filter((s) => !inGames.has(s.slug))
    .sort((a, b) => b.added.localeCompare(a.added))
  const teacher = all.teacher.filter((t) => norm(`${t.name}${t.tagline}${t.platform}`).includes(k))
  return { tools, teacher, preview: findSites(all.preview, q) }
}
