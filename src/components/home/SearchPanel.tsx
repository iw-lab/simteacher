'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ExternalLink } from 'lucide-react'
import { recordClick } from '@/lib/community'
import { newsFirst } from '@/lib/ranking'
import { findTitles, gameSites, searchAll } from '@/lib/catalog'
import { setHomeQuery } from '@/lib/home-search'
import { fetchKidGamesOnce, playUrl, thumbUrl, type KidGame } from '@/lib/kid-games'
import { learningSites, teacherTools } from '@/data/projects'
import { previewSites } from '@/data/preview'

export const SEARCH_ALL = { games: newsFirst(gameSites(learningSites)), sites: learningSites, teacher: teacherTools, preview: previewSites }
const WHILEPLAY = learningSites.find((s) => s.slug === 'whileplay')
/** 처음 누르면 보이는 말 — 전부 실제로 나오는 말(tests/catalog-search.test.ts) */
export const HINTS = ['축구', '자동차', '구구단', '받아쓰기', '끝말잇기', '고양이', '2인용']
const SHOW = 8

type Row = { key: string; name: string; note: string; img?: string; href?: string; where: string; slug?: string }

/** 찾기 칸 바로 밑에 뜨는 결과 — 놀이·도구·출시 전·학생이 만든 것까지. 누르면 새 탭으로 연다.
 *  작품 자료가 무거워 찾기 칸을 누를 때 받는다(HomeSearch 가 dynamic 으로 부른다) */
export function SearchPanel({ q, onPick, onList }: { q: string; onPick: () => void; onList: () => void }) {
  const [kids, setKids] = useState<KidGame[]>([])
  useEffect(() => {
    let alive = true
    void fetchKidGamesOnce().then((g) => alive && g && setKids(g))
    return () => { alive = false }
  }, [])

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
  const opened = (r: Row) => { if (r.slug && r.href) recordClick(r.slug, r.slug === 'whileplay' && WHILEPLAY ? WHILEPLAY.name : r.name) }

  if (!typed)
    return (
      <div className="flex flex-wrap gap-2 p-3">
        {HINTS.map((h) => (
          <button key={h} type="button" onClick={() => { setHomeQuery(h); onPick() }} className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-fg hover:border-primary-500/60">
            {h}
          </button>
        ))}
      </div>
    )
  return (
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
        <button type="button" onClick={onList} data-testid="home-search-more" className="w-full min-h-11 border-t border-line inline-flex items-center justify-center gap-1.5 text-sm font-bold text-primary-700 dark:text-primary-200 hover:bg-muted">
          {total}개 모두 보기 <ArrowDown className="w-4 h-4" aria-hidden />
        </button>
      )}
    </>
  )
}
