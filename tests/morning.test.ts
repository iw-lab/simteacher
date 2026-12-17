import { describe, expect, it } from 'vitest'
import DAYS from '../src/data/special-days.json'
import { PROVERBS } from '../src/data/proverbs'
import { proverbOf, specialDay } from '../src/lib/morning'
import { safeVotes, voteOpen } from '../src/lib/meal-vote'
import { dishRows, parseMeals } from '../src/lib/school-today'
import { ALLERGENS, cleanPicks, hasNumbers, hitsOf } from '../src/lib/allergy'
import { airLevel, outdoor, parseLocal, type Local } from '../src/lib/school-weather'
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
describe('알레르기 표시', () => {
  it('번호를 음식마다 나눈다 — 괄호·끝 번호 · 19 밖은 버림 · 빈 줄이 있어도 차례가 안 밀린다', () => {
    expect(dishRows('양송이스프 (1.2.5)<br/><br/>깍두기 9.<br/>돈가스(10.6) (18)<br/>사과(100)<br/>우유(저지방)(2)')).toEqual([{ n: '양송이스프', a: [1, 2, 5] }, { n: '깍두기', a: [9] }, { n: '돈가스', a: [10, 6, 18] }, { n: '사과', a: [] }, { n: '우유(저지방)', a: [2] }])
  })
  it('고른 것만 이름으로 · 번호 없는 날은 모른다고', () => {
    const m = parseMeals({ mealServiceDietInfo: [{}, { row: [{ MLSV_YMD: '20261217', DDISH_NM: '스프 (1.2)<br/>밥' }, { MLSV_YMD: '20261218', DDISH_NM: '국<br/>밥' }] }] })!
    expect(hitsOf(m[0], 0, [2, 6])).toEqual(['우유']); expect(hitsOf(m[0], 1, [2])).toEqual([]); expect(m.map(hasNumbers)).toEqual([true, false])
    expect(ALLERGENS.length).toBe(19); expect(ALLERGENS[18]).toBe('잣'); expect(cleanPicks([2, 2, 0, 20, '1', 1])).toEqual([1, 2])
  })
})
describe('오늘 바깥 놀이', () => {
  const L: Local = { temp: 15, sky: 'sun', min: 8, max: 18, rain: null, air: { level: 0, station: '' } }, at = (h: string) => Date.parse(`2027-04-05T${h}:00+09:00`)
  it('좋은 날 · 나쁜 날 · 모르는 날 · 밤', () => {
    expect(outdoor(L, at('10:00'))?.ok).toBe(true)
    for (const x of [{ air: { level: 2 as const, station: '' } }, { sky: 'rain' as const }, { sky: 'snow' as const }, { temp: 33 }, { temp: -5 }]) expect(outdoor({ ...L, ...x }, at('10:00'))?.ok).toBe(false)
    expect(outdoor({ ...L, air: null }, at('10:00'))).toBeNull(); expect(outdoor(L, at('17:00'))).toBeNull(); expect(outdoor(L, at('07:59'))).toBeNull()
  })
})
describe('급식 한 표', () => {
  it('11:30 부터', () => { expect(voteOpen(Date.parse('2026-12-17T11:29+09:00'))).toBe(false); expect(voteOpen(Date.parse('2026-12-17T11:30+09:00'))).toBe(true) })
  it('서버 답을 믿지 않는다', () => { expect(safeVotes({ ok: false })).toBeNull(); expect(safeVotes({ ok: true, mine: [{ d: '밥', n: 2 }, { d: 1, n: 3 }], top: 'x' })).toEqual({ mine: [{ d: '밥', n: 2 }], total: 2, top: [] }) })
})
