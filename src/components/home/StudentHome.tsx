'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { Play } from 'lucide-react'
import { fetchRecentCountsOnce, fetchSettledCountsOnce, recordClick, todayKey } from '@/lib/community'
import { gameSites } from '@/lib/catalog'
import { freshKind, newsFirst } from '@/lib/ranking'
import { GRADES, SHOW, STUDENT_CHIPS, studentPicks, todayPick, type ChipKey } from '@/lib/home-picks'
import type { GradeBand } from '@/data/situations'
import { learningSites, type LearningSite } from '@/data/projects'
import { koName } from '@/lib/ko-name'
import { ContinueTiles } from '@/components/home/RecentStrip'
import { PickGrid, chipClass } from '@/components/home/PickCard'

const GAMES = newsFirst(gameSites(learningSites))
const BY = new Map(GAMES.map((s) => [s.slug, s]))
const GRADE_KEY = 'ssam.grade'
/** 지난번에 읽은 인기 — 들어오자마자 이 차례로 그린다. 보는 동안 카드가 자리를 바꿔 엉뚱한 것을 누르지 않게 새로 읽은 것은 다음에 쓴다 */
const HOT_KEY = 'ssam.hot'
const HOT_MS = 12 * 3600e3
const PAN_KEY = 'ssam.pan'

function readHot(): Record<string, number> | null {
  try {
    const v = JSON.parse(localStorage.getItem(HOT_KEY) ?? '') as { t: number; c: Record<string, number> }
    return Date.now() - v.t < HOT_MS && v.t <= Date.now() && v.c && typeof v.c === 'object' ? v.c : null
  } catch { return null }
}
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) } catch { /* 저장 막힘 — 이번만 */ } }

/** 학생 화면 — 오늘의 한 판 · 이어서 하기 · 고르기 단추 · 카드(2027-01-02). 미리 만든 화면에도 카드와 링크가 들어 있다 */
export function StudentHome() {
  const [chip, setChip] = useState<ChipKey>('hot')
  const [hot, setHot] = useState<{ counts: Record<string, number> | null; now: number }>({ counts: null, now: 0 })
  const [pan, setPan] = useState<LearningSite | null>(null)
  const [grade, setGrade] = useState<GradeBand | ''>('')

  useEffect(() => {
    let alive = true
    const now = Date.now()
    const old = readHot()
    const show = (counts: Record<string, number> | null) => { if (alive) setHot({ counts, now }) }
    if (old) show(old)
    fetchRecentCountsOnce().then((c) => { save(HOT_KEY, { t: now, c }); if (!old) show(c) }).catch(() => { if (!old) show(null) })

    const day = todayKey()
    const kept = (() => { try { const v = JSON.parse(localStorage.getItem(PAN_KEY) ?? '') as { d: string; s: string }; return v.d === day ? BY.get(v.s) : undefined } catch { return undefined } })()
    const showPan = (s: LearningSite | null | undefined) => { if (alive && s) setPan(s) }
    if (kept) showPan(kept)
    else
      fetchSettledCountsOnce(now)
        .then((c) => { const s = todayPick(GAMES, c, day); if (s) save(PAN_KEY, { d: day, s: s.slug }); showPan(s) })
        .catch(() => showPan(todayPick(GAMES, null, day)))

    const g = (() => { try { return localStorage.getItem(GRADE_KEY) } catch { return null } })()
    const first = () => { if (g === '12' || g === '34' || g === '56') setGrade(g) }
    first()
    const reset = () => setChip('hot')
    window.addEventListener('ssamzip:home-reset', reset)
    return () => { alive = false; window.removeEventListener('ssamzip:home-reset', reset) }
  }, [])

  // 바로 위 «오늘의 한 판»에 나온 곳은 인기 카드에서 한 번 더 보이지 않게 뺀다
  const list = useMemo(() => studentPicks(GAMES, chip, hot.counts, hot.now, grade).filter((s) => chip !== 'hot' || s.slug !== pan?.slug).slice(0, SHOW), [chip, hot, grade, pan])

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-col md:flex-row gap-3">
        <TodayPan site={pan} />
        <ContinueTiles className="hidden md:block md:w-[54%] shrink-0" />
      </div>

      <section aria-label="놀이 고르기" data-testid="student-picks">
        <div role="group" aria-label="고르기" className="mb-3 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
          {STUDENT_CHIPS.map((c) => (
            <button
              key={c.key}
              type="button"
              data-chip={c.key}
              aria-pressed={chip === c.key}
              onClick={() => setChip(c.key)}
              className={`${chipClass(chip === c.key)} ${c.on === 'phone' ? 'md:hidden' : c.on === 'wide' ? 'max-md:hidden' : ''}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        {chip === 'mine' && (
          <div role="group" aria-label="내 학년" data-testid="my-grade" className="md:hidden mb-3 flex items-center gap-2">
            {GRADES.map((g) => (
              <button key={g.key} type="button" aria-pressed={grade === g.key} onClick={() => { setGrade(g.key); save(GRADE_KEY, g.key) }} className={`${chipClass(grade === g.key, 'green')} flex-1 px-1`}>
                {g.label}
              </button>
            ))}
          </div>
        )}
        {chip === 'mine' && !grade ? (
          <p className="md:hidden py-6 text-center text-muted-fg">학년을 한 번 고르면 이 기기가 기억해요.</p>
        ) : (
          <PickGrid testid="student-grid" sites={list} freshOf={(s) => (hot.now ? freshKind(s, hot.now) : null)} />
        )}
      </section>
    </div>
  )
}

/** 오늘의 한 판 — 날마다 한 곳. 폰은 낮은 가로 카드 */
function TodayPan({ site }: { site: LearningSite | null }) {
  return (
    <section aria-labelledby="today-title" data-testid="today-pan" className="flex-1 min-w-0 rounded-2xl border border-line bg-card p-2.5 md:p-3 shadow-sm">
      <a
        href={site?.url}
        data-slug={site?.slug}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!site}
        onClick={site ? () => recordClick(site.slug, site.name) : undefined}
        className="group flex items-center gap-3 md:gap-4"
      >
        <span className="relative block shrink-0 w-[112px] md:w-[200px] aspect-[16/10] overflow-hidden rounded-xl bg-muted">
          {site && <Image src={site.thumb ?? site.image} alt="" fill sizes="200px" className="object-cover object-top" />}
        </span>
        <span className="min-w-0 flex-1 flex max-md:items-center md:flex-col gap-2 md:gap-3">
          <span className="min-w-0 max-md:flex-1">
            <span id="today-title" className="block text-[13px] md:text-sm font-bold text-primary-700 dark:text-primary-300">오늘의 한 판</span>
            <span className="block text-base md:text-xl font-extrabold leading-snug text-fg line-clamp-2 min-h-[1.4em]">{site && koName(site.name)}</span>
          </span>
          <span className={`shrink-0 self-center md:self-start inline-flex items-center gap-1 min-h-11 px-4 rounded-full bg-amber-300 text-[15px] font-extrabold text-amber-950 group-hover:bg-amber-400 ${site ? '' : 'opacity-0'}`}>
            <Play className="w-4 h-4 fill-current" aria-hidden /> 바로 하기
          </span>
        </span>
      </a>
    </section>
  )
}
