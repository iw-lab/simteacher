import { describe, it, expect } from 'vitest'
import { PREVIEW_GROUPS, previewGroupsShown, previewSites } from '../src/data/preview'

// 2026-11-26 사용자 «출시전도 최근걸 맨 위로 올라가게 배치» — 갈래마다 올린 때가 늦은 것이 앞.
describe('출시 전 칸 — 최근 것이 맨 위', () => {
  it('갈래마다 added 내림차순', () => {
    for (const g of PREVIEW_GROUPS) {
      const a = previewSites.filter((s) => s.kind === g.kind).map((s) => s.added)
      expect(a).toEqual([...a].sort((x, y) => y.localeCompare(x)))
    }
  })
  it('노래 듣고 제목 가수 맞추기는 게임 칸으로 옮겼다 — 출시 전에 다시 넣지 않는다(2026-12-14 사용자 «출시전 말고 게임탭에»)', () => {
    expect(previewSites.some((s) => s.slug === 'song-title-singer-quiz')).toBe(false)
  })
  it('가장 늦게 올린 주사위 땅사기가 «배우고 만들기» 묶음 첫 칸 — 2026-12-22 사용자 «미출시 맨위에»', () => {
    expect(previewSites.filter((s) => s.kind === 'learn')[0].slug).toBe('dice-land-buy-board')
    expect(previewSites.filter((s) => s.kind === 'learn')[1].slug).toBe('englishstep')
  })
  it('온라인 3D 게임이 탭 맨 위, 그다음 어휘왕국 — 2026-12-22 사용자 «선행쌤 출시전 맨위에»', () => {
    expect(previewSites[0].slug).toBe('online-3d-rpg')
    expect(previewSites[1].slug).toBe('eohwi-wangguk')
    expect(previewGroupsShown[0].kind).toBe(previewSites[0].kind)
  })
  it('올린 때는 모두 날짜·시각 꼴', () => {
    for (const s of previewSites) expect(s.added).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
})
