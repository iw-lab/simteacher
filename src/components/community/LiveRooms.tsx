'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import { Plus, Radio, Users } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { learningSites } from '@/data/projects'
import { koName } from '@/lib/ko-name'
import { PREVIEW } from '@/lib/preview-mode'
import { viaSsam } from '@/lib/via-ssam'
import { BOARD_ALIAS, MAKE_ROOM_GAMES, NO_MAKE_ROOM, WORLD_GAMES, makeRoomUrl, onlineGames, orderRooms, ROOM_BOARD, ROOMS_POLL_MS, safeRooms, safeWorlds, type LiveRoom, type LiveWorld } from '@/lib/live-rooms'

const BY_SLUG = new Map(learningSites.map((s) => [s.slug, s]))
for (const [g, slug] of Object.entries(BOARD_ALIAS)) { const s = BY_SLUG.get(slug); if (s) BY_SLUG.set(g, s) }   // 게시판 이름으로도 찾게
/** 온라인 게임 전부(방 만들기 되는 것 + 열린 방만 뜨는 것) — 아이콘 칸의 차례 */
const ONLINE_GAMES = [...MAKE_ROOM_GAMES, ...Object.keys(NO_MAKE_ROOM), ...WORLD_GAMES].filter((g) => BY_SLUG.get(g)?.url)
/** 접었을 때 — 열린 방 넷(두 줄), 방 만들기 그림 넷. 나머지는 «방 모두 보기»로 펼친다 — 말없이 가리지 않는다 */
const ROOM_FOLD = 4
const FOLD = 4
const MAKEABLE = new Set<string>(MAKE_ROOM_GAMES.map((g) => BOARD_ALIAS[g] ?? g))

interface Board { rooms: LiveRoom[] | null; worlds: LiveWorld[]; /** 목록을 못 읽었나 — «열린 방 없음»과 다르다 */ lost: boolean }
let board: Board = { rooms: null, worlds: [], lost: false }
const NONE = board
const subs = new Set<() => void>()
const put = (b: Board) => { board = b; subs.forEach((f) => f()) }
const load = () => {
  if (document.hidden) return
  fetch(`${ROOM_BOARD}/v1/rooms`)
    .then((r) => r.json())
    .then((j) => put({
      lost: false,
      rooms: orderRooms(safeRooms(j, (g) => BY_SLUG.get(g)?.url)).map((r) => ({ ...r, url: viaSsam(r.url) })),
      worlds: safeWorlds(j, (g) => BY_SLUG.get(g)?.url).map((w) => ({ ...w, url: viaSsam(w.url) })),
    }))
    .catch(() => put({ ...board, lost: true, rooms: board.rooms ?? [] }))
}
let timer = 0
/** 방 목록 — 큰 칸과 작은 칸이 같이 써도 읽기는 하나(20초마다) */
function watch(f: () => void) {
  if (!subs.size) { load(); timer = window.setInterval(load, ROOMS_POLL_MS); document.addEventListener('visibilitychange', load) }
  subs.add(f)
  return () => { subs.delete(f); if (!subs.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', load) } }
}
const useBoard = () => useSyncExternalStore(watch, () => board, () => NONE)
/** 놀이마다 지금 하는 사람 수 — 온라인 방 칸이 읽은 것을 나눠 쓴다(새로 읽지 않는다) */
export function useLiveCounts(): (slug: string) => number {
  const { rooms, worlds } = useBoard()
  const by = useMemo(() => new Map(onlineGames(ONLINE_GAMES, rooms ?? [], worlds).map((x) => [x.g, x.n])), [rooms, worlds])
  return (slug) => by.get(BOARD_ALIAS[slug] ?? slug) ?? 0
}
/** «새 방 열기» → 큰 칸을 펼치고 그리로 */
const OPEN_ROOMS = 'ssamzip:rooms'

/** 오늘의 한 판 옆 작은 칸(폰·태블릿 학생 화면) — 사람이 있으면 그 놀이로 바로, 없으면 «새 방 열기»(2027-01-02) */
export function RoomsTile({ className = '' }: { className?: string }) {
  const { rooms, worlds } = useBoard()
  const top = onlineGames(ONLINE_GAMES, rooms ?? [], worlds).find((x) => x.n > 0 && x.joinUrl && BY_SLUG.get(x.g)?.url)
  const site = top && BY_SLUG.get(top.g)
  const box = `block rounded-2xl border border-emerald-600/25 bg-emerald-50 dark:bg-emerald-500/10 p-2 text-left ${className}`
  const title = <span className="block text-xs leading-4 font-bold text-emerald-800 dark:text-emerald-300">친구랑 온라인 방</span>
  const name = 'min-w-0 flex-1 break-keep text-[13px] max-[359px]:text-[11.5px] leading-[1.2] font-extrabold text-fg'
  if (top && site) return (
    <a href={top.joinUrl} data-testid="rooms-tile" data-slug={top.g} target="_blank" rel="noopener noreferrer" onClick={() => recordClick(top.g, site.name)} className={box}>
      {title}
      <span className="mt-1 flex items-center gap-2 h-11">
        <span className="relative shrink-0 w-11 h-11 overflow-hidden rounded-lg bg-muted"><Image src={site.thumb ?? site.image} alt="" fill sizes="44px" className="object-cover object-top" /></span>
        <span className={name}>{koName(site.name)} <b className="whitespace-nowrap text-emerald-800 dark:text-emerald-300 tabular-nums">{top.n}명</b></span>
      </span>
    </a>
  )
  return (
    <button type="button" data-testid="rooms-tile" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_ROOMS))} className={box}>
      {title}
      <span className="mt-1 flex items-center gap-2 h-11">
        <span className="shrink-0 w-11 h-11 grid place-items-center rounded-lg bg-emerald-700 text-white"><Plus className="w-6 h-6" aria-hidden /></span>
        <span className={name}>새 방 열기</span>
      </span>
    </button>
  )
}

/** 친구랑 온라인 방 — 넓은 화면은 오른쪽 칸, 폰·태블릿은 카드 아래. 열린 방이 먼저, 없으면 «0명» 대신 방 만드는 법(2027-01-02).
 *  2026-10-23 사용자 «학생들이 온라인방 찾으러 각 게임에 가지 않고 그곳에서 누르면 바로 입장» */
export function LiveRooms({ className = '' }: { className?: string }) {
  const { rooms, worlds, lost } = useBoard()
  const [all, setAll] = useState(false)
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    const go = () => { setAll(true); box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
    window.addEventListener(OPEN_ROOMS, go)
    return () => window.removeEventListener(OPEN_ROOMS, go)
  }, [])

  const has = (!!rooms && rooms.length > 0) || worlds.length > 0
  const count = (rooms?.length ?? 0) + worlds.length
  const games = onlineGames(ONLINE_GAMES, rooms ?? [], worlds).filter((x) => BY_SLUG.get(x.g)?.url)
  const roomFold = all ? Infinity : ROOM_FOLD
  const people = games.reduce((a, x) => a + x.n, 0)

  return (
    <aside ref={box} aria-labelledby="live-rooms-title" data-testid="live-rooms" className={`scroll-mt-24 rounded-2xl border border-emerald-600/25 bg-emerald-50 dark:bg-emerald-500/10 p-3 ${className}`}>
      <h2 id="live-rooms-title" className="flex items-center gap-1.5 text-base font-extrabold text-fg">
        <span className="relative inline-flex w-2.5 h-2.5">
          {has && <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-70" />}
          <span className={`relative inline-flex w-2.5 h-2.5 rounded-full ${has ? 'bg-emerald-500' : 'bg-muted-fg/40'}`} />
        </span>
        친구랑 온라인 방
        {has && people > 0 && (
          <span data-testid="online-people" className="ml-auto text-sm font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">지금 {people}명</span>
        )}
      </h2>

      {rooms === null ? (
        <p className="mt-1 text-sm text-muted-fg">열린 방을 찾고 있어요…</p>
      ) : !has ? (
        <p data-testid="live-rooms-empty" className="mt-1 text-sm text-fg">방을 열고 번호를 알려 주세요.{lost && PREVIEW && ' (시험 주소에서는 열린 방 목록을 못 읽어요)'}</p>
      ) : (
        /* 한 줄에 두 개씩(2026-12-14 사용자 «한줄에 두개씩 나타내~ 지금은 한줄이잖아») — 옆으로 미는 한 줄·세로 한 개씩을 2칸 격자로. 넘치면 칸 안에서 아래로 민다 · 🔒 tests/live-rooms.test.ts */
        <ul data-testid="live-room-list" className="mt-2 grid grid-cols-2 gap-2">
          {worlds.slice(0, roomFold).map((w) => {
            const site = BY_SLUG.get(w.g)
            return (
              <li key={`world:${w.g}`} className={`min-w-0 ${count === 1 ? 'col-span-2' : ''}`}>
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="live-world"
                  onClick={() => recordClick(w.g, site?.name ?? w.title)}
                  className="group flex items-center gap-2 rounded-xl border border-line bg-card p-2 min-h-[56px] hover:border-emerald-500/60 transition-colors"
                >
                  <span className="relative w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-muted">
                    {site?.image ? (
                      <Image src={site.thumb ?? site.image} alt="" fill sizes="48px" className="object-cover object-top" />
                    ) : (
                      <Radio className="w-6 h-6 m-2 text-muted-fg" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-fg line-clamp-1">{site ? koName(site.name) : w.title}</span>
                    <span className="flex flex-wrap items-center gap-1 text-xs text-muted-fg tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      <span className="leading-snug font-bold text-emerald-700 dark:text-emerald-400">{w.n}명</span>
                      <span className="ml-auto shrink-0 rounded-md bg-emerald-700 px-1.5 py-0.5 text-[11px] font-extrabold text-white group-hover:bg-emerald-800">들어가기</span>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
          {(rooms ?? []).slice(0, Math.max(0, roomFold - worlds.length)).map((r) => {
            const site = BY_SLUG.get(r.g)
            return (
              <li key={`${r.g}:${r.code}`} className={`min-w-0 ${count === 1 ? 'col-span-2' : ''}`}>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="live-room"
                  onClick={() => recordClick(r.g, site?.name ?? r.title)}
                  className="group flex items-center gap-2 rounded-xl border border-line bg-card p-2 min-h-[56px] hover:border-emerald-500/60 transition-colors"
                >
                  <span className="relative w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-muted">
                    {site?.image ? (
                      <Image src={site.thumb ?? site.image} alt="" fill sizes="48px" className="object-cover object-top" />
                    ) : (
                      <Radio className="w-6 h-6 m-2 text-muted-fg" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-fg line-clamp-1">{site ? koName(site.name) : r.title}</span>
                    <span className="flex flex-wrap items-center gap-1 text-xs text-muted-fg tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {/* 두 줄 = 이름 / 지금/최대 명만(2026-12-10 «기다린 시간 필요 없다») */}
                      <span className="leading-snug font-bold">{r.n}/{r.max}명</span>
                      <span className="ml-auto shrink-0 rounded-md bg-emerald-700 px-1.5 py-0.5 text-[11px] font-extrabold text-white group-hover:bg-emerald-800">들어가기</span>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}

      {/* 방 만들기 그림 — 누르면 자리 남은 방이 있으면 들어가고, 없으면 새 방(2026-12-10 «킹수학처럼») */}
      {has && <p className="mt-2.5 text-sm font-bold text-fg">새로 방 열기</p>}
      <ul data-testid="online-games" aria-label="온라인 놀이 바로 가기" className="mt-2 grid grid-cols-4 md:grid-cols-8 xl:grid-cols-2 gap-2">
        {games.slice(0, all ? undefined : 8).map((x, i) => {
          const site = BY_SLUG.get(x.g)!
          const name = koName(site.name)
          const href = viaSsam(x.joinUrl ?? (MAKEABLE.has(x.g) ? makeRoomUrl(site.url!) : site.url!))
          const what = x.joinUrl ? '들어가기' : MAKEABLE.has(x.g) ? '방 만들기' : '열기'
          return (
            <li key={x.g} className={`min-w-0 ${!all && i >= FOLD ? 'hidden md:max-xl:block' : ''}`}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="online-game"
                data-slug={x.g}
                data-n={x.n}
                title={`${name} — ${x.n ? `지금 ${x.n}명 · ` : ''}${what}`}
                aria-label={`${name} ${x.n ? `지금 ${x.n}명 ` : ''}${what}`}
                onClick={() => recordClick(x.g, site.name)}
                className="group relative block rounded-xl border border-line bg-card hover:border-emerald-600/60 transition-colors"
              >
                <span className={`relative block aspect-[16/10] rounded-t-xl overflow-hidden bg-muted ${x.n ? 'ring-2 ring-emerald-500' : ''}`}>
                  <Image src={site.thumb ?? site.image} alt="" fill sizes="160px" className="object-cover object-top" />
                </span>
                {x.n > 0 && (
                  <span data-testid="online-game-n" className="absolute -top-1.5 -right-1.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-emerald-700 text-[11px] font-extrabold leading-5 text-white text-center tabular-nums shadow">
                    {x.n > 99 ? '99+' : x.n}
                  </span>
                )}
                <span className="block truncate px-1.5 py-1.5 text-center text-[12px] md:text-[13px] font-bold leading-tight text-fg">{name}</span>
              </a>
            </li>
          )
        })}
      </ul>
      <button type="button" data-testid="online-all" aria-expanded={all} onClick={() => setAll((v) => !v)}
        className="mt-2 w-full min-h-11 rounded-full bg-emerald-700 text-[15px] font-bold text-white hover:bg-emerald-800">
        {all ? '접기' : `방 모두 보기${count > ROOM_FOLD ? ` (열린 방 ${count}개)` : ''}`}
      </button>
    </aside>
  )
}
