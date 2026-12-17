// 머리글 «오늘·전체·게임 클릭» 을 새로고침 없이 갱신하는 규칙(2026-12-17 사용자 «새로고침해야 되는데 실시간으로 · 오늘 게임 클릭 횟수도»).
// 🔒 서버비: 한 번 갱신 = 문서 2개 읽기. 실시간 구독(onSnapshot)은 «방문·클릭 수 × 켜 둔 화면 수»만큼 읽혀 쓰지 않는다.
//    보고 있는 화면만 30초마다 묻고, 5분 동안 손대지 않은 화면(켜 둔 교실 화면)은 쉬었다가 다시 만지면 바로 잇는다.
export const COUNTER_POLL_MS = 30_000
export const COUNTER_IDLE_MS = 300_000
/** 탭을 오가거나 다시 만질 때 연달아 묻지 않게 */
export const COUNTER_MIN_GAP_MS = 5_000

export interface PollState { now: number; hidden: boolean; lastInput: number; lastLoad: number }
export function shouldPoll({ now, hidden, lastInput, lastLoad }: PollState): boolean {
  return !hidden && now - lastInput < COUNTER_IDLE_MS && now - lastLoad >= COUNTER_MIN_GAP_MS
}

/** 하루 합계 문서의 칸(slug → 수)에서 게임만 더한다 — 수업 도구·선생님 도구는 뺀다 */
export function sumGameClicks(c: Record<string, number>, notGames: ReadonlySet<string>): number {
  let n = 0
  for (const [slug, v] of Object.entries(c)) if (!notGames.has(slug) && v > 0) n += v
  return n
}

/** 전체 수는 다시 읽지 않는다 — 방문마다 오늘·전체가 같이 1 오르므로 오늘이 는 만큼 더한다 */
export const liveTotal = (base: { today: number; total: number }, today: number) => base.total + Math.max(0, today - base.today)
