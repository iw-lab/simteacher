// 첫 화면 꼬리표(«지금 교실은?»·학년) — 새 놀이를 올리면서 꼬리표를 빠뜨리면 선생님 화면에 영영 안 나온다(2027-01-02)
import { describe, expect, it } from 'vitest'
import { learningSites } from '../src/data/projects'
import { NOT_ON_PHONE, SITUATIONS, UNSURE } from '../src/data/situations'

const slugs = learningSites.map((s) => s.slug)
describe('꼬리표', () => {
  it('등재한 곳마다 한 줄씩 있다 — 빠졌으면 소개를 읽고 src/data/situations.ts 에 적는다', () => {
    expect(slugs.filter((s) => !Object.hasOwn(SITUATIONS, s))).toEqual([])
    expect(Object.keys(SITUATIONS).filter((s) => !slugs.includes(s)), '목록에서 내린 곳').toEqual([])
  })
  it('상황은 하나 이상 · 학년은 1~6 · 못 정한 것은 까닭이 적혀 있고 달려 있지 않다', () => {
    for (const [slug, s] of Object.entries(SITUATIONS)) {
      expect(s.when.length, slug).toBeGreaterThan(0)
      expect(new Set(s.when).size, slug).toBe(s.when.length)
      if (s.grade) { expect(s.grade[0], slug).toBeGreaterThanOrEqual(1); expect(s.grade[1], slug).toBeLessThanOrEqual(6); expect(s.grade[0], slug).toBeLessThanOrEqual(s.grade[1]) }
      else expect(UNSURE[slug]?.some((u) => u.tag === 'grade'), `${slug} 학년을 못 정했으면 UNSURE 에`).toBe(true)
    }
    for (const [slug, l] of Object.entries(UNSURE)) for (const u of l) {
      expect(slugs, slug).toContain(slug); expect(u.why.length, slug).toBeGreaterThan(5)
      if (u.tag === 'grade') expect(SITUATIONS[slug].grade).toBeNull(); else expect(SITUATIONS[slug].when, slug).not.toContain(u.tag)
    }
    for (const s of NOT_ON_PHONE) expect(slugs).toContain(s)
  })
  it('학년이 카드의 대상 글과 어긋나지 않는다(초등 N~M학년이라고 적힌 곳)', () => {
    const bad: string[] = []
    for (const s of learningSites) {
      const m = s.target.match(/^초등 (\d)~(\d)학년/)
      const g = SITUATIONS[s.slug]?.grade
      if (m && g && (g[0] !== Number(m[1]) || g[1] !== Number(m[2]))) bad.push(`${s.slug}: ${g} ↔ ${s.target}`)
    }
    expect(bad).toEqual([])
  })
})
