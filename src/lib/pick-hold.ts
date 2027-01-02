// 카드 차례가 정해지기 전에는 카드를 안 보인다 — 처음 들어온 기기에서 «새로 나온 차례»가 떴다가 «인기 차례»로 바뀌어,
//   누르려던 카드가 자리를 바꿨다(2027-01-02 사용자). <html data-picks>:
//   wait = 아직(빈 칸만 · globals.css) · late = 너무 오래 걸려 미리 만든 차례로 보여 줬다 → 그 뒤로는 자리를 안 바꾼다.
//   첫 화면을 새로 받을 때는 머리 대본(view-boot.ts)이, 다른 쪽에서 넘어올 때는 holdPicks 가 세운다. 대본이 안 도는 브라우저는 그냥 보인다.
import { HOLD_MS } from './view-boot'

const root = () => document.documentElement
/** 첫 그리기 전에 부른다(useLayoutEffect). 돌려준 것은 떠날 때 부른다 */
export function holdPicks(): () => void {
  let t = 0
  if (!root().dataset.picks) {
    root().dataset.picks = 'wait'
    t = window.setTimeout(() => { if (root().dataset.picks === 'wait') root().dataset.picks = 'late' }, HOLD_MS)
  }
  return () => { window.clearTimeout(t); delete root().dataset.picks }
}
/** 이미 보여 줬으면 true — 자리를 바꾸면 안 된다 */
export const picksShown = () => root().dataset.picks === 'late'
