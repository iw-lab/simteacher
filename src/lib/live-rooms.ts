// 지금 열린 온라인 방 — 순수 함수(시험이 바로 부른다). 화면은 components/community/LiveRooms.tsx
/** 방 게시판(~/Documents/dev/room-board) — 게임 방장 화면이 알린 «기다리는 중 + 자리 남은» 방 */
export const ROOM_BOARD = 'https://room-board.simssijjang-korea.workers.dev'
/** 목록을 다시 읽는 간격 — 화면이 보일 때만. 서버비 원칙(15초 미만 폴링 금지) · 게시판도 10초 공유 캐시 */
export const ROOMS_POLL_MS = 20_000

export interface LiveRoom {
  g: string
  title: string
  code: string
  n: number
  max: number
  url: string
  since: number
  /** 'play' = 판이 시작됐지만 중간에 들어갈 수 있는 방(게시판 games.js late) · 없으면 기다리는 방 */
  st?: 'wait' | 'play'
}

/** 게시판 응답을 믿지 않는다 — 들어가는 주소는 https 이고, 등재된 게임이면 등재 주소와 같은 호스트여야 한다.
 *  listedUrl(slug) = 선행쌤에 등재된 그 게임 주소(없으면 undefined) */
export function safeRooms(raw: unknown, listedUrl: (slug: string) => string | undefined): LiveRoom[] {
  const list = (raw as { rooms?: unknown } | null)?.rooms
  if (!Array.isArray(list)) return []
  return list.filter((r): r is LiveRoom => {
    if (!r || typeof r.g !== 'string' || typeof r.code !== 'string' || typeof r.url !== 'string') return false
    try {
      const u = new URL(r.url)
      const listed = listedUrl(r.g)
      // 🔴 등재된 게임만 — 목록에서 뺀 게임(끝까지 진화: 학교 망이 막아 10-26 내림)의 방이 썸네일 없이 떴다(2026-11-04)
      return u.protocol === 'https:' && !!listed && new URL(listed).host === u.host
    } catch {
      return false
    }
  })
}

/** 열린 세계 게임(방 코드 없이 채널에 모이는 멀티 — 게시판 games.js WORLDS) · 2026-11-09 «별빛 용사단은 한 명이라도 있으면 표시되지?» */
export interface LiveWorld {
  g: string
  title: string
  n: number
  /** 선행쌤 등재 주소(게시판이 준 주소는 쓰지 않는다) — 누르면 게임 첫 화면 */
  url: string
}

/** 게시판의 열린 세계 목록 — 등재된 게임만, 한 명 이상, 주소는 등재 주소로 바꿔 끼운다 */
export function safeWorlds(raw: unknown, listedUrl: (slug: string) => string | undefined): LiveWorld[] {
  const list = (raw as { worlds?: unknown } | null)?.worlds
  if (!Array.isArray(list)) return []
  const out: LiveWorld[] = []
  for (const w of list) {
    if (!w || typeof w.g !== 'string' || typeof w.title !== 'string') continue
    const n = Math.floor(Number(w.n))
    const listed = listedUrl(w.g)
    if (!listed || !Number.isFinite(n) || n < 1) continue
    try { if (new URL(listed).protocol !== 'https:') continue } catch { continue }
    out.push({ g: w.g, title: w.title, n: Math.min(n, 999), url: listed })
  }
  return out
}

/** 선행쌤에서 바로 방을 여는 게임 — 2026-11-04 사용자 «게임에 안 들어가고도 방을 만들 수 있게».
 *  방은 방장 화면이 살아 있는 동안만 유지되므로(게시판 TTL 2분) 눌러서 게임의 대기실로 곧장 간다.
 *  🔴 여기 넣기 전에 그 게임이 ?make=1 을 처리해야 한다 — tests/board-listed.test.ts 가 게시판 전체와 대조 */
/** 방 게시판의 게임 이름 → 선행쌤 slug (이름이 바뀐 게임). 팡팡 운동회는 게시판 «mulpung», 등재 «saekjongi-pang» 이라 열린 방이 안 떴다(2026-11-15) */
export const BOARD_ALIAS: Record<string, string> = { mulpung: 'saekjongi-pang' }
export const MAKE_ROOM_GAMES = [
  'salgeum-algeum',
  'paint-gun-survival',
  'kongkong-song-road',
  'card-tower-battle',
  'strange-floor-elevator',
  'online-dodgeball',
  'relay-drawing',
  'sun-moon-duo-escape',
  'throw-planet-merge',
  'school-lunch-maker',
  'where-korea',
  'explain-escape-room',
  'my-city-build',
  'kkeutjinhwa', 'gulp-planet', 'parabola-crew', 'reloadarena', 'racket-rush', 'schoolstars',
  'blocknuri', 'dokkaebi-circuit', 'sullae', 'malkkori', 'kkeut-bomb', 'dawnlight', 'dalmajung', 'kongkong', 'golden-whistle', 'mulpung', 'bansang-baduk',
  'bansang-alkkagi', 'chosung-bolt', 'snowballarena', 'gwisin-dungeon', 'maze-escape', 'unscrew-puzzle', 'gieok-gunggwol', 'flagworld', 'nyang-cafe', 'draw-guess-class', 'eat-grow-jireongi', 'zombie-jump', 'downhill-skateboard', 'dice-land-buy-board', 'rts-war-game', 'baton', 'kongkong-duo', 'kongkong-piano',   // 2026-11-17 — 게시판엔 있는데 방 만들기에 빠져 있었다(board-listed 시험이 배포에서 안 돌았다)
] as const

/** 게시판엔 있지만 ?make=1(곧장 방 만들기)을 아직 못 받는 게임 — 열린 방은 뜨고, 방 만들기 단추만 없다. 게임이 ?make=1 을 받으면 위로 옮긴다 */
export const NO_MAKE_ROOM: Record<string, string> = {}

/** 열린 세계 게임 — 방 코드 없이 채널에 모인다(게시판 WORLDS). 아이콘 줄에 늘 보이고, 누르면 게임 첫 화면(방 만들기 아님).
 *  2026-12-15 사용자 «영단어 사냥 RPG 도 선행쌤 온라인방에 추가해줘» */
export const WORLD_GAMES = ['english-word-hunt-rpg', 'online-3d-rpg'] as const

/** 게임 주소 → 곧장 방을 만드는 주소(?make=1) */
export function makeRoomUrl(url: string): string {
  const u = new URL(url)
  u.searchParams.set('make', '1')
  return u.toString()
}

/** 온라인 게임 한 칸 — 2026-12-10 사용자 «킹수학처럼 온라인방 잘 보이고 잘 정리».
 *  방이 하나도 없어도 온라인 게임 전부를 아이콘으로 늘 보여 주고, 지금 하는 사람 수를 배지로 붙인다(킹수학 «온라인 게임 · 지금 N명 접속»). */
export interface OnlineGame {
  /** 선행쌤 slug(게시판 별명은 바꿔 끼움) */
  g: string
  /** 지금 하는 사람 수(열린 방 인원 + 열린 세계 인원) */
  n: number
  /** 열린 방 수 */
  open: number
  /** 누르면 바로 들어갈 곳 — 자리 남은 기다리는 방 › 자리 남은 진행 중 방 › 열린 세계. 없으면 undefined(방 만들기로) */
  joinUrl?: string
}

/** 목록 차례 — 사람 많은 게임부터 «게임마다 한 방씩» 번갈아. 게시판은 오래된 방부터 준다 → 한 게임이 방 여덟 개면 여섯 칸을 다 차지해
 *  6명이 놀던 새 방이 아홉째 칸에 가려졌다(2026-12-17 «먹으면 커진다는 온라인방에는 왜 안 뜨니 · 아래에 6명이었는데») */
export function orderRooms(rooms: readonly LiveRoom[]): LiveRoom[] {
  const by = new Map<string, LiveRoom[]>()
  for (const r of rooms) by.set(r.g, [...(by.get(r.g) ?? []), r])
  const sum = (l: LiveRoom[]) => l.reduce((a, r) => a + r.n, 0)
  const games = [...by.values()].map((l) => [...l].sort((a, b) => b.n - a.n)).sort((a, b) => sum(b) - sum(a))
  const out: LiveRoom[] = []
  for (let i = 0; out.length < rooms.length; i++) for (const l of games) if (l[i]) out.push(l[i])
  return out
}

/** 게임별로 모은다 — 사람 많은 순, 같으면 방 많은 순, 같으면 원래 순서(목록 순) */
export function onlineGames(games: readonly string[], rooms: readonly LiveRoom[], worlds: readonly LiveWorld[]): OnlineGame[] {
  const key = (g: string) => BOARD_ALIAS[g] ?? g
  const m = new Map<string, OnlineGame & { rank: number; best: number }>()
  const add = (g: string) => {
    const k = key(g)
    let x = m.get(k)
    if (!x) { x = { g: k, n: 0, open: 0, rank: m.size, best: 9 }; m.set(k, x) }
    return x
  }
  games.forEach(add)
  for (const r of rooms) {
    const x = add(r.g)
    x.n += r.n; x.open += 1
    const pri = r.n < r.max ? (r.st === 'play' ? 2 : 1) : 9
    if (pri < x.best) { x.best = pri; x.joinUrl = r.url }
  }
  for (const w of worlds) {
    const x = add(w.g)
    x.n += w.n
    if (3 < x.best) { x.best = 3; x.joinUrl = w.url }
  }
  return [...m.values()]
    .sort((a, b) => b.n - a.n || b.open - a.open || a.rank - b.rank)
    .map(({ g, n, open, joinUrl }) => (joinUrl ? { g, n, open, joinUrl } : { g, n, open }))
}
