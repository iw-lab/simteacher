// 쪽을 옮겨도 메뉴가 그 자리에 있다.
// 2026-12-10 사용자 «수업 보조 도구 누르면 옆에 있던 다른 탭들이 사라진다» — 그때는 쪽마다 탭 줄을 따로 그려 자리가 튀었다.
// 2027-01-02 탭 줄을 머리글 메뉴 하나로 합쳤다 → 쪽마다 따로 그리는 메뉴가 다시 생기지 않고, 메뉴는 모든 쪽이 같이 쓰는 머리글에만 있다.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mainMenu, moreMenu } from '../src/data/siteConfig'

const PAGES = ['src/app/page.tsx', 'src/app/tools/page.tsx', 'src/app/teacher/page.tsx', 'src/app/preview/page.tsx']
describe('메뉴는 머리글 한 곳', () => {
  for (const f of PAGES) it(`${f} 에 따로 그린 탭 줄이 없다`, () => {
    const s = readFileSync(f, 'utf8')
    expect(s).not.toMatch(/SectionTabs|<nav\b|data-testid="tab-/)
  })
  it('머리글은 쪽 틀(layout)에서 한 번', () => expect(readFileSync('src/app/layout.tsx', 'utf8').match(/<Header \/>/g)?.length).toBe(1))
  it('전에 머리글·탭에 있던 쪽이 하나도 안 빠졌고 모두 실제로 있는 쪽이다', () => {
    const all = [...mainMenu, ...moreMenu].map((m) => m.href.replace(/\/$/, '') || '/')
    for (const h of ['/', '/tools', '/teacher', '/preview', '/library', '/music', '/about', '/portfolio', '/blog', '/contact', '/ranks', '/wish']) expect(all, h).toContain(h)
    for (const h of all) if (!h.includes('#') && h !== '/') expect(existsSync(`src/app${h}/page.tsx`), h).toBe(true)
    expect(mainMenu.map((m) => m.label)).toEqual(['놀이', '수업 도구', '선생님 도구'])
  })
  it('내 티어·화면 밝기·방문 수·주인 탭은 «더 보기» 안에 늘 그려져 있다(숨김)', () => {
    const h = readFileSync('src/components/layout/Header.tsx', 'utf8')
    const panel = h.slice(h.indexOf('id="more-panel"'))
    expect(panel).toMatch(/hidden=\{!open\}/)
    for (const c of ['<TierCode />', '<ThemeButton', '<VisitCounter', '<OwnerNovelTab />']) expect(panel, c).toContain(c)
  })
})
