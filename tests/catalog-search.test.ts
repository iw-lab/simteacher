/**
 * 교실 놀이 탭 찾기 칸 — 다른 세 탭(수업 보조 도구·선생님 도구·출시 전)도 같이 찾는다.
 * 2026-11-30 사용자 «교실놀이에서 검색하면 수업보조도구 선생님 도구 출시전 모두 검색되게».
 * 잡는 것: 찾기가 다시 교실 놀이 목록만 뒤지는 것 · 같은 카드가 두 번 서는 것 · 찾는 말 없이 다른 탭 카드가 쏟아지는 것.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { classToolSites, findElsewhere, findSites, findTitles, gameSites, isToolOnly, searchAll } from '../src/lib/catalog'
import { SEARCH_WORDS } from '../src/data/searchWords'
import { learningSites, teacherTools } from '../src/data/projects'
import { previewSites } from '../src/data/preview'

const ALL = { sites: learningSites, teacher: teacherTools, preview: previewSites }

describe('교실 놀이 찾기 — 모든 탭', () => {
  it('찾는 말이 없으면 다른 탭 것은 안 나온다', () => {
    for (const q of ['', '   ']) expect(findElsewhere(q, ALL)).toEqual({ tools: [], teacher: [], preview: [] })
  })
  it('도구뿐인 수업 보조 도구를 이름으로 찾는다(전부)', () => {
    const only = classToolSites(learningSites).filter((s) => isToolOnly(s))
    expect(only.length).toBeGreaterThan(3)
    for (const s of only) expect(findElsewhere(s.name, ALL).tools.map((x) => x.slug), s.name).toContain(s.slug)
  })
  it('선생님 도구를 이름으로 찾는다(전부)', () => {
    expect(teacherTools.length).toBeGreaterThan(0)
    for (const t of teacherTools) expect(findElsewhere(t.name, ALL).teacher.map((x) => x.slug), t.name).toContain(t.slug)
  })
  it('출시 전 것을 이름으로 찾는다(전부)', () => {
    expect(previewSites.length).toBeGreaterThan(0)
    for (const s of previewSites) expect(findElsewhere(s.name, ALL).preview.map((x) => x.slug), s.name).toContain(s.slug)
  })
  it('띄어쓰기·대소문자를 가리지 않는다', () => {
    const t = teacherTools[0]
    expect(findElsewhere(` ${t.name.toUpperCase().split('').join(' ')} `, ALL).teacher.map((x) => x.slug)).toContain(t.slug)
  })
  it('교실 놀이 쪽에 이미 선 카드는 다시 안 선다', () => {
    const games = new Set(gameSites(learningSites).map((s) => s.slug))
    for (const s of learningSites) {
      const here = findSites(gameSites(learningSites), s.name).map((x) => x.slug)
      const there = findElsewhere(s.name, ALL)
      for (const x of there.tools) expect(here, `${s.name} → ${x.slug}`).not.toContain(x.slug)
      for (const x of there.tools) expect(games.has(x.slug)).toBe(false)
    }
  })
  it('없는 말이면 어디서도 안 나온다', () => {
    const r = findElsewhere('zzqx없는말zzqx', ALL)
    expect(r.tools.length + r.teacher.length + r.preview.length).toBe(0)
  })
  it('홈 목록이 실제로 이 함수를 쓰고 세 칸을 그린다', () => {
    const src = readFileSync(new URL('../src/components/home/Catalog.tsx', import.meta.url), 'utf8')
    expect(src).toMatch(/searchAll\(q,/)
    for (const id of ['found-tools', 'found-teacher', 'found-preview']) expect(src).toContain(id)
  })
})

/** 2026-12-23 사용자 «게임 이름으로만 되니까 — 축구라고 치면 축구 게임이 검색되게는 할 수 없나» · 익명 선생님 «게임 검색 기능을 넣어 주세요»(전에도 있었는데 못 찾았다) */
describe('뜻으로 찾기', () => {
  const FULL = { games: gameSites(learningSites), ...ALL }
  const slugs = (q: string) => { const r = searchAll(q, FULL); return [...r.games, ...r.tools, ...r.teacher, ...r.preview].map((s) => s.slug) }
  it('올린 것은 전부 찾기 낱말이 있고, 목록에 없는 줄은 없다', () => {
    const all = [...learningSites, ...teacherTools, ...previewSites].map((s) => s.slug)
    expect(all.filter((s) => !SEARCH_WORDS[s]?.trim()), 'src/data/searchWords.ts 에 한 줄 더하기').toEqual([])
    expect(Object.keys(SEARCH_WORDS).filter((s) => !all.includes(s))).toEqual([])
  })
  it('찾기 낱말 하나하나로 그 놀이가 나온다', () => {
    const miss: string[] = []
    for (const [slug, words] of Object.entries(SEARCH_WORDS)) for (const w of words.split(' ')) if (!slugs(w).includes(slug)) miss.push(`${w} → ${slug}`)
    expect(miss).toEqual([])
  })
  it.each([
    ['축구', 'golden-whistle'], ['축구 게임', 'golden-whistle'], ['축구게임', 'golden-whistle'], ['야구', 'baton'], ['배구', 'kongkong'], ['테니스', 'racket-rush'],
    ['볼링', 'pinthunder'], ['골프', 'teeshot'], ['스키', 'seolbong'], ['양궁', 'hwalbaram'], ['자동차', 'dokkaebi-circuit'], ['구구단', 'gugu'], ['받아쓰기', 'ttobagi'],
    ['끝말잇기', 'kkeut-bomb'], ['마크', 'blocknuri'], ['무서운 게임', 'gwisin-dungeon'], ['땅 따먹기', 'spanland'], ['영어단어', 'english-word-hunt-rpg'], ['급식', 'schooldesk'], ['생기부', 'ssamgibu'],
  ])('«%s» → %s', (q, slug) => { expect(slugs(q)).toContain(slug) })
  it('정확히 그 놀이인 것이 맨 앞 · 엉뚱한 것이 안 섞인다', () => {
    expect(slugs('축구')).toEqual(['golden-whistle'])
    expect(slugs('바둑')[0]).toBe('bansang-baduk')
    expect(slugs('미로')[0]).toBe('maze-escape')
  })
  it('«게임»·«놀이»만 치면 교실 놀이 전부', () => { for (const q of ['게임', '놀이', ' ']) expect(searchAll(q, FULL).games.length).toBe(FULL.games.length) })
  it('아직 없는 운동은 다른 운동을 대신 — 그렇다고 밝힌다', () => {
    const r = searchAll('농구', FULL)
    expect(r.instead).toBe(true)
    expect(r.games.length).toBeGreaterThan(4)
    expect(searchAll('축구', FULL).instead).toBe(false)
  })
  it('처음 보이는 추천 말은 전부 결과가 있다', () => {
    const src = readFileSync(new URL('../src/components/home/SearchPanel.tsx', import.meta.url), 'utf8')
    const hints = [...src.match(/HINTS = \[(.*?)\]/)![1].matchAll(/'([^']+)'/g)].map((m) => m[1])
    expect(hints.length).toBeGreaterThan(4)
    for (const h of hints) { const r = searchAll(h, FULL); expect(r.total, h).toBeGreaterThan(0); expect(r.instead, h).toBe(false) }
  })
  it('학생이 만든 것은 제목으로 — 빈 말이면 안 나온다', () => {
    const L = [{ title: '농구 골 넣기' }, { title: '로블록스' }]
    expect(findTitles(L, '농구 게임')).toEqual([L[0]])
    expect(findTitles(L, '')).toEqual([])
  })
})
