'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Radio, Users } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { learningSites } from '@/data/projects'
import { viaSsam } from '@/lib/via-ssam'
import { BOARD_ALIAS, MAKE_ROOM_GAMES, NO_MAKE_ROOM, WORLD_GAMES, makeRoomUrl, onlineGames, orderRooms, ROOM_BOARD, ROOMS_POLL_MS, safeRooms, safeWorlds, type LiveRoom, type LiveWorld } from '@/lib/live-rooms'

const BY_SLUG = new Map(learningSites.map((s) => [s.slug, s]))
for (const [g, slug] of Object.entries(BOARD_ALIAS)) { const s = BY_SLUG.get(slug); if (s) BY_SLUG.set(g, s) }   // 게시판 이름으로도 찾게
const koName = (name: string) => name.split(' ').filter((w) => /[가-힣]/.test(w)).join(' ') || name
/** 온라인 게임 전부(방 만들기 되는 것 + 열린 방만 뜨는 것) — 아이콘 칸의 차례 */
const ONLINE_GAMES = [...MAKE_ROOM_GAMES, ...Object.keys(NO_MAKE_ROOM), ...WORLD_GAMES].filter((g) => BY_SLUG.get(g)?.url)
const FOLD = 8
/** 방 목록은 여섯 칸(세 줄)까지만 펼쳐 두고, 더 있으면 «방 N개 더 보기»로 알린다 — 말없이 가리지 않는다 */
const ROOM_FOLD = 6
const MAKEABLE = new Set<string>(MAKE_ROOM_GAMES.map((g) => BOARD_ALIAS[g] ?? g))

/** 지금 열린 온라인 방 — 넓은 화면은 오른쪽 칸(따라 내려옴), 폰·태블릿은 인기 순위 바로 밑.
 *  2026-10-23 사용자 «학생들이 온라인방 찾으러 각 게임에 가지 않고 그곳에서 누르면 바로 입장» */
export function LiveRooms({ className = '' }: { className?: string }) {
  const [rooms, setRooms] = useState<LiveRoom[] | null>(null)
  const [worlds, setWorlds] = useState<LiveWorld[]>([])
  /** 폰·태블릿은 두 줄(8개)만 — 나머지는 «전체 보기»(킹수학 «전체» 단추). 넓은 화면은 늘 전부 */
  const [all, setAll] = useState(false)
  const [allRooms, setAllRooms] = useState(false)

  useEffect(() => {
    let alive = true
    let timer = 0
    const load = () => {
      if (document.hidden) return
      fetch(`${ROOM_BOARD}/v1/rooms`)
        .then((r) => r.json())
        .then((j) => {
          if (!alive) return
          setRooms(orderRooms(safeRooms(j, (g) => BY_SLUG.get(g)?.url)).map((r) => ({ ...r, url: viaSsam(r.url) })))
          setWorlds(safeWorlds(j, (g) => BY_SLUG.get(g)?.url).map((w) => ({ ...w, url: viaSsam(w.url) })))
        })
        .catch(() => alive && setRooms((prev) => prev ?? []))
    }
    load()
    timer = window.setInterval(load, ROOMS_POLL_MS)
    const onShow = () => !document.hidden && load()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [])

  const has = (!!rooms && rooms.length > 0) || worlds.length > 0
  const count = (rooms?.length ?? 0) + worlds.length
  const games = onlineGames(ONLINE_GAMES, rooms ?? [], worlds).filter((x) => BY_SLUG.get(x.g)?.url)
  const roomFold = allRooms ? Infinity : ROOM_FOLD
  const people = games.reduce((a, x) => a + x.n, 0)

  return (
    <aside aria-labelledby="live-rooms-title" data-testid="live-rooms" className={`glass rounded-2xl p-3 ${has ? '' : 'max-xl:py-2'} ${className}`}>
      <h2 id="live-rooms-title" className="flex items-center gap-1.5 text-base font-extrabold text-fg">
        <span className="relative inline-flex w-2.5 h-2.5">
          {has && <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-70" />}
          <span className={`relative inline-flex w-2.5 h-2.5 rounded-full ${has ? 'bg-emerald-500' : 'bg-muted-fg/40'}`} />
        </span>
        온라인 방
        <span data-testid="online-people" className="ml-auto text-sm font-bold text-muted-fg tabular-nums">
          지금 <b className={people ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg'}>{people}명</b> · 열린 방 <b className={has ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg'}>{count}개</b>
        </span>
      </h2>

      {rooms === null ? (
        <p className="mt-2 text-sm text-muted-fg">불러오는 중…</p>
      ) : !has ? (
        <p data-testid="live-rooms-empty" className="mt-1 text-xs text-muted-fg">
          지금 열린 방이 없어요. 아래 그림을 누르면 바로 방이 만들어져요.
        </p>
      ) : (
        /* 한 줄에 두 개씩(2026-12-14 사용자 «한줄에 두개씩 나타내~ 지금은 한줄이잖아») — 옆으로 미는 한 줄·세로 한 개씩을 2칸 격자로. 넘치면 칸 안에서 아래로 민다 · 🔒 tests/live-rooms.test.ts */
        <ul data-testid="live-room-list" className="mt-2 grid grid-cols-2 gap-2">
          {worlds.slice(0, roomFold).map((w) => {
            const site = BY_SLUG.get(w.g)
            return (
              <li key={`world:${w.g}`} className="min-w-0">
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="live-world"
                  onClick={() => recordClick(w.g, site?.name ?? w.title)}
                  className="group flex items-center gap-2 rounded-xl border border-line bg-card/70 p-2 min-h-[56px] hover:border-emerald-500/60 transition-colors"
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
                    <span className="flex items-center gap-1 text-xs text-muted-fg tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      <span className="leading-snug font-bold text-emerald-600 dark:text-emerald-400">{w.n}명</span>
                      <span className="ml-auto shrink-0 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[11px] font-extrabold text-white group-hover:bg-emerald-600">들어가기</span>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
          {(rooms ?? []).slice(0, Math.max(0, roomFold - worlds.length)).map((r) => {
            const site = BY_SLUG.get(r.g)
            return (
              <li key={`${r.g}:${r.code}`} className="min-w-0">
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="live-room"
                  onClick={() => recordClick(r.g, site?.name ?? r.title)}
                  className="group flex items-center gap-2 rounded-xl border border-line bg-card/70 p-2 min-h-[56px] hover:border-emerald-500/60 transition-colors"
                >
                  <span className="relative w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-muted">
                    {site?.image ? (
                      <Image src={site.thumb ?? site.image} alt="" fill sizes="48px" className="object-cover object-top" />
                    ) : (
                      <Radio className="w-6 h-6 m-2 text-muted-fg" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-fg line-clamp-1">{site?.name.split(' ').filter((w) => /[가-힣]/.test(w)).join(' ') || r.title}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-fg tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {/* 두 줄 = 이름 / 지금/최대 명만(2026-12-10 «기다린 시간 필요 없다») */}
                      <span className="leading-snug font-bold">{r.n}/{r.max}명</span>
                      <span className="ml-auto shrink-0 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[11px] font-extrabold text-white group-hover:bg-emerald-600">들어가기</span>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}

      {count > ROOM_FOLD && (
        <button type="button" data-testid="more-rooms" aria-expanded={allRooms} onClick={() => setAllRooms((v) => !v)} className="mt-2 w-full min-h-[44px] rounded-xl border border-line text-sm font-bold text-fg hover:border-emerald-500/60 transition-colors">
          {allRooms ? '접기' : `방 ${count - ROOM_FOLD}개 더 보기`}
        </button>
      )}

      {/* 온라인 게임 아이콘 — 방이 없어도 늘 보인다. 누르면 자리 남은 방이 있으면 바로 들어가고, 없으면 새 방(킹수학 «온라인 게임» 칸처럼) */}
      <ul data-testid="online-games" aria-label="온라인 놀이 바로 가기" className="mt-2.5 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-4 gap-x-1 gap-y-2">
        {games.map((x, i) => {
          const site = BY_SLUG.get(x.g)!
          const name = koName(site.name)
          const href = viaSsam(x.joinUrl ?? (MAKEABLE.has(x.g) ? makeRoomUrl(site.url!) : site.url!))
          const what = x.joinUrl ? '들어가기' : MAKEABLE.has(x.g) ? '방 만들기' : '열기'
          return (
            <li key={x.g} className={!all && i >= FOLD ? 'max-xl:hidden' : undefined}>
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
                className="group flex flex-col items-center gap-1 rounded-lg p-1 hover:bg-emerald-500/10 transition-colors"
              >
                <span className="relative w-12 h-12">
                  <span className={`absolute inset-0 rounded-xl overflow-hidden bg-muted ring-2 ${x.n ? 'ring-emerald-500' : 'ring-transparent'}`}>
                    {(site.thumb ?? site.image) && <Image src={(site.thumb ?? site.image)!} alt="" fill sizes="48px" className="object-cover object-top" />}
                  </span>
                  {x.n > 0 && (
                    <span data-testid="online-game-n" className="absolute -top-1.5 -right-2 min-w-[1.25rem] h-5 px-1 rounded-full bg-emerald-500 text-[11px] font-extrabold leading-5 text-white text-center tabular-nums shadow">
                      {x.n > 99 ? '99+' : x.n}
                    </span>
                  )}
                </span>
                <span className="w-full text-center text-[11px] font-bold leading-tight text-fg line-clamp-1">{name}</span>
              </a>
            </li>
          )
        })}
      </ul>
      {games.length > FOLD && (
        <button type="button" data-testid="online-all" aria-expanded={all} onClick={() => setAll((v) => !v)}
          className="xl:hidden mt-1 w-full min-h-[40px] rounded-lg border border-line text-sm font-bold text-fg hover:border-emerald-500/60">
          {all ? '접기' : `전체 ${games.length}개 보기`}
        </button>
      )}
      <p className="mt-1.5 text-[11px] text-muted-fg">초록 테두리 = 지금 하는 중 · 누르면 열린 방에 들어가거나 새 방을 만들어요</p>
    </aside>
  )
}
