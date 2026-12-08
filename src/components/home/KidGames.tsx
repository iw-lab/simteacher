'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Gamepad2 } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { learningSites } from '@/data/projects'
import { WHILEPLAY_ORIGIN, playUrl, safeGames, thumbUrl, type KidGame } from '@/lib/kid-games'

const WHILEPLAY = learningSites.find((s) => s.slug === 'whileplay')

/** «학생이 만든 게임» — 와일플레이 바이브 코딩으로 만든 게임 중 선생님이 올린 것만(제목·화면 사진, 이름 없이).
 *  2026-12-08 사용자 «다 만든 건 선행쌤 교실놀이 학생작품란으로 보내기 버튼 · 보내면 배포까지». 한 번만 읽는다(폴링 없음) · 못 읽으면 칸째 숨김. */
export function KidGames() {
  const [games, setGames] = useState<KidGame[] | null>(null)
  useEffect(() => {
    let alive = true
    fetch(`${WHILEPLAY_ORIGIN}/api/showcase`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setGames(safeGames(j)))
      .catch(() => {})
    return () => { alive = false }
  }, [])

  if (!games || !WHILEPLAY?.url) return null
  const go = () => recordClick(WHILEPLAY.slug, WHILEPLAY.name)

  return (
    <section aria-labelledby="kid-games-title" data-testid="kid-games">
      <div className="flex items-end justify-between gap-3 mb-3">
        <h2 id="kid-games-title" className="inline-flex flex-wrap items-baseline gap-x-1.5 text-lg md:text-xl font-extrabold text-fg">
          <Gamepad2 className="w-5 h-5 text-sky-500 self-center" />
          학생이 만든 게임
          <span className="text-sm font-medium text-muted-fg">바이브 코딩 · 선생님이 올린 것{games.length ? ` · ${games.length}개` : ''}</span>
        </h2>
        <a href={WHILEPLAY.url} target="_blank" rel="noopener noreferrer" onClick={go} className="shrink-0 inline-flex items-center text-sm font-semibold text-muted-fg hover:text-fg">
          와일플레이에서 만들기 <ArrowRight className="ml-1 w-4 h-4" />
        </a>
      </div>
      {games.length > 0 && (
        <ol data-testid="kid-games-rail" className="flex gap-2 md:gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth">
          {games.map((g) => (
            <li key={g.id} data-kid-game={g.id} className="snap-start shrink-0 min-w-0 basis-[calc((100%-1*0.5rem)/2)] sm:basis-[calc((100%-3*0.5rem)/4)] lg:basis-[calc((100%-5*0.75rem)/6)]">
              <a href={playUrl(g.id)} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl overflow-hidden border border-line bg-card hover:border-sky-400/70 transition-colors">
                <span className="block aspect-[4/3] bg-slate-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 와일플레이 서버 화면 사진(정적 내보내기) */}
                  <img src={thumbUrl(g.id)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300" />
                </span>
                <span className="block px-2.5 py-2 text-sm font-bold text-fg truncate">{g.title}</span>
              </a>
            </li>
          ))}
        </ol>
      )}
      <a
        href={WHILEPLAY.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={go}
        data-testid="kid-games-go"
        className={`group flex items-center gap-4 rounded-2xl p-4 border border-sky-400/30 bg-gradient-to-r from-sky-500/10 via-card to-emerald-400/10 hover:border-sky-400/70 transition-colors ${games.length ? 'mt-3' : ''}`}
      >
        <span className="shrink-0 w-12 h-12 rounded-2xl bg-sky-500/15 inline-flex items-center justify-center text-sky-500">
          <Gamepad2 className="w-6 h-6" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-extrabold text-fg">와일플레이 — 말로 만드는 내 게임</span>
          <span className="block text-sm text-muted-fg">
            {games.length ? '누르면 바로 해 볼 수 있어요 · 이름 없이 게임만' : '학생이 «선행쌤에 보내기»를 누르고 선생님이 올리면 여기 나와요 — 이름 없이 게임만'}
          </span>
        </span>
        <ArrowRight className="w-5 h-5 text-muted-fg group-hover:text-fg" />
      </a>
    </section>
  )
}
