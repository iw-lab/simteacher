// 머리글 숫자 자동 갱신 — 서버비를 지키는 규칙(2026-12-17). 실시간 구독으로 바꾸거나 쉬는 규칙을 빼면 빨갛다.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { COUNTER_IDLE_MS, COUNTER_POLL_MS, liveTotal, shouldPoll, sumGameClicks } from '../src/lib/live-counter'

const now = 10_000_000
const ok = { now, hidden: false, lastInput: now - 1000, lastLoad: now - COUNTER_POLL_MS }
describe('머리글 숫자 자동 갱신', () => {
  it('보고 있으면 묻는다', () => expect(shouldPoll(ok)).toBe(true))
  it('숨은 탭은 안 묻는다', () => expect(shouldPoll({ ...ok, hidden: true })).toBe(false))
  it('켜 두기만 한 화면은 쉰다', () => expect(shouldPoll({ ...ok, lastInput: now - COUNTER_IDLE_MS })).toBe(false))
  it('연달아 묻지 않는다', () => expect(shouldPoll({ ...ok, lastLoad: now - 1000 })).toBe(false))
  it('20초보다 자주 묻지 않는다', () => expect(COUNTER_POLL_MS).toBeGreaterThanOrEqual(20_000))
  it('게임만 더한다', () => expect(sumGameClicks({ a: 3, tool: 5, b: 2 }, new Set(['tool']))).toBe(5))
  it('전체는 오늘이 는 만큼 는다', () => expect(liveTotal({ today: 10, total: 100 }, 13)).toBe(103))
  it('머리글 카운터는 실시간 구독을 쓰지 않는다', () =>
    expect(readFileSync(new URL('../src/components/community/VisitCounter.tsx', import.meta.url), 'utf8')).not.toMatch(/onSnapshot/))
})
