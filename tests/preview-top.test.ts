import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { previewGroupsShown, previewSites } from '../src/data/preview'

// 2026-12-22 사용자 «일단 미출시 맨위에 올려줘. 선행쌤..» — 탭 맨 위 = 가장 늦게 올린 카드.
// 갈래가 고정 순서면 «놀며 배우기» 카드는 아무리 늦게 올려도 둘째 묶음에 묻힌다.
describe('출시 전 탭 맨 위 = 가장 늦게 올린 카드', () => {
  it('첫 묶음의 첫 카드가 전체에서 가장 늦게 올린 것', () => {
    const first = previewSites.filter((s) => s.kind === previewGroupsShown[0].kind)[0]
    expect(first.slug).toBe(previewSites[0].slug)
  })
  it('화면(PreviewBoard)이 그 순서로 그린다', () => {
    expect(readFileSync('src/components/preview/PreviewBoard.tsx', 'utf8')).toContain('previewGroupsShown.map(')
  })
})
