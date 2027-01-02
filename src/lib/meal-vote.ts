// «급식 한 표» — 오늘 급식에서 제일 맛있었던 것 하나(2026-12-17). 서버 = ~/Documents/dev/ssam-meal(korea 워커). 글 쓰는 칸·싫은 메뉴 뽑기는 없다.
import type { MySchool } from './school-league'
import { PREVIEW } from './preview-mode'
import { officeOf, ymd } from './school-today'

export const VOTE_URL = 'https://ssam-meal.simssijjang-korea.workers.dev/v1'
/** 투표 여는 시각(분) — 서버 src/store.js OPEN_MIN 과 같다 */
export const VOTE_OPEN_MIN = 11 * 60 + 30
export interface Count { d: string; n: number }
export interface VoteBoard { mine: Count[]; total: number; top: Count[] }
const KEY = 'ssam.mealvote'

export const voteOpen = (now: number): boolean => { const t = new Date(now + 9 * 3600e3); return t.getUTCHours() * 60 + t.getUTCMinutes() >= VOTE_OPEN_MIN }
const counts = (v: unknown): Count[] => (Array.isArray(v) ? v : []).filter((x) => x && typeof x.d === 'string' && Number.isFinite(x.n) && x.n > 0).map((x) => ({ d: x.d.slice(0, 24), n: x.n }))
export function safeVotes(raw: unknown): VoteBoard | null {
  const r = raw as { ok?: boolean; mine?: unknown; top?: unknown } | null
  if (!r?.ok) return null
  const mine = counts(r.mine)
  return { mine, total: mine.reduce((a, x) => a + x.n, 0), top: counts(r.top).slice(0, 5) }
}
function read(): { dev?: string; day?: string; dish?: string } { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }
const write = (v: object) => { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* 저장 막힘 */ } }
/** 이 기기가 오늘 고른 음식(없으면 빈 값) */
export const votedToday = (now: number): string => { const v = read(); return v.day === ymd(now) ? v.dish ?? '' : '' }

export const fetchVotes = (code: string): Promise<VoteBoard | null> =>
  fetch(`${VOTE_URL}/board?school=${code}`).then((r) => (r.ok ? r.json() : null)).then(safeVotes).catch(() => null)
export async function castVote(s: MySchool, dish: string, now: number): Promise<VoteBoard | null> {
  if (PREVIEW) return null
  const v = read()
  const dev = /^[0-9a-f]{32}$/.test(v.dev ?? '') ? v.dev! : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
  write({ ...v, dev })
  try {
    const r = await fetch(`${VOTE_URL}/vote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ school: s.c, office: officeOf(s.r), dish, dev }) })
    const b = safeVotes(await r.json())
    if (b) write({ dev, day: ymd(now), dish })
    return b
  } catch { return null }
}
