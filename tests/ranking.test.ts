/**
 * 홈 맨 위 인기 순위·아래 새로 올린 순서 — 2026-10-23 사용자 «인기 순서대로 1등부터 마지막 순위까지 · 아래는 새로 올린 순서대로».
 */
import { describe, expect, it } from 'vitest'
import { freshKind, lastNews, newestFirst, newsFirst, placeFresh, rankByClicks, rankSongs, shelfOrder, songsNewestFirst, sumWindow, window48 } from '../src/lib/ranking'
import { learningSites, teacherTools } from '../src/data/projects'

describe('인기 순위', () => {
  it('클릭 많은 순서 · 한 번도 안 눌린 곳도 맨 뒤까지 빠짐없이', () => {
    const all = [...learningSites, ...teacherTools]
    const r = rankByClicks(all, { hobakbul: 3, vocaworm: 40, gugu: 12 })
    expect(r.length).toBe(all.length)
    expect(r.slice(0, 3).map((s) => s.slug)).toEqual(['vocaworm', 'gugu', 'hobakbul'])
    expect(r.map((s) => s.rank)).toEqual(all.map((_, i) => i + 1))
    for (let i = 1; i < r.length; i++) expect(r[i - 1].count).toBeGreaterThanOrEqual(r[i].count)
  })
  it('같은 수끼리는 새로 올린 곳이 앞', () => {
    const r = rankByClicks(
      [{ slug: 'a', added: '2026-07-01T00:00' }, { slug: 'b', added: '2026-10-01T00:00' }],
      {}
    )
    expect(r.map((s) => s.slug)).toEqual(['b', 'a'])
  })
})

describe('새로 올린 순서', () => {
  it('학습 사이트마다 올린 때가 있다', () => {
    for (const s of learningSites) expect(s.added, s.slug).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
  it('가장 최근이 맨 앞', () => {
    const n = newestFirst(learningSites)
    for (let i = 1; i < n.length; i++) expect(n[i - 1].added >= n[i].added).toBe(true)
    expect(n[0].added).toBe(learningSites.map((s) => s.added).sort().at(-1)) // 새로 등재할 때마다 slug 를 고치지 않게
    expect(n.at(-1)!.added.startsWith('2026-07-22')).toBe(true)
  })
})

describe('최근 48시간', () => {
  // 2026-10-23 06:00 KST = 2026-10-22T21:00Z
  const now = Date.parse('2026-10-22T21:00:00Z')
  it('오늘·어제 전부, 그제는 창에 걸친 18시간 몫', () => {
    expect(window48(now)).toEqual([
      { day: '20261023', weight: 1 },
      { day: '20261022', weight: 1 },
      { day: '20261021', weight: 0.75 },
    ])
  })
  it('창 밖 날짜(사흘 전·누적)는 안 센다', () => {
    const c = sumWindow(
      [
        { date: '20261023', slug: 'a', count: 2 },
        { date: '20261022', slug: 'a', count: 3 },
        { date: '20261021', slug: 'a', count: 4 },
        { date: '20261020', slug: 'a', count: 100 },
        { date: '20261020', slug: 'b', count: 100 },
      ],
      window48(now)
    )
    expect(c).toEqual({ a: 8 })
  })
})

describe('음악감상실', () => {
  it('올린 때 사본이 있고 곡마다 날짜가 있다', async () => {
    const fs = await import('node:fs')
    const ad = JSON.parse(fs.readFileSync('public/music/added.json', 'utf8')) as Record<string, string>
    expect(Object.keys(ad).length).toBeGreaterThan(150)
    for (const [id, t] of Object.entries(ad)) expect(t, id).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
  it('가사 사본이 있고 노래마다 부르는 줄이 있다', async () => {
    const fs = await import('node:fs')
    const ly = JSON.parse(fs.readFileSync('public/music/lyrics.json', 'utf8')) as Record<string, string>
    expect(Object.keys(ly).length).toBeGreaterThan(150)
    for (const [id, t] of Object.entries(ly)) expect(t.split('\n').filter((l) => l.trim() && !/^\s*\[.*\]\s*$/.test(l)).length, id).toBeGreaterThanOrEqual(2)
  })
})

describe('서재 묶기', () => {
  const w = (slug: string, kind: 'comic' | 'novel' | 'book', series: string | null, tags?: string[]) => ({
    slug, kind, series, tags, title: slug, subtitle: '', cover: null, url: '', units: 1, publishedAt: 0,
  })
  it('시리즈별로 묶고 시리즈 안은 권 순서', async () => {
    const { groupBySeries } = await import('../src/components/library/Bookshelf')
    const g = groupBySeries([w('m-06', 'comic', '수학'), w('s-01', 'comic', '사회'), w('m-01', 'comic', '수학'), w('x', 'comic', null)])
    expect(g.map((x) => x.title)).toEqual(['수학', '사회', '학습만화'])
    expect(g[0].works.map((x) => x.slug)).toEqual(['m-01', 'm-06'])
  })
})

describe('음악감상실 순위', () => {
  const songs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
  const added = { a: '2026-09-01T00:00', b: '2026-10-11T00:00', c: '2026-10-10T00:00' }
  it('48시간 재생 많은 순 · 같으면 누적 · 그래도 같으면 새 곡 · 0회는 빠진다', () => {
    const r = rankSongs(songs, { a: 5, c: 2, b: 2 }, { a: 9, b: 3, c: 7 }, added)
    expect(r.map((s) => s.id)).toEqual(['a', 'c', 'b'])
    expect(r.map((s) => s.rank)).toEqual([1, 2, 3])
    expect(rankSongs(songs, {}, { d: 1, b: 1 }, added).map((s) => s.id)).toEqual(['b', 'd'])
    expect(rankSongs(songs, {}, {}, added)).toEqual([])
  })
  it('아래 목록은 올린 순서 — 최근이 앞, 모르는 곡은 맨 뒤', () => {
    expect(songsNewestFirst(songs, added).map((s) => s.id)).toEqual(['b', 'c', 'a', 'd'])
  })
})

describe('내 플레이리스트', () => {
  it('담으면 맨 뒤에 붙고 다시 누르면 빠진다', async () => {
    const { toggleId } = await import('../src/lib/ranking')
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleId(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
  })
  it('마지막 곡 다음은 첫 곡 — 그 목록만 계속 돈다', async () => {
    const { nextIndex } = await import('../src/lib/ranking')
    expect(nextIndex(3, 2, 1)).toBe(0)
    expect(nextIndex(3, 0, -1)).toBe(2)
    expect(nextIndex(3, -1, 1)).toBe(0)
    expect(nextIndex(0, 0, 1)).toBe(-1)
  })
})

describe('서재 인기 순위', () => {
  it('48시간 많은 순 · 같으면 누적 · 같으면 새 책 · 0번인 책도 맨 뒤까지 전부', async () => {
    const { rankBooks } = await import('../src/lib/ranking')
    const b = [{ slug: 'a', publishedAt: 1 }, { slug: 'b', publishedAt: 3 }, { slug: 'c', publishedAt: 2 }, { slug: 'd', publishedAt: 4 }]
    const r = rankBooks(b, { a: 2, c: 2 }, { a: 5, c: 9 })
    expect(r.map((x) => x.slug)).toEqual(['c', 'a', 'd', 'b'])
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3, 4])
  })
})

describe('새로 만든·새로 고친 곳을 순위 줄에(2026-12-25)', () => {
  const now = Date.parse('2026-12-25T12:00:00+09:00')
  const old = (i: number) => ({ slug: `o${i}`, added: '2026-08-01T00:00' })
  const base = [...Array.from({ length: 12 }, (_, i) => old(i)),
    { slug: 'n1', added: '2026-12-20T10:00' },
    { slug: 'u1', added: '2026-09-01T00:00', updated: '2026-12-24' },
    { slug: 'stale', added: '2026-09-01T00:00', updated: '2026-12-01' }]
  const counts = Object.fromEntries(base.map((s, i) => [s.slug, 100 - i]))
  it('14일 안에 올림 = new · 14일 안에 고침 = updated · 오래됐거나 앞날이면 없음', () => {
    expect(freshKind({ added: '2026-12-20T10:00', updated: '2026-12-24' }, now)).toBe('new')
    expect(freshKind({ added: '2026-09-01T00:00', updated: '2026-12-24' }, now)).toBe('updated')
    expect(freshKind({ added: '2026-09-01T00:00', updated: '2026-12-01' }, now)).toBe(null)
    expect(freshKind({ added: '2027-01-09T00:00' }, now)).toBe(null)
  })
  it('새로 나옴이 새 소식보다 앞 · 새 소식끼리는 48시간 클릭 많은 순(2026-12-28)', () => {
    const l = [{ slug: 'u-few', added: '2026-08-01T00:00', updated: '2026-12-25' }, { slug: 'u-many', added: '2026-08-01T00:00', updated: '2026-12-15' }, { slug: 'n-old', added: '2026-12-13T00:00' },
      { slug: 'n-late', added: '2026-12-24T00:00' }, { slug: 'n-fixed', added: '2026-12-20T00:00', updated: '2026-12-25' }, { slug: 'rest', added: '2026-08-02T00:00' }]
    expect(shelfOrder(l, { 'u-few': 1, 'u-many': 90, rest: 999 }, now).map((s) => s.slug)).toEqual(['n-late', 'n-fixed', 'n-old', 'u-many', 'u-few', 'rest'])
    expect(shelfOrder(learningSites, {}, now).length).toBe(learningSites.length)
    const top = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`t${i}`, 1000 - i]))
    const r = placeFresh(rankByClicks([...Object.keys(top).map((slug) => ({ slug, added: '2026-08-01T00:00' })), ...l], { ...top, 'u-few': 1, 'u-many': 90, rest: 5 }), now)
    const at = (slug: string) => r.findIndex((s) => s.slug === slug), lifted = r.filter((s) => s.promoted).map((s) => s.fresh)
    expect(lifted.slice(0, 3)).toEqual(['new', 'new', 'new'])
    expect(at('u-many')).toBeLessThan(at('u-few'))
  })
  it('3칸마다 · 새로 나옴 먼저 · 당겨 온 것만 promoted · 빠짐·겹침 없음 · 나머지는 순위 그대로', () => {
    const r = placeFresh(rankByClicks(base, counts), now)
    expect([r[2].slug, r[5].slug]).toEqual(['n1', 'u1'])
    expect(r.filter((s) => s.promoted).map((s) => s.slug)).toEqual(['n1', 'u1'])
    expect(new Set(r.map((s) => s.slug)).size).toBe(base.length)
    const rest = r.filter((s) => !s.promoted).map((s) => s.rank)
    expect(rest).toEqual([...rest].sort((a, b) => a - b))
  })
  it('앞 7등 안에 든 새 것은 제 순위 그대로', () => {
    const r = placeFresh(rankByClicks(base, { ...counts, n1: 999 }), now)
    expect(r[0]).toMatchObject({ slug: 'n1', rank: 1, promoted: false, fresh: 'new' })
  })
  it('진짜 목록에서도 한 곳도 안 빠진다 · 고친 날은 올린 날보다 늦다', () => {
    expect(placeFresh(rankByClicks(learningSites, {}), now).length).toBe(learningSites.length)
    for (const s of learningSites) if (s.updated) expect(s.updated > s.added.slice(0, 10), s.slug).toBe(true)
  })
  it('목록은 크게 고친 곳도 앞으로', () => {
    const n = newsFirst(learningSites)
    for (let i = 1; i < n.length; i++) expect(lastNews(n[i - 1]) >= lastNews(n[i])).toBe(true)
  })
})
