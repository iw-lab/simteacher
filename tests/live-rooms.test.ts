// 지금 열린 온라인 방 — 2026-10-23 «학생들이 온라인방 찾으러 각 게임에 가지 않고 그곳에서 누르면 바로 입장».
// 첫 화면에 한 번만 그리고, 게시판이 엉뚱한 주소를 줘도 따라가지 않으며, 폴링은 서버비 원칙(≥15초)을 지킨다.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

import { safeRooms, safeWorlds, ROOMS_POLL_MS, onlineGames, orderRooms, WORLD_GAMES } from '../src/lib/live-rooms'
import { learningSites } from '../src/data/projects'

const LISTED = (g: string) => (g === 'racket-rush' ? 'https://tennis-battle.pages.dev' : undefined)
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const room = (o: object) => ({ g: 'racket-rush', title: '테니스 대결', code: 'AB12', n: 1, max: 2, since: 0, url: 'https://tennis-battle.pages.dev/?room=AB12', ...o })

describe('지금 열린 온라인 방', () => {
  it('첫 화면에 한 번 그린다(고르기 카드 옆·밑)', () => {
    const page = read('src/app/page.tsx')
    expect(page.match(/<LiveRooms\b/g)?.length).toBe(1)
    expect(page.indexOf('<StudentHome')).toBeLessThan(page.indexOf('<LiveRooms'))
  })
  it('등재 주소와 다른 호스트·https 아닌 주소는 버린다', () => {
    const ok = safeRooms({ rooms: [room({}), room({ url: 'https://evil.example/?room=AB12' }), room({ url: 'javascript:alert(1)' }), room({ url: 'http://racket-rush.vercel.app/?room=1' })] }, LISTED)
    expect(ok.map((r) => r.url)).toEqual(['https://tennis-battle.pages.dev/?room=AB12'])
    expect(safeRooms(null, LISTED)).toEqual([])
    // 등재 안 된 게임(목록에서 뺀 끝까지 진화 등)의 방은 안 띄운다 — 2026-11-04 썸네일 없는 방 3칸
    expect(safeRooms({ rooms: [room({ g: 'kkeutjinhwa', url: 'https://jinhwa.pages.dev/?room=X1' })] }, LISTED)).toHaveLength(0)
  })
  it('목록 폴링은 15초 이상 · 화면이 숨으면 안 읽는다', () => {
    expect(ROOMS_POLL_MS).toBeGreaterThanOrEqual(15_000)
    expect(read('src/components/community/LiveRooms.tsx')).toMatch(/if \(document\.hidden\) return/)
  })
  // 2026-12-10 «멀티 방도 게임 이름과 현재 숫자와 최대 숫자만 · 2줄 · 몇 분째 기다림 필요 없잖아»
  it('방 칸 = 두 줄(게임 이름 / 지금/최대 명) — 기다린 시간·게임 중 꼬리표 없음', () => {
    const src = read('src/components/community/LiveRooms.tsx')
    expect(src).toMatch(/\{r\.n\}\/\{r\.max\}명<\/span>/)
    expect(src).not.toMatch(/기다림|분째|roomStatus|중간 입장|모험 중/)
    expect(read('src/lib/live-rooms.ts')).not.toMatch(/분째 기다림/)
  })
  // 2026-12-14 사용자 «선행쌤 온라인 열린방.. 한줄에 두개식 나타내~ 지금은 한줄이잖아???»
  it('열린 방 목록 = 한 줄에 두 개씩(2칸 격자) — 옆으로 미는 한 줄·한 개씩 세로 줄이 아니다', () => {
    const ul = read('src/components/community/LiveRooms.tsx').match(/<ul data-testid="live-room-list" className="([^"]*)"/)?.[1] ?? ''
    expect(ul).toMatch(/\bgrid\b/); expect(ul).toMatch(/(^| )grid-cols-2( |$)/)
    expect(ul).not.toMatch(/grid-cols-1|flex-col|overflow-x-auto/)
  })
  // 2026-12-17 «먹으면 커진다는 온라인방에는 왜 안 뜨니 ?? 아래에 6명 이었는데 방 목록에는 안뜸»
  it('방 많은 한 게임이 목록을 다 차지하지 않는다 — 게임마다 한 방씩, 사람 많은 게임·방부터 · 가린 방은 «더 보기»로 알린다', () => {
    const many = [2, 2, 3, 2, 2, 1, 1].map((n, i) => room({ g: 'blocknuri', code: `B${i}`, n }))
    const out = orderRooms([...many, room({ g: 'sullae', code: 'S', n: 2 }), room({ g: 'eat-grow-jireongi', code: 'E', n: 6 })])
    expect(out.slice(0, 3).map((r) => r.code)).toEqual(['B2', 'E', 'S'])
    expect(out).toHaveLength(9)
    const ui = read('src/components/community/LiveRooms.tsx')
    expect(ui).toMatch(/setRooms\(orderRooms\(safeRooms\(/)
    expect(ui).toMatch(/방 모두 보기\$\{count > ROOM_FOLD \? ` \(열린 방 \$\{count\}개\)`/)
    expect(ui.match(/<ul data-testid="live-room-list" className="([^"]*)"/)?.[1]).not.toMatch(/max-h|overflow/)   // 상자 안에 말없이 가리지 않는다
  })
  // 2026-11-09 «별빛 용사단은 서버에 한 명이라도 있으면 선행쌤에 표시되지?» → «비슷한 멀티 게임은 다 이런 식으로»
  it('열린 세계 게임은 «N명»(12-10 이름·숫자만) — 등재 게임만, 한 명 이상, 주소는 등재 주소', () => {
    const L = (g: string) => (g === 'starlight-heroes' ? 'https://starlight-heroes.pages.dev/' : undefined)
    const w = (o: object) => ({ g: 'starlight-heroes', title: '별빛 용사단', n: 3, url: 'https://evil.example/', ...o })
    expect(safeWorlds({ worlds: [w({})] }, L)).toEqual([{ g: 'starlight-heroes', title: '별빛 용사단', n: 3, url: 'https://starlight-heroes.pages.dev/' }])
    expect(safeWorlds({ worlds: [w({ n: 0 }), w({ g: 'nope' }), w({ n: 'x' })] }, L)).toEqual([])
    expect(safeWorlds(null, L)).toEqual([])
    const ui = read('src/components/community/LiveRooms.tsx')
    expect(ui).toMatch(/safeWorlds\(j,/)
    expect(ui).toMatch(/data-testid="live-world"/)
    expect(ui).toMatch(/\{w\.n\}명<\/span>/)
  })
})

describe('열린 방이 없을 때(2027-01-02)', () => {
  const ui = read('src/components/community/LiveRooms.tsx')
  it('«0명» 대신 방 만드는 법을 말하고, 그림 넷과 «방 모두 보기»가 있다', () => {
    expect(ui).toContain('방을 열고 번호를 알려 주세요.')
    expect(ui).toMatch(/has && people > 0 && \(/)
    expect(ui).toMatch(/const FOLD = 4\b/)
  })
})

describe('온라인 게임 아이콘 칸(12-10 «킹수학처럼»)', () => {
  it('방이 없어도 온라인 게임 전부 · 사람 많은 순 · 누르면 자리 남은 기다리는 방부터', () => {
    expect(onlineGames(['a', 'b', 'mulpung'], [], []).map((x) => [x.g, x.n, x.joinUrl])).toEqual([['a', 0, undefined], ['b', 0, undefined], ['saekjongi-pang', 0, undefined]])
    const rooms = [
      room({ g: 'b', code: 'F1', n: 2, max: 2, url: 'https://b/full' }),
      room({ g: 'b', code: 'P1', n: 3, max: 6, st: 'play', url: 'https://b/play' }),
      room({ g: 'b', code: 'W1', n: 1, max: 4, url: 'https://b/wait' }),
      room({ g: 'mulpung', code: 'M1', n: 1, max: 8, url: 'https://m/wait' }),
    ]
    const worlds = [{ g: 'c', title: 'c', n: 4, url: 'https://c/' }]
    const out = onlineGames(['a', 'b', 'mulpung'], rooms, worlds)
    expect(out.map((x) => [x.g, x.n, x.open])).toEqual([['b', 6, 3], ['c', 4, 0], ['saekjongi-pang', 1, 1], ['a', 0, 0]])
    expect(out[0].joinUrl).toBe('https://b/wait')          // 꽉 찬 방·진행 중 방보다 기다리는 방
    expect(out[1].joinUrl).toBe('https://c/')
    expect(onlineGames(['b'], [rooms[0], rooms[1]], [])[0].joinUrl).toBe('https://b/play')   // 기다리는 방이 없으면 중간 입장
    expect(onlineGames(['b'], [rooms[0]], [])[0].joinUrl).toBeUndefined()                  // 꽉 찬 방뿐이면 방 만들기로
  })

  it('열린 세계 게임도 아이콘 줄에 늘 보인다(12-15 «영단어 사냥 RPG 도 온라인방에») — 방 만들기 아님, 누르면 게임 첫 화면', () => {
    expect(WORLD_GAMES).toContain('english-word-hunt-rpg')
    for (const g of WORLD_GAMES) expect(learningSites.find((p) => p.slug === g)?.url, g).toMatch(/^https:\/\//)
    const ui = read('src/components/community/LiveRooms.tsx')
    expect(ui).toMatch(/ONLINE_GAMES = \[[^\]]*\.\.\.WORLD_GAMES/)
    expect(ui).toMatch(/MAKEABLE = new Set<string>\(MAKE_ROOM_GAMES/)   // 세계 게임은 ?make=1 로 안 간다
    const out = onlineGames(['english-word-hunt-rpg'], [], [{ g: 'english-word-hunt-rpg', title: 'r', n: 3, url: 'https://english-word-hunt-rpg.pages.dev/' }])
    expect(out.map((x) => [x.g, x.n, x.joinUrl])).toEqual([['english-word-hunt-rpg', 3, 'https://english-word-hunt-rpg.pages.dev/']])
  })
})
