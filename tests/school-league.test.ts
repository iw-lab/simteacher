import { describe, expect, it } from 'vitest'
import { findSchools, leader, mySpots, readMySchool, safeBoard, type Board, type GameBoard } from '../src/lib/school-league'
import { safeWorks, deviceId, replayUrl, safeFlags, SHOWCASE_MAX } from '../src/lib/art-showcase'
import { readFileSync } from 'node:fs'

const row = (c: string, n: string, s: number, r = '전북') => ({ c, n, r, s })
const game = (slug: string, week: ReturnType<typeof row>[], today = week): GameBoard => ({ slug, at: 1, week, today, st: { schools: 3, today: 1, playsToday: 1, plays: 1 } })
const B: Board = {
  at: 1,
  games: [
    game('a', [row('7000001', '김제중앙초', 90), row('7000002', '서울연은초', 80, '서울'), row('7000003', '평산초', 10, '경남')]),
    game('b', [row('7000003', '평산초', 50, '경남'), row('7000001', '김제중앙초', 50)], []),
    game('c', [row('7000002', '서울연은초', 0, '서울')]),
  ],
  medals: [{ c: '7000009', n: '메달만초', r: '부산', g: 1, sv: 0, b: 0, w: ['x'] }],
  total: { games: 3, schools: 3, today: 3, playsToday: 3 },
}

describe('학교 대항전', () => {
  it('1위와 2위 차 · 0점은 1위가 아니다 · 빈 기간은 null', () => {
    expect(leader(B.games[0], 'week')).toEqual({ top: B.games[0].week[0], gap: 10 })
    expect(leader(B.games[1], 'week')?.gap).toBe(0)
    expect(leader(B.games[1], 'today')).toBeNull()
    expect(leader(B.games[2], 'week')).toBeNull()
  })

  it('우리 학교 자리 — 순위 높은 게임이 앞 · 바로 위 학교와 점수 차', () => {
    expect(mySpots(B, '7000003')).toEqual([
      { slug: 'b', week: 1, today: null, behind: null },
      { slug: 'a', week: 3, today: 3, behind: 70 },
    ])
    expect(mySpots(B, '0000000')).toEqual([])
  })

  it('학교 찾기 — 낱말마다 이름이나 시도에 · 메달표에만 있는 학교도', () => {
    expect(findSchools(B, '중앙 전북').map((s) => s.n)).toEqual(['김제중앙초'])
    expect(findSchools(B, '서울').map((s) => s.n)).toEqual(['서울연은초'])
    expect(findSchools(B, '메달').map((s) => s.c)).toEqual(['7000009'])
    expect(findSchools(B, '  ')).toEqual([])
  })

  it('워커 대답 · 기기 저장값을 믿지 않는다', () => {
    expect(safeBoard(null)).toBeNull()
    expect(safeBoard({ games: [], medals: [], total: {} })).toBeNull()
    expect(safeBoard({ ...B, games: [{ ...B.games[0], week: [{ c: 1 }, ...B.games[0].week] }] })?.games[0].week).toHaveLength(3)
    expect(readMySchool('{"c":"7000001","n":"김제중앙초"}')).toEqual({ c: '7000001', n: '김제중앙초', r: '' })
    expect(readMySchool('{"c":"<b>","n":"x"}')).toBeNull()
    expect(readMySchool('나쁜 값')).toBeNull()
  })
})

describe('친구들의 작품', () => {
  it('정해진 칸(id·at·likes·wk·fresh)만 남기고 이상한 id 는 버린다 — 이름 칸이 와도 안 그린다', () => {
    expect(safeWorks({ works: [{ id: 'abcdef12', at: 5, likes: 2, nickname: '철수', title: '우리 집' }, { id: '../x' }, null] })).toEqual([{ id: 'abcdef12', at: 5, likes: 2, wk: 0, fresh: false, r: '', v: false }])
    expect(safeWorks(null)).toBeNull()
    expect(safeWorks({ works: [] })).toEqual([])
  })
  it('시·도는 17개 이름만 — 학교 이름이 r 칸으로 와도 버린다(2026-11-03 «학교 이름은 빼자, 도만»)', () => {
    expect(safeWorks({ works: [{ id: 'abcdef12', r: '전북' }] })![0].r).toBe('전북')
    expect(safeWorks({ works: [{ id: 'abcdef12', r: '김제중앙초' }] })![0].r).toBe('')
    expect(safeWorks({ works: [{ id: 'abcdef12', r: '전북 김제' }] })![0].r).toBe('')
  })
  it('관리자 신고 목록 — id 모양이 틀린 줄은 버리고 id·수·때만 남긴다(2026-11-17)', () => {
    expect(safeFlags({ flags: [{ id: 'abcdef12', n: 2, at: 5, nick: '철수' }, { id: '../x', n: 1 }, null] })).toEqual([{ id: 'abcdef12', n: 2, at: 5 }])
    expect(safeFlags(null)).toEqual([])
  })
  it('신고 = 바로 내리지 않는다 — 목록에서 빼지 않고 «선생님께 알리기»(2026-11-17)', () => {
    const src = readFileSync('src/components/home/ArtShowcase.tsx', 'utf8')
    const body = src.slice(src.indexOf('const report = async'), src.indexOf('useEffect(() => { if (!note)'))
    expect(body).not.toMatch(/setWorks\(/)
    expect(src).toContain('선생님께 알리기')
  })
  it('«그리는 과정»(v)은 true 일 때만 — 문자열·숫자로 와도 그림 한 장(2026-11-17)', () => {
    expect(safeWorks({ works: [{ id: 'abcdef12', v: true }] })![0].v).toBe(true)
    expect(safeWorks({ works: [{ id: 'abcdef12', v: 'true' }, { id: 'abcdef13', v: 1 }] })!.map((w) => w.v)).toEqual([false, false])
    expect(replayUrl('abc_def-12')).toBe('https://arton.simssijjang.workers.dev/showcase/play?id=abc_def-12')
  })
})

// 🔒 2026-11-03 «수업 보조 도구에 아트온 작품 실시간으로 · 하트 순 50위 · 자동 넘김·좌우 단추 · 여기서 바로 하트»
describe('친구들의 작품 실시간', () => {
  it('50위까지만 · 이번 주 하트·새 작품 표시를 받는다 · 다른 칸은 버린다', () => {
    const raw = { works: Array.from({ length: 70 }, (_, i) => ({ id: `abcdef${i}`, at: i, likes: i, wk: 1, fresh: i === 2, nick: '이름' })) }
    const w = safeWorks(raw)!
    expect(w.length).toBe(SHOWCASE_MAX)
    expect(w[2].fresh).toBe(true); expect(w[0].wk).toBe(1)
    expect(Object.keys(w[0]).sort().join()).toBe('at,fresh,id,likes,r,v,wk')
  })
  it('기기 번호 — 무작위 32자 · 한 번 만들면 그대로 · 이상한 값은 새로', () => {
    const m = new Map<string, string>(); const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    const a = deviceId(st); expect(a).toMatch(/^[0-9a-f]{32}$/); expect(deviceId(st)).toBe(a)
    m.set('ssam.did', 'x'); expect(deviceId(st)).toMatch(/^[0-9a-f]{32}$/)
  })
  it('수업 보조 도구에 걸려 있고 다시 읽기는 15초 이상 · 화면이 숨으면 안 읽는다 · 자동 넘김·좌우 단추·하트·숨겨 주세요', () => {
    expect(readFileSync('src/app/tools/page.tsx', 'utf8')).toMatch(/<ArtShowcase live \/>/)
    const src = readFileSync('src/components/home/ArtShowcase.tsx', 'utf8')
    const ms = Number((src.match(/SHOWCASE_POLL_MS = ([\d_]+)/)?.[1] || '0').replace(/_/g, ''))
    expect(ms).toBeGreaterThanOrEqual(300_000)   // 1분 폴링이 naver 계정 하루 한도를 넘겼다(2026-11-04)
    expect(src).toMatch(/document\.hidden/)
    for (const t of ['art-prev', 'art-next', 'data-art-like', 'data-art-report', 'useAutoRail']) expect(src).toContain(t)
  })
})

// 2026-11-03 사용자 «사이트와 학교종합을 좀 띄우고 · 학교종합순위 맨 오른쪽에 전체 순위 보기 · 전체 순위와 학교 검색도 되게»
import { medalRank } from '../src/lib/school-league'
describe('전체 학교 순위 페이지', () => {
  it('종합 순위 자리 — 메달 판에 없으면 null', () => {
    expect(medalRank(B, '7000009')).toBe(1)
    expect(medalRank(B, '7000001')).toBeNull()
  })
  it('첫 화면 → /ranks 길 — 오른쪽 칸 «학교 순위» · «더 보기» 메뉴 · 우리 학교 순위 밑', () => {
    // 2027-01-02 새 첫 화면: 학교 종합 줄은 첫 화면에서 빠지고 순위 쪽으로 가는 길 세 곳만 남는다
    const at = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
    expect(at('../src/components/home/HomeAside.tsx')).toMatch(/href: '\/ranks\/', label: '학교 순위'/)
    expect(at('../src/data/siteConfig.ts')).toMatch(/label: '학교 순위', href: '\/ranks'/)
    expect(at('../src/components/home/SchoolToday.tsx')).toMatch(/href="\/ranks\/"/)
  })
  it('/ranks 페이지 — 자기 제목(SEO 중복 금지) · 사이트맵 · 학교 검색 칸', () => {
    const page = readFileSync(new URL('../src/app/ranks/page.tsx', import.meta.url), 'utf8')
    expect(page).toMatch(/export const metadata/)
    expect(readFileSync(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8')).toMatch(/'ranks\/'/)
    const ui = readFileSync(new URL('../src/components/home/SchoolRanks.tsx', import.meta.url), 'utf8')
    expect(ui).toMatch(/data-testid="rank-search"/)
    expect(ui).toMatch(/findSchools\(/)
  })
})
