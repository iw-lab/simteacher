// «우리 학교 오늘» — 오늘의 급식 · 방학까지 며칠(2026-12-17 사용자 «학교 입력하면 바로 그 브라우저에서 오늘의 급식 보여주게»).
//   급식 = 나이스(open.neis.go.kr)를 브라우저가 바로 부른다 — go.kr 이라 학교 망에서 안 막히고 우리 서버 비용 0.
//     🔴 인증키 없이는 늘 첫 5줄만 온다(쪽을 넘겨도 같은 줄 · 실측) → «오늘부터 5번»만 묻는다.
//   학사일정은 5줄로 모자라 스쿨데스크 워커(/schedule · 인증키 있음)에서 받는다. 막히면 방학 글자만 안 나온다.
//   학교 = 이 기기에만 저장(ssam.school). 나이스로 나가는 것은 학교 코드뿐. 순수 함수는 시험이 바로 부른다.
import type { MySchool } from './school-league'

export const NEIS = 'https://open.neis.go.kr/hub'
export const SCHEDULE_URL = 'https://schooldesk-meal.simssijjang.workers.dev/schedule'
/** 이 시각(분)이 지나면 급식은 다음 날 것을 보여 준다 — 다 먹은 급식보다 내일 급식이 궁금하다 */
export const LUNCH_OVER_MIN = 13 * 60 + 30

const SIDO: Record<string, string> = { B10: '서울', C10: '부산', D10: '대구', E10: '인천', F10: '광주', G10: '대전', H10: '울산', I10: '세종', J10: '경기',
  K10: '강원', M10: '충북', N10: '충남', P10: '전북', Q10: '전남', R10: '경북', S10: '경남', T10: '제주' }
export const officeOf = (region: string): string => Object.keys(SIDO).find((k) => SIDO[k] === region) ?? ''

/** al = 음식마다 알레르기 번호(dishes 와 같은 차례) */
export interface Meal { d: string; dishes: string[]; al: number[][] }
export interface Event { d: string; n: string; k: string }

const kst = (ms: number) => new Date(ms + 9 * 3600e3)
export const ymd = (ms: number): string => kst(ms).toISOString().slice(0, 10).replace(/-/g, '')
const dayNo = (d: string): number => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)) / 86400e3
export const daysBetween = (a: string, b: string): number => dayNo(b) - dayNo(a)
const WEEK = '일월화수목금토'
export const weekday = (d: string): string => WEEK[new Date(dayNo(d) * 86400e3).getUTCDay()]
export const dateLabel = (d: string): string => `${+d.slice(4, 6)}/${+d.slice(6, 8)}(${weekday(d)})`

export function mealUrl(code: string, office: string, now: number): string {
  return `${NEIS}/mealServiceDietInfo?${new URLSearchParams({ Type: 'json', pIndex: '1', pSize: '5', ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: code, MMEAL_SC_CODE: '2', MLSV_FROM_YMD: ymd(now), MLSV_TO_YMD: ymd(now + 30 * 86400e3) })}`
}

/** 나이스 한 칸 «양송이스프 (1.2.5)<br/>깍두기 (9)» → 음식 이름만(알레르기 번호·별표·앞뒤 빈칸 뺌) */
export const dishesOf = (raw: unknown): string[] => dishRows(raw).map((x) => x.n)
const NUMS = /\(\s*\d[\d.,\s]*\)|(?<=[가-힣)])\s*\d+(\.\d+)*\.$/g
export function dishRows(raw: unknown): { n: string; a: number[] }[] {
  return String(raw ?? '').split(/<br\s*\/?>/i)
    .map((s) => ({ a: [...new Set((s.replace(/<[^>]*>/g, '').trim().match(NUMS) ?? []).join(' ').match(/\d+/g)?.map(Number) ?? [])].filter((v) => v >= 1 && v <= 19), n: s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\(\s*\d[\d.,\s]*\)/g, '').replace(/(?<=[가-힣)])\s*\d+(\.\d+)*\.$/, '').replace(/^[*★☆@#\s]+|[*★☆@#\s]+$/g, '').trim() }))
    .filter((x) => x.n).slice(0, 12)
}

/** 나이스 응답 → 날짜순 급식. 급식 없음 = [] · 형식이 다름(장애) = null */
export function parseMeals(raw: unknown): Meal[] | null {
  const j = raw as { RESULT?: { CODE?: string }; mealServiceDietInfo?: { row?: Record<string, unknown>[] }[] } | null
  if (j?.RESULT?.CODE === 'INFO-200') return []
  const rows = j?.mealServiceDietInfo?.find?.((x) => Array.isArray(x?.row))?.row
  if (!rows) return null
  return rows.map((r) => { const x = dishRows(r.DDISH_NM); return { d: String(r.MLSV_YMD ?? ''), dishes: x.map((v) => v.n), al: x.map((v) => v.a) } })
    .filter((m) => /^\d{8}$/.test(m.d) && m.dishes.length).sort((a, b) => a.d.localeCompare(b.d))
}

/** 지금 보여 줄 급식 — 점심이 끝났으면(13:30) 다음 급식 */
export function pickMeal(meals: Meal[], now: number): { meal: Meal; label: string } | null {
  const today = ymd(now), t = kst(now), over = t.getUTCHours() * 60 + t.getUTCMinutes() >= LUNCH_OVER_MIN
  const meal = meals.find((m) => (over ? m.d > today : m.d >= today))
  if (!meal) return null
  const gap = daysBetween(today, meal.d)
  return { meal, label: gap === 0 ? '오늘' : gap === 1 ? '내일' : dateLabel(meal.d) }
}

export function safeEvents(raw: unknown): Event[] | null {
  if (!Array.isArray(raw)) return null
  return (raw as Event[]).filter((e) => e && /^\d{8}$/.test(String(e.d)) && typeof e.n === 'string')
    .map((e) => ({ d: String(e.d), n: e.n.trim().slice(0, 24), k: String(e.k ?? '') })).sort((a, b) => a.d.localeCompare(b.d))
}

/** 방학까지 며칠 — 방학 중이면 개학까지(학교가 개학을 올렸을 때만). «방학식»은 방학 첫날이 아니다 */
export function vacation(events: Event[], now: number): string {
  const today = ymd(now)
  const off = events.filter((e) => e.d >= today && e.n.includes('방학') && !e.n.includes('방학식'))
  if (!off.length) return ''
  const gap = daysBetween(today, off[0].d)
  if (gap > 0) return `방학 D-${gap}`
  const back = events.find((e) => e.d > today && e.n.includes('개학'))
  return back ? `개학 D-${daysBetween(today, back.d)}` : '지금은 방학'
}

/** 다가오는 행사 — 여러 날 이어지는 방학·연휴는 첫날 한 번만 */
export function upcoming(events: Event[], now: number, max = 5): Event[] {
  const today = ymd(now), seen = new Set<string>(), out: Event[] = []
  for (const e of events) {
    if (e.d < today || seen.has(e.n)) continue
    seen.add(e.n); out.push(e)
    if (out.length >= max) break
  }
  return out
}

/** 놀이의 «선행쌤 가 보기» 배너가 실어 준 학교 코드(#sch=1234567) — 꼴이 틀리면 빈 값. rest = 코드를 뗀 나머지 해시 */
export function schoolFromHash(hash: string): { code: string; rest: string } {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const code = h.get('sch') ?? ''
  if (!code) return { code: '', rest: hash }
  h.delete('sch')
  const rest = h.toString()
  return { code: /^\d{7}$/.test(code) ? code : '', rest: rest ? `#${rest}` : '' }
}

/** 도로명 주소 → 시군구(«경기도 수원시 장안구 …» → «수원시 장안구») — 학교 목록(gb-school-search)의 시군구와 같은 꼴 */
export function sggOf(addr: string): string {
  const [, a = '', b = ''] = addr.trim().split(/\s+/)
  return /시$/.test(a) && /구$/.test(b) ? `${a} ${b}` : /[시군구]$/.test(a) ? a : ''
}

/** 학교 코드 → 이름·지역(나이스 공식 목록 · 초등학교만) */
export async function lookupSchool(code: string): Promise<MySchool | null> {
  try {
    const j = await (await fetch(`${NEIS}/schoolInfo?${new URLSearchParams({ Type: 'json', pIndex: '1', pSize: '5', SD_SCHUL_CODE: code })}`)).json()
    const r = (j?.schoolInfo?.[1]?.row as Record<string, string>[] | undefined)?.find((x) => x.SD_SCHUL_CODE === code && x.SCHUL_KND_SC_NM === '초등학교')
    const region = r ? SIDO[r.ATPT_OFCDC_SC_CODE] : ''
    return r && region ? { c: code, n: r.SCHUL_NM.replace(/초등학교$/, '초').slice(0, 30), r: region, g: sggOf(r.ORG_RDNMA ?? '') } : null
  } catch { return null }
}

// 하루 한 번만 묻는다(학교 전체가 한 IP) — 비었거나 실패한 답은 담지 않는다
async function daily<T extends unknown[]>(key: string, code: string, now: number, get: () => Promise<T | null>): Promise<T | null> {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    if (v?.c === code && v.day === ymd(now) && Array.isArray(v.v) && v.v.length) return v.v as T
  } catch { /* 저장 막힘 */ }
  const v = await get().catch(() => null)
  if (v?.length) try { localStorage.setItem(key, JSON.stringify({ c: code, day: ymd(now), v })) } catch { /* 저장 막힘 */ }
  return v
}
export const fetchMeals = (s: MySchool, now = Date.now()) =>
  daily<Meal[]>('ssam.meal2', s.c, now, async () => { const r = await fetch(mealUrl(s.c, officeOf(s.r), now)); return r.ok ? parseMeals(await r.json()) : null })
export const fetchEvents = (s: MySchool, now = Date.now()) =>
  daily<Event[]>('ssam.sched', s.c, now, async () => { const r = await fetch(`${SCHEDULE_URL}?scCode=${officeOf(s.r)}&schoolCode=${s.c}`); return r.ok ? safeEvents(await r.json()) : null })
