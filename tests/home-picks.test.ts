// 첫 화면 고르기 — 선생님 «지금 교실은?»·학생 고르기 단추·오늘의 한 판(2027-01-02)
import { describe, expect, it } from 'vitest'
import { learningSites } from '../src/data/projects'
import { NOT_ON_PHONE, SITUATIONS } from '../src/data/situations'
import { gameSites } from '../src/lib/catalog'
import { GRADES, SHOW, STUDENT_CHIPS, SUBJECTS, WHENS, fitsGrade, fitsWhen, hash, pickTitle, shuffleByDay, studentPicks, teacherPicks, todayPick, type Pick3 } from '../src/lib/home-picks'

const G = gameSites(learningSites)
const p = (o: Partial<Pick3>): Pick3 => ({ when: [], grade: '', subject: '', ...o })
const DAYS = Array.from({ length: 40 }, (_, i) => `202701${String(i + 1).padStart(2, '0')}`)

describe('선생님 화면', () => {
  it('제목은 고른 말 그대로', () => {
    expect(pickTitle(p({ when: ['board'], grade: '34' }))).toBe('다 같이 칠판으로 하는 3·4학년 놀이')
    expect(pickTitle(p({ when: ['short', 'pair'], subject: '수학' }))).toBe('짝이랑, 10분 안에 하는 수학 놀이')
    expect(pickTitle(p({}))).toBe('오늘의 놀이')
  })
  it('겹쳐 고르면 다 맞는 것만', () => {
    const r = teacherPicks(G, p({ when: ['board', 'short'], grade: '34' }))
    expect(r.list.length).toBeGreaterThan(0); expect(r.dropped).toEqual([])
    for (const s of r.list) expect(fitsWhen(s.slug, 'board') && fitsWhen(s.slug, 'short') && fitsGrade(s.slug, '34'), s.slug).toBe(true)
  })
  it('어떻게 골라도 빈 화면이 없고, 조건을 뺐으면 무엇을 뺐는지 말한다', () => {
    let loosened = 0
    for (let m = 0; m < 16; m++) for (const g of ['', ...GRADES.map((x) => x.key)] as Pick3['grade'][]) for (const s of ['', ...SUBJECTS] as Pick3['subject'][]) {
      const q = p({ when: WHENS.filter((_, i) => Math.floor(m / 2 ** i) % 2 === 1).map((w) => w.key), grade: g, subject: s })
      const r = teacherPicks(G, q)
      expect(r.list.length, JSON.stringify(q)).toBeGreaterThan(0)
      const size = (x: Pick3) => x.when.length + (x.grade ? 1 : 0) + (x.subject ? 1 : 0)
      expect(size(q) - size(r.used)).toBe(r.dropped.length)
      if (r.dropped.length) loosened++
    }
    expect(loosened).toBeGreaterThan(0)   // 안내 길이 실제로 쓰인다
  })
  it('맞는 것이 하나도 없으면 하나만 풀어 본다', () => {
    const one = [{ slug: 'iwpick', added: '', tags: [], url: 'https://x' }] as never[]
    expect(teacherPicks(one, p({ when: ['board'], subject: '수학' })).dropped).toEqual(['수학'])
  })
  it('같은 날은 늘 같은 여덟 장, 날마다 다르다', () => {
    const l = teacherPicks(G, p({ when: ['board'] })).list
    expect(l.length).toBeGreaterThan(SHOW)
    const of = (d: string) => shuffleByDay(l, d).slice(0, SHOW).map((s) => s.slug).join()
    expect(of('20270102')).toBe(of('20270102'))
    expect(new Set(DAYS.map(of)).size).toBe(DAYS.length)
    const seen = new Set(DAYS.flatMap((d) => of(d).split(',')))
    expect(seen.size).toBe(l.length)   // 한쪽으로 쏠려 영영 안 나오는 곳이 없다
  })
})

describe('학생 화면', () => {
  const now = Date.parse('2027-01-02T09:00:00+09:00')
  const counts = Object.fromEntries(G.map((s, i) => [s.slug, 1000 - i]))
  it('단추마다 카드가 여덟 장 나온다', () => {
    for (const c of STUDENT_CHIPS) for (const n of [counts, null]) expect(studentPicks(G, c.key, n, now, '12').length, c.key).toBeGreaterThanOrEqual(SHOW)
  })
  it('인기는 누른 수 차례 — 1등이 맨 앞', () => {
    expect(studentPicks(G, 'hot', { kongkong: 9999 }, now)[0].slug).toBe('kongkong')
  })
  it('혼자서 칸에 여럿이 있어야 되는 곳이 없고, 친구랑 칸에 방 놀이가 있다', () => {
    const solo = studentPicks(G, 'solo', counts, now).map((s) => s.slug)
    for (const s of ['song-title-singer-quiz', 'yutdash', 'parabola-crew']) expect(solo).not.toContain(s)
    expect(studentPicks(G, 'friends', counts, now).map((s) => s.slug)).toContain('kkeut-bomb')
  })
  it('오늘의 한 판 — 인기 위 20곳 안 · 폰에서 되는 것 · 하루 내내 같고 날마다 바뀐다', () => {
    const top = new Set(G.slice(0, 20).map((s) => s.slug))
    const got = DAYS.map((d) => todayPick(G, counts, d)!.slug)
    for (const s of got) { expect(top.has(s), s).toBe(true); expect(NOT_ON_PHONE.has(s)).toBe(false); expect(SITUATIONS[s].when).toContain('device') }
    expect(new Set(got).size).toBeGreaterThan(6)
    expect(todayPick([...G].reverse(), counts, '20270102')!.slug).toBe(todayPick(G, counts, '20270102')!.slug)
    expect(todayPick(G, null, '20270102')).not.toBeNull()   // 집계를 못 읽어도 빈칸이 아니다
    expect(todayPick(G, {}, '20270102')).not.toBeNull()
  })
  it('섞는 수는 고르게 퍼진다', () => {
    const n = [0, 0, 0, 0, 0]
    for (let i = 0; i < 1000; i++) n[hash(`pan|${i}`) % 5]++
    for (const x of n) expect(x).toBeGreaterThan(140)
  })
})
