// 🔴 방 게시판에 등록된 온라인 게임은 선행쌤 목록에도 있어야 한다 — 없으면 방을 열어도 선행쌤에 안 뜬다(live-rooms 필터).
//    2026-11-04: 끝까지 진화·꿀꺽 행성·포물선 요새단이 그래서 방이 안 보였다. 게시판 등록표 사본(room-board/src/games.js)과 대조.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { SITE_KINDS, SITE_SUBJECTS, learningSites } from '../src/data/projects'
import { previewSites } from '../src/data/preview'
import { BOARD_ALIAS, MAKE_ROOM_GAMES, NO_MAKE_ROOM, makeRoomUrl } from '../src/lib/live-rooms'

// 커밋된 등록표를 읽는다 — 다른 세션이 등재하다 만 편집(작업 폴더)이 남의 배포까지 막지 않게(2026-12-17 zombie-jump)
const BOARD = process.env.ROOM_BOARD_DIR || `${process.env.HOME}/Documents/dev/room-board`
/** 배포는 됐지만 선행쌤에 올릴지 사용자 말이 아직 없는 게임 — 등재는 사용자만 정한다. 그동안 그 게임 방은 선행쌤에 안 뜰 뿐이다.
 *  등재(정식·출시 전)되면 아래 시험이 빨강 → 이 줄을 지운다. 까닭 없이 넣지 않는다. */
const WAIT_LISTING: Record<string, string> = { 'zodiac-fighting-game': '2026-12-24 배포 · 선행쌤 등재 말씀 없음(검수 12-29 뒤)', 'school-lunch-maker': '2027-01-01 방 게시판만 등록됨 — 검수·배포본 확인 뒤 등재한다', 'sun-moon-duo-escape': '2027-01-01 방 게시판만 등록됨 — 만든 작업이 배포본 확인 뒤 등재한다', 'throw-planet-merge': '2027-01-01 방 게시판만 등록됨 — 만든 작업이 배포본 확인 뒤 등재한다', 'relay-drawing': '2027-01-01 방 게시판만 등록됨 — 만든 작업이 배포본 확인 뒤 등재한다' }
describe('방 게시판 ↔ 선행쌤 목록', () => {
  it.runIf(existsSync(BOARD))('게시판 게임은 전부 같은 주소로 등재돼 있다', () => {
    const src = execFileSync('git', ['-C', BOARD, 'show', 'HEAD:src/games.js'], { encoding: 'utf8' })
    const rows = [...src.matchAll(/'?([a-z-]+)'?: \{[^\n]*?join: '([^']+)'/g)].map((m) => [m[1], new URL(m[2]).host])
    expect(rows.length).toBeGreaterThan(5)
    const by = new Map(learningSites.map((s) => [s.slug, s.url && new URL(s.url).host]))
    for (const [g, slug] of Object.entries(BOARD_ALIAS)) by.set(g, by.get(slug))
    // «출시 전» 칸에 같은 주소로 있으면 등재 중간 단계 — 방 목록·방 만들기는 정식으로 옮길 때 붙인다(2026-12-22 주사위 땅사기)
    const pre = new Map(previewSites.map((s) => [s.slug, s.url && new URL(s.url).host]))
    const isPreview = ([g, h]: string[]) => !by.has(g) && pre.get(g) === h
    const listed = rows.filter((r) => !isPreview(r) && !(WAIT_LISTING[r[0]] && !by.has(r[0])))
    expect(Object.keys(WAIT_LISTING).filter((g) => by.has(g) || pre.has(g))).toEqual([])   // 등재됐는데 남은 줄
    expect(listed.filter(([g, h]) => by.get(g) !== h).map(([g]) => g)).toEqual([])
    // 🔴 선행쌤 «방 만들기»에도 전부 있어야 한다
    expect(listed.map(([g]) => g).filter((g) => !(MAKE_ROOM_GAMES as readonly string[]).includes(g) && !NO_MAKE_ROOM[g])).toEqual([])
  })
  it('한 게임은 «방 만들기 됨»·«아직 안 됨» 가운데 한 곳에만 있다 — 둘 다면 온라인 게임 칸에 두 번 뜬다(2026-12-11 귀신 던전)', () => {
    expect(MAKE_ROOM_GAMES.filter((g) => NO_MAKE_ROOM[g])).toEqual([])
  })
  it('방 만들기 주소에 make=1 이 붙고 원래 쿼리는 유지된다', () => {
    expect(makeRoomUrl('https://a.pages.dev/')).toBe('https://a.pages.dev/?make=1')
    expect(makeRoomUrl('https://a.pages.dev/?x=1')).toBe('https://a.pages.dev/?x=1&make=1')
  })
})

// 타입만 지키던 것 — vitest 는 타입을 안 봐서, 없는 꼬리표로 등재한 커밋이 배포 빌드에서야 막혔다(2026-12-31·2027-01-01 두 번)
it('꼬리표는 정해진 과목·종류 낱말만 쓴다', () => {
  const ok = new Set<string>([...SITE_SUBJECTS, ...SITE_KINDS]);
  expect(learningSites.flatMap((s) => s.tags.filter((t) => !ok.has(t)).map((t) => `${s.slug}: ${t}`))).toEqual([]);
});
