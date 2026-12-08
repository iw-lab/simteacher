// 학생이 만든 게임(와일플레이 «선행쌤에 보내기») — 순수 함수. 화면은 components/home/KidGames.tsx
//   와일플레이(~/Documents/dev/코딩코스웨어/app · server/showcase.mjs) 선생님이 «올리기» 한 게임만 · 밖으로 나오는 건 id·제목·올린 때뿐(이름·반·번호 없음).
export const WHILEPLAY_ORIGIN = 'https://whileplay-111.pages.dev'
export const KID_GAMES_MAX = 50

export interface KidGame { id: string; title: string; at: number }

/** 대답을 믿지 않는다 — id 는 UUID 모양만, 제목은 글자 30자(제어 문자 뺌), 50개까지 */
export function safeGames(raw: unknown): KidGame[] | null {
  const list = (raw as { games?: unknown } | null)?.games
  if (!Array.isArray(list)) return null
  return list
    .filter((g): g is KidGame => !!g && typeof g.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(g.id) && typeof g.title === 'string')
    .map((g) => ({ id: g.id, title: Array.from(g.title.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, 30).join(''), at: Number(g.at) || 0 }))
    .filter((g) => g.title.length > 0)
    .slice(0, KID_GAMES_MAX)
}
export const thumbUrl = (id: string) => `${WHILEPLAY_ORIGIN}/api/showcase/${encodeURIComponent(id)}/thumb`
export const playUrl = (id: string) => `${WHILEPLAY_ORIGIN}/show/${encodeURIComponent(id)}`
