/**
 * 교실 놀이 탭 찾기 칸 — 다른 세 탭(수업 보조 도구·선생님 도구·출시 전)도 같이 찾는다.
 * 2026-11-30 사용자 «교실놀이에서 검색하면 수업보조도구 선생님 도구 출시전 모두 검색되게».
 * 잡는 것: 찾기가 다시 교실 놀이 목록만 뒤지는 것 · 같은 카드가 두 번 서는 것 · 찾는 말 없이 다른 탭 카드가 쏟아지는 것.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { classToolSites, findElsewhere, findSites, gameSites, isToolOnly } from '../src/lib/catalog'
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
    expect(src).toMatch(/findElsewhere\(q,/)
    for (const id of ['found-tools', 'found-teacher', 'found-preview']) expect(src).toContain(id)
  })
})
