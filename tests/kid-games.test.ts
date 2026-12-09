import { describe, expect, it } from 'vitest'
import { playUrl, safePulse, safeGames, thumbUrl, KID_GAMES_MAX } from '../src/lib/kid-games'

const ID = '3f2b8c1e-0a4d-4e5f-9a6b-7c8d9e0f1a2b'
describe('학생이 만든 게임(와일플레이 진열)', () => {
  it('대답 모양이 틀리면 칸째 숨김(null)', () => {
    expect(safeGames(null)).toBeNull(); expect(safeGames({ works: [] })).toBeNull(); expect(safeGames({ games: 'x' })).toBeNull()
    expect(safeGames({ games: [] })).toEqual([])
  })
  it('id 는 UUID 만 · 제목은 제어·방향 문자 빼고 30자 · 빈 제목 버림 · 200개까지', () => {
    const r = safeGames({ games: [
      { id: ID, title: ' 눈사람‮ 미로\u0000 ', at: 5, name: '홍길동', className: '5-1' },
      { id: '../../etc', title: 'x', at: 1 }, { id: ID.toUpperCase(), title: 'x' }, { id: ID, title: '​' }, { id: ID, title: 7 },
      { id: ID, title: '가'.repeat(40), at: 'z' },
    ] })
    expect(r).toEqual([{ id: ID, title: '눈사람 미로', at: 5, plays: 0, hot: 0, rank: 1 }, { id: ID, title: '가'.repeat(30), at: 0, plays: 0, hot: 0, rank: 2 }])
    expect(Object.keys(r![0])).toEqual(['id', 'title', 'at', 'plays', 'hot', 'rank'])   // 이름·반은 안 남긴다
    expect(safeGames({ games: Array.from({ length: 250 }, () => ({ id: ID, title: 'a' })) })!.length).toBe(KID_GAMES_MAX)
  })
  it('12-09 순위: 48시간 → 누적 → 최근 올린 순 · 1등부터 번호 · 놀이 수는 0 이상 정수만', () => {
    const g = (n: number, hot: unknown, plays: unknown, at: number) => ({ id: ID.slice(0, -1) + n, title: 't' + n, at, hot, plays })
    const r = safeGames({ games: [g(1, 0, 9, 9), g(2, 3, 1, 1), g(3, 3, 5, 1), g(4, -2, 'x', 5), g(5, 0, 9, 10)] })!
    expect(r.map((x) => x.title)).toEqual(['t3', 't2', 't5', 't1', 't4'])
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3, 4, 5])
    expect(r[4]).toMatchObject({ hot: 0, plays: 0 })
  })
  it('주소는 와일플레이 공개 경로만', () => {
    expect(thumbUrl(ID)).toBe('https://whileplay-111.pages.dev/api/showcase/' + ID + '/thumb')
    expect(playUrl(ID)).toBe('https://whileplay-111.pages.dev/show/' + ID)
  })
  it('12-09 운영 알림은 숫자 셋만 · 음수·소수·글자는 0', () => {
    expect(safePulse({ asks: 2, review: 1, flagged: 0, name: '가쌤' })).toEqual({ asks: 2, review: 1, flagged: 0 })
    expect(safePulse({ asks: -1, review: 1.5, flagged: 'x' })).toEqual({ asks: 0, review: 0, flagged: 0 })
    expect(safePulse(null)).toBeNull()
  })
})
