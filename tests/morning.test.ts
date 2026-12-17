import { describe, expect, it } from 'vitest'
import DAYS from '../src/data/special-days.json'
import { PROVERBS } from '../src/data/proverbs'
import { proverbOf, specialDay } from '../src/lib/morning'
import { safeVotes, voteOpen } from '../src/lib/meal-vote'
import { airLevel, parseLocal } from '../src/lib/school-weather'
import { daysBetween, sggOf, ymd } from '../src/lib/school-today'
describe('아침 칠판', () => {
  it('속담 100개 — 빠진 칸·겹침 없음', () => {
    expect(PROVERBS.length).toBe(100)
    for (const p of PROVERBS) { expect(p.x, JSON.stringify(p)).toBeTruthy(); expect(p.m).toBeTruthy(); expect(p.b).not.toBeUndefined() }
    expect(new Set(PROVERBS.map((p) => p.a + p.b)).size).toBe(100)
  })
  it('수업일마다 다른 속담 · 주말은 금요일 것 · 월요일은 다음 것', () => {
    expect(proverbOf('20261219')).toBe(proverbOf('20261218')); expect(proverbOf('20261221')).not.toBe(proverbOf('20261218')); expect(proverbOf('20261217')).not.toBe(proverbOf('20261218'))
  })
  it('오늘은 무슨 날 — 오늘과 7일 안만', () => {
    expect(specialDay('20270405')).toEqual({ gap: 0, names: ['식목일'] }); expect(specialDay('20270403')?.gap).toBe(2); expect(specialDay('20261217')).toBeNull()
  })
  // 날짜표가 바닥나기 두 달 전부터 빨강 — 다시 만들기 = ~/.claude/bin/gyegi-calendar.py 의 resolve 로 다음 해를 뽑는다
  it('특별한 날 표가 두 달 넘게 남아 있다', () => expect(daysBetween(ymd(Date.now()), Object.keys(DAYS).sort().at(-1)!)).toBeGreaterThan(60))
})
describe('학교 동네 날씨', () => {
  const H = [{ hour: 6, code: 63, pop: 90 }, { hour: 15, code: 63, pop: 70 }, { hour: 30, code: 73, pop: 100 }]
  const at = (h: string) => Date.parse(`2026-12-17T${h}+09:00`), W = { weather: { current: { temperature: -0.4, weatherCode: 2 }, daily: { tempMin: -3, tempMax: 4.6 }, hours: H }, air: { pm10: 20, pm25: 40, station: '요촌동' } }
  it('지나간 비·내일 눈은 말하지 않는다', () => { expect(parseLocal(W, at('10:00'))?.rain).toEqual({ hour: 15, pop: 70, snow: false }); expect(parseLocal(W, at('19:00'))?.rain).toBeNull() })
  it('미세먼지·초미세먼지 중 나쁜 쪽 · 경계값 · 둘 다 모르면 없음', () => { expect(parseLocal(W, at('10:00'))?.air?.level).toBe(2); expect(airLevel(30, 15)).toBe(0); expect(airLevel(81, null)).toBe(2); expect(airLevel(null, null)).toBeNull() })
  it('-0° 로 적지 않는다 · 날씨가 없으면 null', () => { expect(String(parseLocal(W, at('10:00'))?.temp)).toBe('0'); expect(Object.is(parseLocal(W, at('10:00'))?.temp, -0)).toBe(false); expect(parseLocal({ weather: null }, at('10:00'))).toBeNull() })
  it('주소에서 시군구 — 학교 목록과 같은 꼴', () => { expect(sggOf('경기도 수원시 장안구 정자로 1')).toBe('수원시 장안구'); expect(sggOf('전북특별자치도 김제시 중앙로 1')).toBe('김제시'); expect(sggOf('서울특별시 성동구 독서당로 1')).toBe('성동구'); expect(sggOf('세종특별자치시 한누리대로 1')).toBe('') })
})
describe('급식 한 표', () => {
  it('11:30 부터', () => { expect(voteOpen(Date.parse('2026-12-17T11:29+09:00'))).toBe(false); expect(voteOpen(Date.parse('2026-12-17T11:30+09:00'))).toBe(true) })
  it('서버 답을 믿지 않는다', () => { expect(safeVotes({ ok: false })).toBeNull(); expect(safeVotes({ ok: true, mine: [{ d: '밥', n: 2 }, { d: 1, n: 3 }], top: 'x' })).toEqual({ mine: [{ d: '밥', n: 2 }], total: 2, top: [] }) })
})
