'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { History, X } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { learningSites } from '@/data/projects'
import { RECENT_EVENT, RECENT_KEY, clearRecent, readRecent, removeRecent, resolveRecent } from '@/lib/recent'

/** 최근 실행 한 줄 — 이 컴퓨터에서 연 게임·도구를 최근 것부터(킹수학 «최근 실행»과 같은 쓰임, 2026-12-14).
 *  기록이 없으면 칸째 숨는다. 서버 렌더에선 늘 비어 있다(저장소는 브라우저에만 있음) → 뜬 뒤에 채운다.
 *  지우기는 창(알림창) 대신 같은 줄에서 한 번 더 묻는다. */
export function RecentStrip({ className = '' }: { className?: string }) {
  const [slugs, setSlugs] = useState<string[]>([])
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    const load = () => setSlugs(readRecent())
    load()
    const onStorage = (e: StorageEvent) => (e.key === null || e.key === RECENT_KEY) && load()
    window.addEventListener(RECENT_EVENT, load)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(RECENT_EVENT, load)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const list = resolveRecent(slugs, learningSites)
  if (!list.length) return null

  return (
    <section data-testid="recent-strip" aria-label="최근 실행" className={`flex items-center gap-2 md:gap-3 ${className}`}>
      <span className="shrink-0 inline-flex items-center gap-1 text-sm font-bold text-fg">
        <History className="w-4 h-4 text-primary-500" aria-hidden />
        <span className="hidden sm:inline">최근 실행</span>
      </span>
      <ol className="flex-1 min-w-0 flex gap-2 overflow-x-auto no-scrollbar pt-1.5 pr-1.5">
        {list.map((site) => (
          <li key={site.slug} className="group relative shrink-0">
            <a
              data-slug={site.slug}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => recordClick(site.slug, site.name)}
              title={site.name}
              className="flex items-center gap-2 h-10 pl-1 pr-3 rounded-xl border border-line bg-card hover:border-primary-500/60 transition-colors"
            >
              <span className="relative w-12 h-8 rounded-lg overflow-hidden bg-muted shrink-0">
                <Image src={site.thumb ?? site.image} alt="" fill sizes="48px" className="object-cover object-top" />
              </span>
              <span className="max-w-[9rem] truncate text-sm font-medium text-fg">{site.name}</span>
            </a>
            {/* 하나만 지우기 — 마우스를 올리면 오른쪽 위에 ×(터치 화면은 늘 보임) */}
            <button
              type="button"
              data-testid="recent-remove"
              aria-label={`${site.name} 최근 실행에서 지우기`}
              title="지우기"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                removeRecent(site.slug)
              }}
              className="absolute -top-1.5 -right-1.5 z-10 grid place-items-center w-5 h-5 rounded-full bg-neutral-700 text-white shadow ring-2 ring-card opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 hover:bg-red-500 transition-opacity"
            >
              <X className="w-3 h-3" strokeWidth={3} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      {asking ? (
        <span className="shrink-0 inline-flex items-center gap-1 text-sm">
          <span className="hidden md:inline text-muted-fg">이 컴퓨터 기록을 지울까요?</span>
          <button
            type="button"
            data-testid="recent-clear-yes"
            onClick={() => {
              clearRecent()
              setAsking(false)
            }}
            className="px-2 h-8 rounded-lg bg-red-500/90 text-white font-bold hover:bg-red-500"
          >
            지우기
          </button>
          <button type="button" onClick={() => setAsking(false)} className="px-2 h-8 rounded-lg border border-line text-muted-fg hover:text-fg">
            취소
          </button>
        </span>
      ) : (
        <button
          type="button"
          data-testid="recent-clear"
          onClick={() => setAsking(true)}
          className="shrink-0 px-2 h-8 rounded-lg text-sm text-muted-fg hover:text-fg hover:bg-muted"
        >
          지우기
        </button>
      )}
    </section>
  )
}
