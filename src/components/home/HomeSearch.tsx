'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ExternalLink, Search, X } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { newestFirst } from '@/lib/ranking'
import { findTitles, gameSites, searchAll } from '@/lib/catalog'
import { FIND_EVENT, FIND_HASH, setHomeQuery, useHomeQuery } from '@/lib/home-search'
import { fetchKidGamesOnce, playUrl, thumbUrl, type KidGame } from '@/lib/kid-games'
import { learningSites, teacherTools } from '@/data/projects'
import { previewSites } from '@/data/preview'

const GAMES = newestFirst(gameSites(learningSites))
export const SEARCH_ALL = { games: GAMES, sites: learningSites, teacher: teacherTools, preview: previewSites }
const WHILEPLAY = learningSites.find((s) => s.slug === 'whileplay')
/** 처음 누르면 보이는 말 — 전부 실제로 나오는 말(tests/catalog-search.test.ts) */
export const HINTS = ['축구', '자동차', '구구단', '받아쓰기', '끝말잇기', '고양이', '2인용']
const SHOW = 8

type Row = { key: string; name: string; note: string; img?: string; href?: string; where: string; slug?: string }

/** 첫 화면 맨 위 찾기(2026-12-23 사용자 «검색기능이 잘 안 보이고 · 축구라고 치면 축구 게임이 검색되게»).
 *  치는 대로 바로 밑에 결과가 뜬다 — 네 탭과 학생이 만든 것까지. 누르면 새 탭으로 연다. 목록(Catalog)도 같은 말로 좁혀진다. */
export function HomeSearch({ className = '' }: { className?: string }) {
  const q = useHomeQuery()
  const [open, setOpen] = useState(false)
  const [kids, setKids] = useState<KidGame[]>([])
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const go = () => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      input.current?.focus({ preventScroll: true })
      setOpen(true)
    }
    const hash = () => {
      if (location.hash !== FIND_HASH) return
      history.replaceState(history.state, '', location.pathname + location.search)
      go()
    }
    hash()
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener(FIND_EVENT, go)
    window.addEventListener('hashchange', hash)
    document.addEventListener('pointerdown', off)
    return () => {
      window.removeEventListener(FIND_EVENT, go)
      window.removeEventListener('hashchange', hash)
      document.removeEventListener('pointerdown', off)
    }
  }, [])
  useEffect(() => {
    if (!open) return
    let alive = true
    void fetchKidGamesOnce().then((g) => alive && g && setKids(g))
    return () => { alive = false }
  }, [open])

  const typed = q.trim() !== ''
  const { rows, total, instead } = useMemo(() => {
    const r = searchAll(q, SEARCH_ALL)
    const mine = findTitles(kids, q)
    const site = (where: string) => (s: { slug: string; name: string; tagline: string; thumb?: string; image: string; url?: string }): Row =>
      ({ key: s.slug, slug: s.slug, name: s.name, note: s.tagline, img: s.thumb ?? s.image, href: s.url, where })
    const kidRows = mine.map((g): Row => ({ key: g.id, slug: 'whileplay', name: g.title, note: '친구가 와일플레이로 만들었어요', img: thumbUrl(g.id), href: playUrl(g.id), where: '학생 작품' }))
    const own = [...r.games.map(site('교실 놀이')), ...r.tools.map(site('수업 보조 도구')), ...r.teacher.map(site('선생님 도구')), ...r.preview.map(site('출시 전'))]
    // 찾던 운동이 우리 목록엔 없고 학생 작품엔 있으면 그것이 먼저
    const rows = r.instead ? [...kidRows, ...own] : [...own, ...kidRows]
    return { rows, total: rows.length, instead: r.instead && !mine.length }
  }, [q, kids])

  const toList = () => {
    setOpen(false)
    input.current?.blur()
    document.getElementById('learning-sites')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const opened = (r: Row) => { if (r.slug && r.href) recordClick(r.slug, r.slug === 'whileplay' && WHILEPLAY ? WHILEPLAY.name : r.name) }

  return (
    <div
      ref={box}
      role="search"
      className={`relative ${className}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); input.current?.blur() } }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}
    >
      <label className="relative block">
        <span className="sr-only">놀이·사이트 찾기</span>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-primary-600 dark:text-primary-300" aria-hidden />
        <input
          ref={input}
          type="search"
          data-testid="home-search"
          value={q}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => { setHomeQuery(e.target.value); setOpen(true) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && typed) toList() }}
          placeholder="무엇을 찾아요? 예: 축구"
          autoComplete="off"
          spellCheck={false}
          aria-controls="home-search-panel"
          className="[&::-webkit-search-cancel-button]:hidden w-full h-11 pl-11 pr-11 rounded-xl border-2 border-primary-500/70 bg-card text-base font-medium text-fg placeholder:text-muted-fg shadow-[0_0_0_4px] shadow-primary-500/10 focus:outline-none focus:border-primary-500 focus:shadow-primary-500/25"
        />
        {q && (
          <button type="button" onClick={() => { setHomeQuery(''); input.current?.focus() }} aria-label="찾기 지우기" className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-muted-fg hover:text-fg">
            <X className="w-4 h-4" />
          </button>
        )}
      </label>
      {open && (
        <div id="home-search-panel" data-testid="home-search-panel" className="absolute z-40 left-0 top-full mt-2 w-full xl:w-[min(640px,60vw)] rounded-2xl border border-line bg-card shadow-2xl overflow-hidden">
          {!typed ? (
            <div className="flex flex-wrap gap-2 p-3">
              {HINTS.map((h) => (
                <button key={h} type="button" onClick={() => { setHomeQuery(h); input.current?.focus() }} className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-fg hover:border-primary-500/60">
                  {h}
                </button>
              ))}
            </div>
          ) : (
            <>
              {(instead || !total) && (
                <p data-testid="home-search-none" className="px-4 pt-3 pb-1 text-sm text-muted-fg">
                  «<b className="text-fg">{q.trim()}</b>»{instead ? ' 놀이는 아직 없어요. 다른 운동은 있어요.' : '에 맞는 것이 없어요. 다른 말로 찾아봐요.'}
                </p>
              )}
              <ul className="max-h-[min(60vh,520px)] overflow-y-auto overscroll-contain p-1.5">
                {rows.slice(0, SHOW).map((r) => (
                  <li key={r.key}>
                    <a
                      href={r.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-disabled={!r.href}
                      data-found={r.key}
                      onClick={() => opened(r)}
                      className="group flex items-center gap-3 rounded-xl p-1.5 hover:bg-muted focus-visible:bg-muted outline-none"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- 학생 작품 사진은 바깥 서버라 next/image 를 못 쓴다 */}
                      <img src={r.img} alt="" loading="lazy" decoding="async" className="shrink-0 w-[72px] h-[45px] rounded-lg object-cover object-top bg-muted" />
                      <span className="flex-1 min-w-0">
                        <b className="block truncate text-[15px] text-fg">{r.name}</b>
                        <span className="block truncate text-[13px] text-muted-fg">{r.note}</span>
                      </span>
                      <span className="hidden sm:inline shrink-0 text-xs text-muted-fg">{r.where}</span>
                      <ExternalLink className="shrink-0 w-4 h-4 mr-1.5 text-muted-fg group-hover:text-fg" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
              {total > SHOW && (
                <button type="button" onClick={toList} data-testid="home-search-more" className="w-full min-h-11 border-t border-line inline-flex items-center justify-center gap-1.5 text-sm font-bold text-primary-700 dark:text-primary-200 hover:bg-muted">
                  {total}개 모두 보기 <ArrowDown className="w-4 h-4" aria-hidden />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
