// 카드 이름이 잘리지 않게 — 글자 너비를 어림해 크게 한 줄이면 그대로, 아니면 작은 글씨 두 줄. 시험 tests/name-fit.test.ts · 실측 tools/check-home-top.mjs
/** 글자 너비(글씨 크기의 몇 배) — 한글 1 · 영문·숫자 0.6 · 빈칸 0.25 */
export const emWidth = (t: string) => [...t].reduce((a, c) => a + (c === ' ' ? 0.25 : /[가-힣]/.test(c) ? 0.92 : 0.6), 0)
/** 가장 좁은 폰(320px)의 이름 칸 = 82px = 12.5px 글씨로 6.5자 */
const LINE = 6.5
export const nameSize = (name: string, ranked: boolean): 'short' | 'long' => (emWidth(name) + (ranked ? 1.5 : 0) <= LINE ? 'short' : 'long')
