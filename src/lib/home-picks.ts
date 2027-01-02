// 첫 화면에서 놀이 고르기 — 순수 함수만(tests/home-picks.test.ts). 화면은 components/home/{StudentHome,TeacherHome}.tsx
import { NOT_ON_PHONE, SITUATIONS, type GradeBand, type When } from '../data/situations'
import type { LearningSite, SiteTag } from '../data/projects'
import { isToolOnly } from './catalog'
import { freshKind, placeFresh, rankByClicks, shelfOrder } from './ranking'

type Site = Pick<LearningSite, 'slug' | 'added' | 'updated' | 'tags' | 'url'>
export const SHOW = 8

export const WHENS: { key: When; label: string }[] = [
  { key: 'board', label: '다 같이 칠판으로' },
  { key: 'device', label: '각자 기기로' },
  { key: 'pair', label: '짝이랑' },
  { key: 'short', label: '10분 안에' },
]
export const GRADES: { key: GradeBand; label: string }[] = [
  { key: '12', label: '1·2학년' },
  { key: '34', label: '3·4학년' },
  { key: '56', label: '5·6학년' },
]
export const SUBJECTS = ['국어', '수학', '영어', '사회', '과학', '예체능'] as const
export type Subject = (typeof SUBJECTS)[number]

export const fitsWhen = (slug: string, w: When) => SITUATIONS[slug]?.when.includes(w) ?? false
/** 학년 묶음과 하나라도 겹치면 맞는 것 */
export function fitsGrade(slug: string, g: GradeBand): boolean {
  const r = SITUATIONS[slug]?.grade
  return !!r && r[0] <= Number(g[1]) && r[1] >= Number(g[0])
}
export const fitsSubject = (s: Pick<Site, 'tags'>, v: Subject) =>
  v === '예체능' ? s.tags.some((t) => t === '음악' || t === '미술' || t === '체육') : (s.tags as string[]).includes(v)

/** 날짜로 섞기 — 같은 날은 어느 기기든 같은 차례, 다음 날은 다른 차례 */
export function hash(t: string): number {
  let h = 2166136261
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619)
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return h >>> 0
}
export const shuffleByDay = <T extends { slug: string }>(list: T[], day: string): T[] =>
  [...list].sort((a, b) => hash(`${day}|${a.slug}`) - hash(`${day}|${b.slug}`) || a.slug.localeCompare(b.slug))

// ── 선생님 화면 ─────────────────────────────────────────────────────────────
export interface Pick3 { when: When[]; grade: GradeBand | ''; subject: Subject | '' }
const matches = (s: Site, p: Pick3) =>
  p.when.every((w) => fitsWhen(s.slug, w)) && (!p.grade || fitsGrade(s.slug, p.grade)) && (!p.subject || fitsSubject(s, p.subject))

/** 고른 말로 만든 제목 — «다 같이 칠판으로 하는 3·4학년 수학 놀이» */
export function pickTitle(p: Pick3): string {
  const how = WHENS.filter((w) => p.when.includes(w.key)).map((w) => w.label).join(', ')
  const g = GRADES.find((x) => x.key === p.grade)?.label
  return [how && `${how} 하는`, g, p.subject, how || g || p.subject ? '놀이' : '오늘의 놀이'].filter(Boolean).join(' ')
}
/** 딱 맞는 것이 이보다 적으면 같은 과목·학년의 다른 놀이로 채운다 */
export const ENOUGH = 4
/** «3·4학년 영어 놀이» — 과목·학년만 */
const topic = (p: Pick3) => [GRADES.find((g) => g.key === p.grade)?.label, p.subject, '놀이'].filter(Boolean).join(' ')
/** «칠판으로» — 안내 글에서는 짧게 */
const howText = (w: When[]) => WHENS.filter((x) => w.includes(x.key)).map((x) => (x.key === 'board' ? '칠판으로' : x.label)).join(', ')

export interface TeacherPicks<T> {
  title: string
  /** 고른 것에 딱 맞는 곳 */
  exact: T[]
  /** 모자라서 채운 곳 — 과목·학년은 지키고 «지금 교실은?»만 푼 것 */
  fill: T[]
  /** 채웠거나 바꿨으면 그 말(아니면 빈 글) */
  note: string
}
/** 과목과 학년은 지키고 «지금 교실은?»부터 푼다(2027-01-02 «영어를 눌렀는데 과목을 버린다»).
 *  그 과목·학년 놀이가 아예 없을 때만 학년을 푼다 — 과목은 끝까지 안 버린다. 날마다 차례가 바뀐다 */
export function teacherPicks<T extends Site>(sites: T[], p: Pick3, day: string): TeacherPicks<T> {
  const open = sites.filter((s) => s.url)
  const pick = (q: Pick3) => shuffleByDay(open.filter((s) => matches(s, q)), day)
  const exact = pick(p)
  if (exact.length >= ENOUGH) return { title: pickTitle(p), exact, fill: [], note: '' }
  const noWhen = { ...p, when: [] as When[] }
  // 고른 상황을 여러 개 눌렀으면 더 많이 맞는 곳부터
  const near = (s: T) => p.when.filter((w) => fitsWhen(s.slug, w)).length
  const close = (l: T[]) => [...l].sort((a, b) => near(b) - near(a))
  const had = new Set(exact.map((s) => s.slug))
  const same = close(pick(noWhen).filter((s) => !had.has(s.slug)))
  const how = howText(p.when)
  if (exact.length) {
    const fill = same.slice(0, SHOW - exact.length)
    return { title: pickTitle(p), exact, fill, note: fill.length ? `딱 맞는 놀이는 ${exact.length}개예요. 나머지는 다른 방법으로 하는 ${topic(p)}로 채웠어요.` : '' }
  }
  if (same.length) return { title: topic(p), exact, fill: same.slice(0, SHOW), note: `${how} 하는 ${topic(p)}가 아직 없어서 다른 방법으로 하는 ${topic(p)}예요.` }
  const anyGrade = { ...noWhen, grade: '' as const }
  return { title: topic(anyGrade), exact, fill: close(pick(anyGrade)).slice(0, SHOW), note: `${topic(noWhen)}가 아직 없어서 다른 학년 ${topic(anyGrade)}예요.` }
}

/** 선생님 추천에 드는 곳 — 놀이 전부 + 칠판 하나로 쓰는 수업 도구(뽑기·받아쓰기·실험처럼 놀이 목록에는 없는 것) */
export const teacherSites = <T extends Site>(all: T[]): T[] => all.filter((s) => !isToolOnly(s) || fitsWhen(s.slug, 'board'))

// ── 학생 화면 ───────────────────────────────────────────────────────────────
/** 종류 단추 열 개 — 폰은 다섯씩 두 줄로 모두 보인다(2027-01-02). tags = 이 꼬리표 가운데 하나라도 있으면 그 종류 */
export const STUDENT_CHIPS = [
  { key: 'all', label: '전체', tags: [] },
  { key: 'new', label: '새로', tags: [] },
  { key: 'action', label: '액션', tags: ['액션', '디펜스'] },
  { key: 'puzzle', label: '퍼즐', tags: ['퍼즐', '방탈출'] },
  { key: 'sports', label: '스포츠', tags: ['스포츠'] },
  { key: 'grow', label: '키우기', tags: ['키우기·경영', '만들기'] },
  { key: 'board', label: '보드', tags: ['보드·놀이'] },
  { key: 'rhythm', label: '리듬', tags: ['리듬'] },
  { key: 'typing', label: '타자', tags: ['타자'] },
  { key: 'study', label: '공부', tags: ['공부·연습'] },
] as const satisfies readonly { key: string; label: string; tags: readonly SiteTag[] }[]
export type ChipKey = (typeof STUDENT_CHIPS)[number]['key']
export const fitsKind = (s: Pick<Site, 'tags'>, key: ChipKey) => {
  const tags: readonly string[] = STUDENT_CHIPS.find((c) => c.key === key)!.tags
  return !tags.length || s.tags.some((t) => tags.includes(t))
}

/** 사람이 둘 이상 있어야만 되는 곳 — 오늘의 한 판에 안 넣는다(선생님이 반 전체와 여는 것) */
const NEED_PEOPLE = new Set(['iwpick', 'song-title-singer-quiz', 'quizundong', 'numrush', 'spanland', 'yutdash', 'parabola-crew'])

/** 숫자를 붙이는 순위 — 여기까지는 번호가 안 건너뛴다(끌어올리는 새 놀이는 이보다 뒤에서만 고른다) */
export const RANKED = 18
export interface Mark { rank?: number; count?: number; promoted?: boolean }
/** 놀이 이름 앞 순위 숫자 — 최근 48시간 진짜 순위. 끌어올린 새 놀이·한 번도 안 눌린 곳은 없다 */
export const rankMark = (s: Mark): number | null => (!s.promoted && s.count && s.rank && s.rank <= RANKED ? s.rank : null)

/** 종류 단추 하나(와 «1·2학년만») → 놀이 차례. counts = 최근 48시간 누른 수(못 읽었으면 null — 새로 나온 차례로).
 *  now = 0 은 미리 만든 화면(아직 시각을 모른다) — 받은 차례 그대로 */
export function studentPicks<T extends Site>(sites: T[], key: ChipKey, counts: Record<string, number> | null, now: number, low = false): (T & Mark)[] {
  const open = sites.filter((s) => s.url && fitsKind(s, key) && (!low || fitsGrade(s.slug, '12')))
  if (!now) return open
  if (key === 'new') {
    const fresh = shelfOrder(open, counts ?? {}, now).filter((s) => freshKind(s, now) === 'new')
    return fresh.length ? fresh : shelfOrder(open, counts ?? {}, now).slice(0, SHOW)
  }
  return counts ? (placeFresh(rankByClicks(open, counts), now, RANKED) as (T & Mark)[]) : shelfOrder(open, {}, now)
}

/** 오늘의 한 판 — 한국 날짜마다 한 곳. 인기 위 20곳(어제까지 이틀치라 하루 종일 안 바뀐다) 가운데 학생이 각자 기기로, 폰에서도 되는 것만.
 *  not = 지금 1위 — 바로 아래 카드 첫 자리와 같은 놀이가 되지 않게 다음 것으로(2027-01-02). 못 읽었으면 전체에서 고른다 */
export function todayPick<T extends Site>(sites: T[], counts: Record<string, number> | null, day: string, not?: string): T | null {
  const can = (s: Site) => !!s.url && fitsWhen(s.slug, 'device') && !NOT_ON_PHONE.has(s.slug) && !NEED_PEOPLE.has(s.slug)
  const some = counts && Object.values(counts).some((n) => n > 0)
  const top = some ? rankByClicks(sites.filter((s) => s.url), counts).slice(0, 20).filter((s) => s.count > 0 && can(s)) : []
  const pool = (top.length > 1 ? top : sites.filter(can)).map((s) => s.slug).sort()
  if (!pool.length) return null
  const i = hash(`pan|${day}`) % pool.length
  const slug = pool[i] === not ? pool[(i + 1) % pool.length] : pool[i]
  return sites.find((s) => s.slug === slug) ?? null
}
