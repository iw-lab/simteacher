// 첫 화면에서 놀이 고르기 — 순수 함수만(tests/home-picks.test.ts). 화면은 components/home/{StudentHome,TeacherHome}.tsx
import { NOT_ON_PHONE, SITUATIONS, type GradeBand, type When } from '../data/situations'
import type { LearningSite } from '../data/projects'
import { MAKE_ROOM_GAMES, BOARD_ALIAS, WORLD_GAMES } from './live-rooms'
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
/** 맞는 곳이 없으면 조건을 하나씩 푼다 — 과목 › 학년 › 나중에 고른 상황 순으로 하나만 풀어 보고, 그래도 없으면 더 푼다.
 *  dropped = 뺀 조건의 이름(화면이 그대로 말한다) */
export function teacherPicks<T extends Site>(sites: T[], p: Pick3): { list: T[]; dropped: string[]; used: Pick3 } {
  const run = (q: Pick3) => sites.filter((s) => s.url && matches(s, q))
  const got = run(p)
  if (got.length) return { list: got, dropped: [], used: p }
  const loosen = (q: Pick3): { q: Pick3; name: string }[] => [
    ...(q.subject ? [{ q: { ...q, subject: '' as const }, name: q.subject }] : []),
    ...(q.grade ? [{ q: { ...q, grade: '' as const }, name: GRADES.find((g) => g.key === q.grade)!.label }] : []),
    ...[...q.when].reverse().map((w) => ({ q: { ...q, when: q.when.filter((x) => x !== w) }, name: WHENS.find((x) => x.key === w)!.label })),
  ]
  let cur = p
  const dropped: string[] = []
  for (;;) {
    const ways = loosen(cur)
    if (!ways.length) return { list: run(cur), dropped, used: cur }
    const hit = ways.find((w) => run(w.q).length)
    const step = hit ?? ways[0]
    dropped.push(step.name)
    cur = step.q
    if (hit) return { list: run(cur), dropped, used: cur }
  }
}

// ── 학생 화면 ───────────────────────────────────────────────────────────────
export const STUDENT_CHIPS = [
  { key: 'hot', label: '인기', on: 'all' },
  { key: 'friends', label: '친구랑', on: 'all' },
  { key: 'solo', label: '혼자서', on: 'all' },
  { key: 'new', label: '새로 나온', on: 'all' },
  { key: 'mine', label: '내 학년', on: 'phone' },
  { key: '12', label: '1·2학년', on: 'wide' },
  { key: '34', label: '3·4학년', on: 'wide' },
  { key: '56', label: '5·6학년', on: 'wide' },
  { key: '수학', label: '수학', on: 'wide' },
  { key: '영어', label: '영어', on: 'wide' },
  { key: '국어', label: '국어', on: 'wide' },
] as const
export type ChipKey = (typeof STUDENT_CHIPS)[number]['key']

const ONLINE = new Set<string>([...MAKE_ROOM_GAMES, ...WORLD_GAMES].map((g) => BOARD_ALIAS[g] ?? g))
/** 사람이 둘 이상 있어야만 되는 곳 — 혼자서 칸에 안 넣는다(선생님이 반 전체와 여는 것) */
const NEED_PEOPLE = new Set(['iwpick', 'song-title-singer-quiz', 'quizundong', 'numrush', 'spanland', 'yutdash', 'parabola-crew'])
export const withFriends = (slug: string) => ONLINE.has(slug) || fitsWhen(slug, 'pair')
export const bySelf = (slug: string) => fitsWhen(slug, 'device') && !NEED_PEOPLE.has(slug)

/** 고르기 단추 하나 → 놀이 차례. counts = 최근 48시간 누른 수(못 읽었으면 null — 새로 나온 차례로) */
export function studentPicks<T extends Site>(sites: T[], key: ChipKey, counts: Record<string, number> | null, now: number, myGrade: GradeBand | '' = ''): T[] {
  const open = sites.filter((s) => s.url)
  // now = 0 은 미리 만든 화면(아직 시각을 모른다) — 받은 차례 그대로
  const rank = (l: T[]): T[] => (!now ? l : counts ? (rankByClicks(l, counts) as unknown as T[]) : shelfOrder(l, {}, now))
  switch (key) {
    case 'hot': return now && counts ? (placeFresh(rankByClicks(open, counts), now) as unknown as T[]) : rank(open)
    case 'friends': return rank(open.filter((s) => withFriends(s.slug)))
    case 'solo': return rank(open.filter((s) => bySelf(s.slug)))
    case 'new': {
      const l = now ? shelfOrder(open, counts ?? {}, now) : open
      const fresh = l.filter((s) => now && freshKind(s, now) === 'new')
      return fresh.length >= SHOW ? fresh : l
    }
    case 'mine': return rank(myGrade ? open.filter((s) => fitsGrade(s.slug, myGrade)) : open)
    case '12': case '34': case '56': return rank(open.filter((s) => fitsGrade(s.slug, key)))
    default: return rank(open.filter((s) => fitsSubject(s, key)))
  }
}

/** 오늘의 한 판 — 한국 날짜마다 한 곳. 인기 위 20곳(어제까지 이틀치라 하루 종일 안 바뀐다) 가운데 학생이 각자 기기로, 폰에서도 되는 것만.
 *  못 읽었으면 전체에서 고른다 — 그때도 같은 날은 같은 곳 */
export function todayPick<T extends Site>(sites: T[], counts: Record<string, number> | null, day: string): T | null {
  const can = (s: Site) => !!s.url && fitsWhen(s.slug, 'device') && !NOT_ON_PHONE.has(s.slug) && !NEED_PEOPLE.has(s.slug)
  const some = counts && Object.values(counts).some((n) => n > 0)
  const top = some ? rankByClicks(sites.filter((s) => s.url), counts).slice(0, 20).filter((s) => s.count > 0 && can(s)) : []
  const pool = (top.length ? top : sites.filter(can)).map((s) => s.slug).sort()
  if (!pool.length) return null
  const slug = pool[hash(`pan|${day}`) % pool.length]
  return sites.find((s) => s.slug === slug) ?? null
}
