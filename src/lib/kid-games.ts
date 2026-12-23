// 학생이 만든 게임(와일플레이 «선행쌤에 보내기») — 순수 함수. 화면은 components/home/KidGames.tsx
//   와일플레이(~/Documents/dev/코딩코스웨어/app · server/showcase.mjs) 선생님이 «올리기» 한 게임만 · 밖으로 나오는 건 id·제목·올린 때뿐(이름·반·번호 없음).
export const WHILEPLAY_ORIGIN = 'https://whileplay-111.pages.dev'
export const KID_GAMES_MAX = 200

export interface KidGame { id: string; title: string; at: number; plays: number; hot: number; rank: number; fresh: boolean }

/** 대답을 믿지 않는다 — id 는 UUID 모양만, 제목은 글자 30자(제어 문자 뺌), 200개까지 · 놀이 수는 0 이상 정수.
 *  순서 = 48시간 놀이 수 → 누적 → 최근 올린 순(2026-12-09 «인기 순위처럼 순서대로»), rank 는 1부터 */
export function safeGames(raw: unknown): KidGame[] | null {
  const list = (raw as { games?: unknown } | null)?.games
  if (!Array.isArray(list)) return null
  return list
    .filter((g): g is KidGame => !!g && typeof g.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(g.id) && typeof g.title === 'string')
    .map((g) => ({ id: g.id, title: Array.from(g.title.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, 30).join(''), at: Number(g.at) || 0, plays: count(g.plays), hot: count(g.hot), rank: 0, fresh: (g as { fresh?: unknown }).fresh === true }))
    .filter((g) => g.title.length > 0)
    // 순서는 와일플레이 서버가 정한다(48시간 → 누적 → 최근 + 올린 지 3일 안 된 새 게임 3칸마다 — 아트온 전시관과 같은 규칙 · 12-09)
    .slice(0, KID_GAMES_MAX)
    .map((g, i) => Object.assign(g, { rank: i + 1 }))
}
const count = (v: unknown) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0 }
export const thumbUrl = (id: string) => `${WHILEPLAY_ORIGIN}/api/showcase/${encodeURIComponent(id)}/thumb`
export const playUrl = (id: string) => `${WHILEPLAY_ORIGIN}/show/${encodeURIComponent(id)}`

// 12-09 와일플레이 운영 알림(주인 로그인 화면에만): 바이브 신청·운영자 확인 기다림·신고된 학생 게임 — 숫자만 온다
export type OpsPulse = { asks: number; review: number; flagged: number }
export const OPS_URL = `${WHILEPLAY_ORIGIN}/ops`
export function safePulse(j: unknown): OpsPulse | null {
  if (!j || typeof j !== 'object') return null
  const o = j as Record<string, unknown>
  const n = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0)
  return { asks: n(o.asks), review: n(o.review), flagged: n(o.flagged) }
}

let once: Promise<KidGame[] | null> | null = null
/** 한 화면에서 여러 칸(학생이 만든 칸·찾기)이 불러도 요청은 한 번 — 못 읽으면 null */
export function fetchKidGamesOnce(): Promise<KidGame[] | null> {
  once ??= fetch(`${WHILEPLAY_ORIGIN}/api/showcase`)
    .then((r) => (r.ok ? r.json() : null))
    .then(safeGames)
    .catch(() => null)
  return once
}
