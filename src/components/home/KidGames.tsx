'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Gamepad2 } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { learningSites } from '@/data/projects'
import { WHILEPLAY_ORIGIN, playUrl, safeGames, thumbUrl, type KidGame } from '@/lib/kid-games'
import { AUTO_ADVANCE_MS } from '@/components/community/PopularStrip'
import { OwnerWhileplayPulse } from '@/components/home/OwnerWhileplayPulse'

const WHILEPLAY = learningSites.find((s) => s.slug === 'whileplay')
const RESUME_AFTER_MS = 8000

/** «학생이 만든 게임» — 와일플레이 바이브 코딩으로 만든 게임 중 선생님이 올린 것만(제목·화면 사진, 이름 없이).
 *  2026-12-08 사용자 «다 만든 건 선행쌤 교실놀이 학생작품란으로 보내기 버튼 · 보내면 배포까지». 한 번만 읽는다(폴링 없음) · 못 읽으면 칸째 숨김.
 *  2026-12-09 «학생이 만든 게임도 순위·누적 표시 · 인기 순위처럼 자동으로 모든 순위 순서대로» → 인기 순위와 같은 모양:
 *  순위 딱지·48시간·누적 · 한 화면씩 자동 넘김(끝이면 1등부터) · 마우스 올리거나 손대면 잠시 멈춤.
 *  첫 화면에 «새로 올린 순» 첫 줄이 보이게 낮은 카드(16:10) · 아래 큰 안내 띠는 게임이 없을 때만. */
export function KidGames() {
  const [games, setGames] = useState<KidGame[] | null>(null)
  const rail = useRef<HTMLOListElement>(null)
  const hold = useRef(0)
  const hover = useRef(false)
  useEffect(() => {
    let alive = true
    fetch(`${WHILEPLAY_ORIGIN}/api/showcase`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setGames(safeGames(j)))
      .catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!games?.length) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const id = window.setInterval(() => {
      const el = rail.current
      if (!el || document.hidden || hover.current || Date.now() < hold.current) return
      if (el.scrollWidth <= el.clientWidth + 4) return   // 한 화면에 다 들어가면 넘길 것 없음
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
        el.style.transition = 'opacity 200ms'
        el.style.opacity = '0'
        window.setTimeout(() => { el.style.scrollBehavior = 'auto'; el.scrollLeft = 0; el.style.scrollBehavior = ''; el.style.opacity = '1' }, 200)
      } else el.scrollBy({ left: el.clientWidth + gap, behavior: reduce ? 'auto' : 'smooth' })
    }, AUTO_ADVANCE_MS)
    return () => window.clearInterval(id)
  }, [games])

  if (!games || !WHILEPLAY?.url) return null
  const go = () => recordClick(WHILEPLAY.slug, WHILEPLAY.name)
  const pause = () => { hold.current = Date.now() + RESUME_AFTER_MS }
  const page = (dir: 1 | -1) => {
    pause()
    const el = rail.current
    if (el) el.scrollBy({ left: dir * (el.clientWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)), behavior: 'smooth' })
  }
  const grand = games.reduce((n, g) => n + g.plays, 0)

  return (
    <section aria-labelledby="kid-games-title" data-testid="kid-games">
      <OwnerWhileplayPulse />
      <div className="flex items-end justify-between gap-3 mb-2">
        <h2 id="kid-games-title" className="inline-flex flex-wrap items-baseline gap-x-1.5 text-lg md:text-xl font-extrabold text-fg">
          <Gamepad2 className="w-5 h-5 text-sky-500 self-center" />
          학생이 만든 게임
          <span className="text-sm font-medium text-muted-fg">48시간 놀이 순 · 새 게임은 3칸마다{grand > 0 && ` · 누적 ${grand.toLocaleString()}`}{games.length ? ` · ${games.length}개` : ''}</span>
        </h2>
        <a href={WHILEPLAY.url} target="_blank" rel="noopener noreferrer" onClick={go} className="shrink-0 inline-flex items-center text-sm font-semibold text-muted-fg hover:text-fg">
          와일플레이에서 만들기 <ArrowRight className="ml-1 w-4 h-4" />
        </a>
      </div>
      {games.length > 0 ? (
        <div className="relative">
          <button type="button" onClick={() => page(-1)} aria-label="앞 순위 보기" className="hidden md:inline-flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border border-line bg-card shadow-md items-center justify-center text-muted-fg hover:text-fg hover:border-sky-400/60">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => page(1)} aria-label="다음 순위 보기" className="hidden md:inline-flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border border-line bg-card shadow-md items-center justify-center text-muted-fg hover:text-fg hover:border-sky-400/60">
            <ChevronRight className="w-5 h-5" />
          </button>
          <ol
            ref={rail}
            data-testid="kid-games-rail"
            data-auto-ms={AUTO_ADVANCE_MS}
            onPointerEnter={(e) => e.pointerType === 'mouse' && (hover.current = true)}
            onPointerLeave={() => (hover.current = false)}
            onTouchStart={pause}
            onWheel={pause}
            onFocus={pause}
            className="flex gap-2 md:gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0 pb-1"
          >
            {games.map((g) => (
              <li key={g.id} data-kid-game={g.id} data-rank={g.rank} className="snap-start shrink-0 min-w-0 basis-[30%] sm:basis-[calc((100%-3*0.5rem)/4)] md:basis-[calc((100%-5*0.75rem)/6)] lg:basis-[calc((100%-6*0.75rem)/7)]">
                <a href={playUrl(g.id)} onClick={go} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl overflow-hidden border border-line bg-card hover:border-sky-400/70 transition-colors">
                  <span className="relative block aspect-[16/10] bg-slate-900 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- 와일플레이 서버 화면 사진(정적 내보내기) */}
                    <img src={thumbUrl(g.id)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300" />
                    <span className={`absolute top-1 left-1 min-w-6 h-6 px-1 rounded-full inline-flex items-center justify-center text-xs font-extrabold tabular-nums shadow ${
                      g.rank === 1 ? 'bg-amber-400 text-amber-950' : g.rank === 2 ? 'bg-slate-300 text-slate-900' : g.rank === 3 ? 'bg-orange-400 text-orange-950' : 'bg-black/60 text-white'
                    }`}>{g.rank}</span>
                    {g.fresh && <span data-kid-new className="absolute top-1 right-1 rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] font-black text-white shadow">NEW</span>}
                  </span>
                  <span className="block px-2 py-1.5">
                    <span className="block text-[13px] font-bold text-fg leading-snug truncate">{g.title}</span>
                    <span className="block text-xs text-muted-fg tabular-nums truncate">48시간 {g.hot.toLocaleString()}번 · 누적 {g.plays.toLocaleString()}번</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <a
          href={WHILEPLAY.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={go}
          data-testid="kid-games-go"
          className="group flex items-center gap-4 rounded-2xl p-4 border border-sky-400/30 bg-gradient-to-r from-sky-500/10 via-card to-emerald-400/10 hover:border-sky-400/70 transition-colors"
        >
          <span className="shrink-0 w-12 h-12 rounded-2xl bg-sky-500/15 inline-flex items-center justify-center text-sky-500">
            <Gamepad2 className="w-6 h-6" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-extrabold text-fg">와일플레이 — 말로 만드는 내 게임</span>
            <span className="block text-sm text-muted-fg">학생이 «선행쌤에 보내기»를 누르고 선생님이 올리면 여기 나와요 — 이름 없이 게임만</span>
          </span>
          <ArrowRight className="w-5 h-5 text-muted-fg group-hover:text-fg" />
        </a>
      )}
    </section>
  )
}
