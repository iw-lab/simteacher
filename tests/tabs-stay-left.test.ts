// 갈래 탭(교실 놀이·수업 보조 도구·선생님 도구·출시 전)은 네 화면 모두 같은 왼쪽 자리.
// 2026-12-10 사용자 «수업 보조 도구 누르면 옆에 있던 다른 탭들이 사라진다» — 홈만 왼쪽이고 나머지는
// 제목 뒤 justify-between 으로 오른쪽 끝에 붙어 탭이 화면 반대편으로 튀었다.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const PAGES = ['src/app/page.tsx', 'src/app/tools/page.tsx', 'src/app/teacher/page.tsx', 'src/app/preview/page.tsx']

describe('갈래 탭은 왼쪽 같은 자리', () => {
  for (const f of PAGES) {
    it(f, () => {
      const s = readFileSync(f, 'utf8')
      const tabs = s.indexOf('<SectionTabs')
      expect(tabs).toBeGreaterThan(0)
      const rowStart = s.lastIndexOf('<div className="', tabs)
      const rowOpenEnd = s.indexOf('>', rowStart)
      const row = s.slice(rowStart, rowOpenEnd)
      expect(row, '탭 줄에 justify-between 이 있으면 탭이 오른쪽 끝으로 튄다').not.toMatch(/justify-(between|end)/)
      const before = s.slice(rowOpenEnd + 1, tabs).replace(/\{\/\*[\s\S]*?\*\/\}/g, '').trim()
      expect(before, '탭 앞에 다른 요소가 있다').toBe('')
    })
  }
})
