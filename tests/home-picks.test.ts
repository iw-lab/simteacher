// 첫 화면 고르기 — 선생님 «지금 교실은?»·학생 고르기 단추·오늘의 한 판(2027-01-02)
import { describe, expect, it } from 'vitest'
import { learningSites } from '../src/data/projects'
import { NOT_ON_PHONE, SITUATIONS } from '../src/data/situations'
import { gameSites } from '../src/lib/catalog'
import { ENOUGH, GRADES, SHOW, STUDENT_CHIPS, SUBJECTS, WHENS, fitsGrade, fitsSubject, fitsWhen, hash, pickTitle, rankMark, shuffleByDay, studentPicks, teacherPicks, teacherSites, todayPick, type Pick3 } from '../src/lib/home-picks'

const G = gameSites(learningSites)
const T = teacherSites(learningSites)
const p = (o: Partial<Pick3>): Pick3 => ({ when: [], grade: '', subject: '', ...o })
const DAYS = Array.from({ length: 40 }, (_, i) => `202701${String(i + 1).padStart(2, '0')}`)

describe('선생님 화면', () => {
  it('제목은 고른 말 그대로', () => {
    expect(pickTitle(p({ when: ['board'], grade: '34' }))).toBe('다 같이 칠판으로 하는 3·4학년 놀이')
    expect(pickTitle(p({ when: ['short', 'pair'], subject: '수학' }))).toBe('짝이랑, 10분 안에 하는 수학 놀이')
    expect(pickTitle(p({}))).toBe('오늘의 놀이')
  })
  it('겹쳐 고르면 딱 맞는 것은 다 맞는 것만', () => {
    const r = teacherPicks(T, p({ when: ['board', 'short'], grade: '34' }), 'd')
    expect(r.exact.length).toBeGreaterThanOrEqual(ENOUGH); expect(r.fill).toEqual([]); expect(r.note).toBe('')
    for (const s of r.exact) expect(fitsWhen(s.slug, 'board') && fitsWhen(s.slug, 'short') && fitsGrade(s.slug, '34'), s.slug).toBe(true)
  })
  it('어떻게 골라도 빈 화면이 없고, 과목은 절대 안 버리고, 학년은 그 과목·학년 놀이가 있으면 지킨다', () => {
    let filled = 0
    for (let m = 0; m < 16; m++) for (const g of ['', ...GRADES.map((x) => x.key)] as Pick3['grade'][]) for (const s of ['', ...SUBJECTS] as Pick3['subject'][]) {
      const q = p({ when: WHENS.filter((_, i) => Math.floor(m / 2 ** i) % 2 === 1).map((w) => w.key), grade: g, subject: s })
      const r = teacherPicks(T, q, 'd'), all = [...r.exact, ...r.fill], tag = JSON.stringify(q)
      const same = T.filter((x) => x.url && (!s || fitsSubject(x, s)) && (!g || fitsGrade(x.slug, g)))
      expect(all.length, tag).toBeGreaterThan(0)
      expect(new Set(all.map((x) => x.slug)).size, tag).toBe(all.length)
      for (const x of all) { if (s) expect(fitsSubject(x, s), `${tag} ${x.slug}`).toBe(true); if (g && same.length) expect(fitsGrade(x.slug, g), `${tag} ${x.slug}`).toBe(true) }
      if (r.exact.length < ENOUGH) expect(all.length, tag).toBe(Math.min(SHOW, same.length || SHOW))
      expect(r.fill.length > 0, tag).toBe(r.note !== '')   // 채웠으면 꼭 말한다
      if (r.fill.length) filled++
    }
    expect(filled).toBeGreaterThan(0)
  })
  it('칠판 + 영어·사회 — 그 과목만 나오고, 모자라면 채운 것임을 말한다', () => {
    for (const s of ['영어', '사회'] as const) {
      const r = teacherPicks(T, p({ when: ['board'], subject: s }), 'd')
      expect(r.exact.length).toBeGreaterThan(0); expect(r.exact.length + r.fill.length).toBe(SHOW)
      expect(r.title).toBe(`다 같이 칠판으로 하는 ${s} 놀이`)
      expect(r.note).toBe(`딱 맞는 놀이는 ${r.exact.length}개예요. 나머지는 다른 방법으로 하는 ${s} 놀이로 채웠어요.`)
    }
    const none = teacherPicks(G, p({ when: ['board'], subject: '영어' }), 'd')   // 놀이만 있을 때 = 칠판용 영어 0개
    expect(none.exact).toEqual([]); expect(none.fill.length).toBe(SHOW); expect(none.title).toBe('영어 놀이')
    expect(none.note).toBe('칠판으로 하는 영어 놀이가 아직 없어서 다른 방법으로 하는 영어 놀이예요.')
  })
  it('그 과목·학년이 하나도 없을 때만 다른 학년 — 과목은 그대로', () => {
    const one = [{ slug: 'clue-finder', added: '', tags: ['수학'], url: 'https://x' }] as never[]
    const r = teacherPicks(one, p({ when: ['board'], grade: '12', subject: '수학' }), 'd')
    expect(r.fill.length).toBe(1); expect(r.note).toBe('1·2학년 수학 놀이가 아직 없어서 다른 학년 수학 놀이예요.')
  })
  it('칠판 하나로 쓰는 수업 도구도 추천에 든다 — 칠판용이 아닌 도구는 안 든다', () => {
    const added = T.filter((s) => !G.includes(s)).map((s) => s.slug).sort()
    expect(added).toEqual(['dokdo-log', 'english-listening-test', 'iwpick', 'modulab', 'ttobagi'])
    const seen = new Set(DAYS.flatMap((d) => teacherPicks(T, p({ when: ['board'] }), d).exact.slice(0, SHOW).map((s) => s.slug)))
    for (const s of added) expect(seen.has(s), s).toBe(true)
  })
  it('같은 날은 늘 같은 여덟 장, 날마다 다르다', () => {
    const l = teacherPicks(T, p({ when: ['board'] }), 'd').exact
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
  it('인기 순위 숫자 — 1위부터 안 건너뛰고, 끌어올린 것은 «새로», 안 눌린 곳·집계 없음은 숫자가 없다', () => {
    const m = studentPicks(G, 'hot', counts, now).slice(0, SHOW).map(rankMark)
    expect(m.filter((x) => typeof x === 'number')).toEqual(Array.from({ length: m.filter((x) => typeof x === 'number').length }, (_, i) => i + 1))
    expect(m[0]).toBe(1); expect(m.every((x) => x !== null)).toBe(true)
    const pan = todayPick(G, counts, '20270102')!.slug
    expect(studentPicks(G, 'hot', counts, now).map((s) => s.slug)).toContain(pan)   // 오늘의 한 판도 순위에 있다
    expect(studentPicks(G, 'hot', { kongkong: 5 }, now).map(rankMark).filter((x) => typeof x === 'number')).toEqual([1])
    expect(studentPicks(G, 'hot', null, now).every((s) => rankMark(s) === null)).toBe(true)
    expect(rankMark({ rank: 9, count: 3, promoted: true })).toBe('새로')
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
