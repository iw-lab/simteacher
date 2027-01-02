import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { RECENT_KEY, RECENT_MAX, RECENT_SHOW, clearRecent, pushRecent, removeRecent, readRecent, resolveRecent } from '../src/lib/recent'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }
}

describe('최근 실행(이 컴퓨터만)', () => {
  it('최근 것이 맨 앞 · 다시 열면 앞으로 옮김(중복 없음)', () => {
    const s = mem()
    pushRecent('a', s); pushRecent('b', s); pushRecent('a', s)
    expect(readRecent(s)).toEqual(['a', 'b'])
  })
  it(`${RECENT_MAX}개까지만 남김`, () => {
    const s = mem()
    for (let i = 0; i < 20; i++) pushRecent(`g${i}`, s)
    const r = readRecent(s)
    expect(r.length).toBe(RECENT_MAX)
    expect(r[0]).toBe('g19')
  })
  it('이상한 slug·깨진 값은 버림', () => {
    const s = mem()
    pushRecent('../x', s); pushRecent('<script>', s)
    expect(readRecent(s)).toEqual([])
    s.setItem(RECENT_KEY, '{nope'); expect(readRecent(s)).toEqual([])
    s.setItem(RECENT_KEY, JSON.stringify({ a: 1 })); expect(readRecent(s)).toEqual([])
    s.setItem(RECENT_KEY, JSON.stringify(['ok', 7, 'ok', 'Bad Slug'])); expect(readRecent(s)).toEqual(['ok'])
  })
  it('저장소가 막혀도 터지지 않음', () => {
    const bad = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => { throw new Error('x') } }
    expect(() => pushRecent('a', bad)).not.toThrow()
    expect(() => clearRecent(bad)).not.toThrow()
    expect(readRecent(null)).toEqual([])
  })
  it('지우기', () => {
    const s = mem(); pushRecent('a', s); clearRecent(s)
    expect(readRecent(s)).toEqual([])
  })
  it('하나만 지우기(×) — 나머지 순서 유지 · 없는 것·막힌 저장소는 조용히', () => {
    const s = mem(); pushRecent('a', s); pushRecent('b', s); pushRecent('c', s)
    removeRecent('b', s)
    expect(readRecent(s)).toEqual(['c', 'a'])
    removeRecent('zz', s)
    expect(readRecent(s)).toEqual(['c', 'a'])
    const bad = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => { throw new Error('x') } }
    expect(() => removeRecent('a', bad)).not.toThrow()
  })
  it('칸마다 × 버튼이 있고 removeRecent 를 부른다', () => {
    const c = readFileSync('src/components/home/RecentStrip.tsx', 'utf8')
    expect(c).toContain('data-testid="recent-remove"')
    expect(c).toContain('removeRecent(site.slug)')
  })
  it(`목록에 없거나 주소 없는 작품은 빼고 ${RECENT_SHOW}개까지 · 순서 유지`, () => {
    const sites = Array.from({ length: 15 }, (_, i) => ({ slug: `g${i}`, url: i === 3 ? undefined : `https://x/${i}` }))
    const r = resolveRecent(['gone', 'g3', ...sites.map((x) => x.slug)], sites)
    expect(r.length).toBe(RECENT_SHOW)
    expect(r[0].slug).toBe('g0')
    expect(r.map((x) => x.slug)).not.toContain('g3')
  })
  it('모든 카드 클릭(recordClick)이 최근 실행에 남긴다 · 홈 두 화면은 «이어서 하기»(아래 줄은 겹쳐서 뺌), 도구 판에는 줄', () => {
    const c = readFileSync('src/lib/community.ts', 'utf8')
    expect(c.slice(c.indexOf('export function recordClick'), c.indexOf('export function recordClick') + 300)).toContain('pushRecent(slug)')
    expect(readFileSync('src/app/page.tsx', 'utf8')).not.toContain('<RecentStrip')
    expect(readFileSync('src/components/home/TeacherHome.tsx', 'utf8')).toContain('<ContinueTiles')
    expect(readFileSync('src/components/home/StudentHome.tsx', 'utf8')).toContain('<ContinueTiles')
    expect(readFileSync('src/app/tools/page.tsx', 'utf8')).toContain('<RecentStrip')
  })
})
