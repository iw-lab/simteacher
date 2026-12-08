import { describe, expect, it } from 'vitest'
import { playUrl, safeGames, thumbUrl, KID_GAMES_MAX } from '../src/lib/kid-games'

const ID = '3f2b8c1e-0a4d-4e5f-9a6b-7c8d9e0f1a2b'
describe('학생이 만든 게임(와일플레이 진열)', () => {
  it('대답 모양이 틀리면 칸째 숨김(null)', () => {
    expect(safeGames(null)).toBeNull(); expect(safeGames({ works: [] })).toBeNull(); expect(safeGames({ games: 'x' })).toBeNull()
    expect(safeGames({ games: [] })).toEqual([])
  })
  it('id 는 UUID 만 · 제목은 제어·방향 문자 빼고 30자 · 빈 제목 버림 · 50개까지', () => {
    const r = safeGames({ games: [
      { id: ID, title: ' 눈사람‮ 미로\u0000 ', at: 5, name: '홍길동', className: '5-1' },
      { id: '../../etc', title: 'x', at: 1 }, { id: ID.toUpperCase(), title: 'x' }, { id: ID, title: '​' }, { id: ID, title: 7 },
      { id: ID, title: '가'.repeat(40), at: 'z' },
    ] })
    expect(r).toEqual([{ id: ID, title: '눈사람 미로', at: 5 }, { id: ID, title: '가'.repeat(30), at: 0 }])
    expect(Object.keys(r![0])).toEqual(['id', 'title', 'at'])   // 이름·반은 안 남긴다
    expect(safeGames({ games: Array.from({ length: 80 }, () => ({ id: ID, title: 'a' })) })!.length).toBe(KID_GAMES_MAX)
  })
  it('주소는 와일플레이 공개 경로만', () => {
    expect(thumbUrl(ID)).toBe('https://whileplay-111.pages.dev/api/showcase/' + ID + '/thumb')
    expect(playUrl(ID)).toBe('https://whileplay-111.pages.dev/show/' + ID)
  })
})
