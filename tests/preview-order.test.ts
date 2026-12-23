import { describe, it, expect } from 'vitest'
import { learningSites } from '../src/data/projects'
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
  it('주사위 땅사기는 정식 칸으로 옮겼다 — 출시 전에 다시 넣지 않는다(2026-12-22 사용자 «정식으로 올려»)', () => {
    expect(previewSites.some((s) => s.slug === 'dice-land-buy-board')).toBe(false)
  })
  it('온라인 3D 게임이 탭 맨 위 — 2026-12-22 사용자 «선행쌤 출시전 맨위에»', () => {
    expect(previewSites[0].slug).toBe('online-3d-rpg')
    expect(previewGroupsShown[0].kind).toBe(previewSites[0].kind)
  })
  it('어휘왕국 키우기는 정식 칸으로 옮겼다 — 출시 전에 다시 넣지 않는다(2026-12-22 사용자 «선행쌤에 정식으로 올려»)', () => {
    expect(previewSites.some((s) => s.slug === 'eohwi-wangguk')).toBe(false)
  })
  it('영어어휘 행성정복은 정식 칸에 있다 — 출시 전에 겹쳐 넣지 않는다(2026-12-23 사용자 «선행쌤에 올려정식으로»)', () => {
    expect(learningSites.some((s) => s.slug === 'english-word-planet')).toBe(true)
    expect(previewSites.some((s) => s.slug === 'english-word-planet')).toBe(false)
  })
  it('정식 카드 이름에 «게임»이 없다 — 첫 화면에 나와 학교 망이 사이트를 막는다. 긴 빌드 끝(check-filter-words)이 아니라 여기서 먼저 잡는다(2026-12-22)', () => {
    expect(learningSites.filter((s) => /게임|game/i.test(s.name)).map((s) => s.name)).toEqual([])
  })
  it('올린 때는 모두 날짜·시각 꼴', () => {
    for (const s of previewSites) expect(s.added).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
})
