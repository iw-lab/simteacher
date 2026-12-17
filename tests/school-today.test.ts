// «우리 학교 오늘» — 급식 고르기·방학 세기·놀이에서 따라온 학교 코드
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { dishesOf, officeOf, parseMeals, pickMeal, safeEvents, schoolFromHash, upcoming, vacation } from '../src/lib/school-today'
import { searchSchools } from '../src/lib/gb-school-search.js'

const at = (s: string) => Date.parse(`${s}+09:00`)
const M = [{ d: '20261217', dishes: ['밥'], al: [[]] }, { d: '20261218', dishes: ['국'], al: [[]] }, { d: '20261221', dishes: ['떡'], al: [[]] }]
const KIT = `${process.env.HOME}/.claude/skills/game-builder/kit/school-hub/client/gb-school-search.js`

describe('급식', () => {
  it('알레르기 번호는 빼고 이름 속 괄호는 둔다', () => {
    expect(dishesOf('양송이스프 (1.2.5)<br/>*깍두기 (9)<br/>사과 <br/>우유(저지방)(2)')).toEqual(['양송이스프', '깍두기', '사과', '우유(저지방)'])
  })
  it('점심 전엔 오늘 · 13:30 부터는 다음 급식 · 금요일 오후엔 월요일', () => {
    expect(pickMeal(M, at('2026-12-17T08:30'))).toMatchObject({ label: '오늘', meal: { d: '20261217' } })
    expect(pickMeal(M, at('2026-12-17T13:30'))).toMatchObject({ label: '내일', meal: { d: '20261218' } })
    expect(pickMeal(M, at('2026-12-18T15:00'))).toMatchObject({ label: '12/21(월)' })
    expect(pickMeal(M, at('2026-12-22T09:00'))).toBeNull()
  })
  it('급식 없음은 [] · 장애는 null — 장애를 «급식 없음»으로 말하지 않는다', () => {
    expect(parseMeals({ RESULT: { CODE: 'INFO-200' } })).toEqual([])
    expect(parseMeals({ RESULT: { CODE: 'ERROR-500' } })).toBeNull()
    expect(parseMeals(null)).toBeNull()
  })
})
describe('방학·행사', () => {
  const ev = safeEvents([{ d: '20261224', n: '겨울방학식', k: '해당없음' }, { d: '20261225', n: '성탄절', k: '공휴일' }, { d: '20261228', n: '겨울방학', k: '휴업일' }, { d: '20261229', n: '겨울방학', k: '휴업일' }, { d: '20270201', n: '개학식', k: '' }])!
  it('방학식은 방학 첫날이 아니다', () => expect(vacation(ev, at('2026-12-17T09:00'))).toBe('방학 D-11'))
  it('방학 중이면 개학까지', () => expect(vacation(ev, at('2026-12-28T09:00'))).toBe('개학 D-35'))
  it('방학을 안 올린 학교는 아무 말도 안 한다', () => expect(vacation([], at('2026-12-17T09:00'))).toBe(''))
  it('이어지는 방학은 한 번만', () => expect(upcoming(ev, at('2026-12-17T09:00')).map((e) => e.n)).toEqual(['겨울방학식', '성탄절', '겨울방학', '개학식']))
})
describe('놀이에서 따라온 학교', () => {
  it('코드만 떼고 나머지 해시는 남긴다 · 꼴이 틀리면 버린다', () => {
    expect(schoolFromHash('#sch=7134103')).toEqual({ code: '7134103', rest: '' })
    expect(schoolFromHash('#a=1&sch=7134103')).toEqual({ code: '7134103', rest: '#a=1' })
    expect(schoolFromHash('#sch=<b>')).toEqual({ code: '', rest: '' })
    expect(schoolFromHash('#popular')).toEqual({ code: '', rest: '#popular' })
  })
  it('학교 목록의 모든 시도를 교육청 코드로 되돌릴 수 있다', () => {
    for (const q of ['중앙', '남', '세종', '제주', '동']) for (const h of searchSchools(q, '', 400) as { region: string; sido: string }[]) expect(officeOf(h.region.split(' ')[0])).toBe(h.sido)
  })
  it.runIf(existsSync(KIT))('학교 목록 사본이 키트 정본과 같다', () => expect(readFileSync('src/lib/gb-school-search.js', 'utf8') === readFileSync(KIT, 'utf8')).toBe(true))
})
