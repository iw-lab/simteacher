// 게임 ↔ 수업 도구 나누기 — 순수 함수(시험이 바로 부른다). 2026-10-24 사용자 «수업도구는 게임 사이트 옆으로 정식 종목으로 빼자».
//   수업 도구 쪽(/tools) = «수업 도구» 꼬리표가 붙은 사이트 전부. 선생님 책상 프로그램(teacherTools)은 /teacher(2026-11-04).
//   게임 쪽(홈) = 나머지 + 게임이기도 한 수업 도구(다른 «종류» 꼬리표가 하나라도 있으면 양쪽에 다 선다).
//   새 수업 도구를 올릴 땐 projects.ts 에 꼬리표만 붙이면 된다 — 따로 옮기지 않는다.
//   계기교육(독도의 날 등 그날 수업)은 통째로 수업 도구 쪽으로 옮긴다 — 게임 쪽엔 안 선다(2026-10-24 «계기 교육도 수업도구 쪽으로 옮기자»).
import { SITE_KINDS, SITE_SUBJECTS, type LearningSite, type TeacherTool } from '../data/projects'
import { SEARCH_WORDS } from '../data/searchWords'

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
type Findable = Pick<LearningSite, 'name' | 'tagline' | 'subject' | 'tags'> & { slug?: string; description?: string }

/** «축구 게임»·«무서운 놀이»의 뒷말 — 찾는 데 쓸모없어 뺀다(이것만 쳤으면 그대로 둔다). 붙여 쓴 «축구게임»도 끝에서 뗀다 */
const FILLER = ['게임', '겜', '놀이', '사이트', '프로그램', '앱', '하는', '있는', '추천', 'game', 'games']
const strip = (w: string) => {
  const f = FILLER.find((x) => w.length > x.length + 1 && w.endsWith(x))
  return f ? w.slice(0, -f.length) : w
}
/** 찾는 말 → 낱말들. 낱말마다 [그대로, 뒷말 뗀 것] — 둘 중 하나만 맞아도 된다(«전통놀이»는 그대로도 찾는다) */
export function queryWords(q: string): string[][] {
  const all = q.toLowerCase().trim().split(/[\s,.·/]+/).filter(Boolean)
  return all.filter((w) => !FILLER.includes(w)).map((w) => [...new Set([w, strip(w), ...(ALIAS[strip(w)] ?? [])])])
}
/** 붙여 쓰면 다른 글자가 되는 흔한 말 */
const ALIAS: Record<string, string[]> = { 영어단어: ['영단어'], 영어낱말: ['영단어'], 둘이서: ['2인용'], 두명: ['2인용'], 친구: ['친구랑'], 한글타자: ['타자연습'], 타자: ['타자연습'] }
/** 아직 없는 운동 — «없어요»로 끝내지 않고 다른 운동을 대신 보여 준다 */
const SPORTS = ['농구', '피구', '발야구', '줄넘기', '수영', '달리기시합', '핸드볼', '하키', '태권도', '씨름', '유도', '펜싱', '권투', '복싱', '럭비', '체조', '운동', '스포츠', 'basketball']

/** 한 곳의 점수 — 0 = 안 나옴. 이름 > 찾기 낱말·한 줄 소개·꼬리표 > 긴 소개 글.
 *  긴 소개 글(weak)은 앞에서 아무 데도 없을 때만 본다 — 스쳐 간 말 하나로 엉뚱한 곳이 줄줄이 나오지 않게.
 *  낱말은 한 낱말 안에서만 맞춘다(붙여 읽어 «…판 단 어…»가 «단어»로 걸리지 않게). 통째로 붙여 보는 것은 세 글자부터 */
type Text = { name: string; near: string; far: string }
type Ready = Text & { nameJoined: string; nearJoined: string }
/** 글자 다듬기는 한 곳에 한 번만 — 치는 글자마다 140곳을 다시 다듬지 않게 */
const ready = new WeakMap<object, Ready>()
const readyOf = <T extends object>(t: T, text: (t: T) => Text): Ready => {
  let r = ready.get(t)
  if (!r) {
    const s = text(t)
    r = { name: s.name.toLowerCase(), near: s.near.toLowerCase(), far: s.far.toLowerCase(), nameJoined: norm(s.name), nearJoined: norm(s.near) }
    ready.set(t, r)
  }
  return r
}
function score({ name, near, far, nameJoined, nearJoined }: Ready, words: string[][], whole: string, weak: boolean): number {
  if (nameJoined.includes(whole)) return 100 - Math.min(40, nameJoined.length)
  if (whole.length > 2 && nearJoined.includes(whole)) return 40
  let sum = 0
  for (const forms of words) {
    const has = (t: string) => forms.some((w) => t.includes(w))
    const hit = has(name) ? 30 : has(near) ? 15 : weak && has(far) ? 4 : 0
    if (!hit) return 0
    sum += hit
  }
  return words.length ? sum / words.length : 0
}
function find<T extends object>(list: T[], q: string, text: (t: T) => Text, weak: boolean): T[] {
  const words = queryWords(q), whole = norm(q)
  return list
    .map((t, i) => ({ t, i, p: score(readyOf(t, text), words, whole, weak) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.i - b.i) // 같은 점수면 원래 차례(새로 올린 순)
    .map((x) => x.t)
}
/** 학생이 만든 것 — 제목만 있다 */
export const findTitles = <T extends { title: string }>(list: T[], q: string): T[] =>
  norm(q) ? find(list, q, (g) => ({ name: g.title, near: '', far: '' }), false) : []
const wordsOf = (slug?: string) => (slug && Object.hasOwn(SEARCH_WORDS, slug) ? SEARCH_WORDS[slug] : '')
const siteText = (s: Findable) => ({ name: s.name, near: ` ${s.tagline} ${s.subject} ${s.tags.join(' ')} ${wordsOf(s.slug)}`, far: s.description ?? '' })
const toolText = (t: TeacherTool) => ({ name: t.name, near: ` ${t.tagline} ${t.platform} ${wordsOf(t.slug)}`, far: t.description })

/** 이름·한 줄 소개·과목·꼬리표·찾기 낱말(data/searchWords.ts)에서 찾는다(빈 말이면 전부) — 잘 맞는 것이 앞 */
export function findSites<T extends Findable>(list: T[], q: string, weak = false): T[] {
  return norm(q) ? find(list, q, siteText, weak) : list
}
/** 교실 놀이 탭 찾기 칸이 다른 세 탭도 뒤진다 — 2026-11-30 사용자 «교실놀이에서 검색하면 수업보조도구 선생님 도구 출시전 모두 검색되게».
 *  찾는 말이 없으면 셋 다 빈 목록(평소 화면은 그대로). 교실 놀이 쪽에 이미 서는 도구는 다시 안 보인다. 시험 tests/catalog-search.test.ts */
export function findElsewhere<S extends Findable & { slug: string; added: string }, P extends Findable & { slug: string }>(
  q: string,
  all: { sites: S[]; teacher: TeacherTool[]; preview: P[] },
  weak = false,
): { tools: S[]; teacher: TeacherTool[]; preview: P[] } {
  if (!norm(q)) return { tools: [], teacher: [], preview: [] }
  const inGames = new Set(gameSites(all.sites).map((s) => s.slug))
  const tools = findSites(classToolSites(all.sites).filter((s) => !inGames.has(s.slug)).sort((a, b) => b.added.localeCompare(a.added)), q, weak)
  return { tools, teacher: find(all.teacher, q, toolText, weak), preview: findSites(all.preview, q, weak) }
}
/** 첫 화면 찾기 — 네 탭을 한 번에. 어디에도 없을 때만 긴 소개 글까지 뒤진다.
 *  instead = 찾는 운동은 아직 없어 다른 운동을 대신 내놓았다(화면이 그렇게 말한다) */
export function searchAll<S extends Findable & { slug: string; added: string }, P extends Findable & { slug: string }>(
  q: string,
  all: { games: S[]; sites: S[]; teacher: TeacherTool[]; preview: P[] },
): { games: S[]; tools: S[]; teacher: TeacherTool[]; preview: P[]; total: number; instead: boolean } {
  const run = (weak: boolean) => {
    const games = findSites(all.games, q, weak), e = findElsewhere(q, all, weak)
    return { games, ...e, total: games.length + e.tools.length + e.teacher.length + e.preview.length, instead: false }
  }
  const none = { tools: [], teacher: [], preview: [], instead: false }
  const words = queryWords(q)
  // 빈 칸이거나 «게임»·«놀이»만 쳤으면 교실 놀이 전부
  if (!words.length) return { ...none, games: all.games, total: all.games.length }
  const near = run(false)
  if (near.total) return near
  const sport = words.some((f) => f.some((w) => SPORTS.includes(w)))
  if (sport) { const games = all.games.filter((s) => s.tags.includes('스포츠')); return { ...none, games, total: games.length, instead: true } }
  return run(true)
}
