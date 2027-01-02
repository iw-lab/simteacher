'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { Play } from 'lucide-react'
import { fetchRecentCountsOnce, fetchSettledCountsOnce, recordClick, todayKey } from '@/lib/community'
import { gameSites } from '@/lib/catalog'
import { freshKind, newsFirst } from '@/lib/ranking'
import { GRADES, SHOW, STUDENT_CHIPS, rankMark, studentPicks, todayPick, type ChipKey } from '@/lib/home-picks'
import type { GradeBand } from '@/data/situations'
import { learningSites, type LearningSite } from '@/data/projects'
import { koName } from '@/lib/ko-name'
import { ContinueTiles } from '@/components/home/RecentStrip'
import { holdPicks, picksShown } from '@/lib/pick-hold'
import { PickGrid, chipClass } from '@/components/home/PickCard'

const GAMES = newsFirst(gameSites(learningSites))
const BY = new Map(GAMES.map((s) => [s.slug, s]))
const GRADE_KEY = 'ssam.grade'
/** 지난번에 읽은 인기 — 이번 집계가 늦거나 막혔을 때만 이 차례로 그린다 */
const HOT_KEY = 'ssam.hot'
const HOT_MS = 12 * 3600e3
const PAN_KEY = 'ssam.pan'
/** 새로 읽은 인기를 이만큼 기다리고, 안 오면 지난번 것으로(카드를 감추는 2.5초보다 짧게) */
const SPARE_MS = 1500
/** 카드 차례 — real = 방금 읽은 최근 48시간 집계(이때만 순위 숫자를 붙인다) */
interface Hot { counts: Record<string, number> | null; now: number; real: boolean }

function readHot(): Record<string, number> | null {
  try {
    const v = JSON.parse(localStorage.getItem(HOT_KEY) ?? '') as { t: number; c: Record<string, number> }
    return Date.now() - v.t < HOT_MS && v.t <= Date.now() && v.c && typeof v.c === 'object' ? v.c : null
  } catch { return null }
}
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) } catch { /* 저장 막힘 — 이번만 */ } }

/** 학생 화면 — 이어서 하기 · 오늘의 한 판 · 고르기 단추 · 카드(2027-01-02). 미리 만든 화면에도 카드와 링크가 들어 있다 */
export function StudentHome() {
  const [chip, setChip] = useState<ChipKey>('hot')
  const [hot, setHot] = useState<Hot>({ counts: null, now: 0, real: false })
  const late = useRef<Hot | null>(null)   // 보여 준 뒤에 온 것 — 단추를 눌러 어차피 카드가 바뀔 때 쓴다
  useLayoutEffect(() => holdPicks(), [])
  const [pan, setPan] = useState<LearningSite | null>(null)
  const [grade, setGrade] = useState<GradeBand | ''>('')

  const choose = (k: ChipKey) => {
    if (late.current) { setHot(late.current); late.current = null }
    setChip(k)
  }

  useEffect(() => {
    let alive = true
    const now = Date.now()
    const old = readHot()
    const fresh = fetchRecentCountsOnce().then((c) => { save(HOT_KEY, { t: now, c }); return c }, () => null)

    const day = todayKey()
    const kept = (() => { try { const v = JSON.parse(localStorage.getItem(PAN_KEY) ?? '') as { d: string; s: string }; return v.d === day ? BY.get(v.s) : undefined } catch { return undefined } })()
    const panOf = kept
      ? Promise.resolve(kept)
      : fetchSettledCountsOnce(now)
          .then((c) => { const s = todayPick(GAMES, c, day); if (s) save(PAN_KEY, { d: day, s: s.slug }); return s })
          .catch(() => todayPick(GAMES, null, day))
    void panOf.then((s) => { if (alive && s) setPan(s) })
    const put = (next: Hot) => {
      if (!alive) return
      if (shown || picksShown()) late.current = next
      else { shown = true; setHot(next) }
    }
    // 방금 읽은 것이 먼저. 늦거나 막히면 지난번 차례로 보여 주되 순위 숫자는 안 붙인다(48시간 진짜 순위가 아니다)
    let shown = false
    const spare = () => { if (old && !shown) put({ counts: old, now, real: false }) }
    const t = window.setTimeout(spare, SPARE_MS)
    void fresh.then((c) => { if (c) put({ counts: c, now, real: true }); else if (old) spare(); else put({ counts: null, now, real: false }) })

    const g = (() => { try { return localStorage.getItem(GRADE_KEY) } catch { return null } })()
    const first = () => { if (g === '12' || g === '34' || g === '56') setGrade(g) }
    first()
    const reset = () => choose('hot')
    window.addEventListener('ssamzip:home-reset', reset)
    return () => { alive = false; window.clearTimeout(t); window.removeEventListener('ssamzip:home-reset', reset) }
  }, [])

  // «오늘의 한 판»도 빼지 않는다 — 빼면 인기 순위 번호가 건너뛴다(2027-01-02)
  const list = useMemo(() => studentPicks(GAMES, chip, hot.counts, hot.now, grade).slice(0, SHOW), [chip, hot, grade])

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-col md:flex-row gap-3">
        <ContinueTiles big className="md:order-last md:w-[54%] shrink-0" />
        <TodayPan site={pan} />
      </div>

      <section aria-label="놀이 고르기" data-testid="student-picks">
        <div role="group" aria-label="고르기" className="mb-3 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
          {STUDENT_CHIPS.map((c) => (
            <button
              key={c.key}
              type="button"
              data-chip={c.key}
              aria-pressed={chip === c.key}
              onClick={() => choose(c.key)}
              className={`${chipClass(chip === c.key)} ${c.on === 'phone' ? 'md:hidden' : c.on === 'wide' ? 'max-md:hidden' : ''}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        {chip === 'mine' && (
          <div role="group" aria-label="내 학년" data-testid="my-grade" className="mb-3 flex items-center gap-2">
            {GRADES.map((g) => (
              <button key={g.key} type="button" aria-pressed={grade === g.key} onClick={() => { setGrade(g.key); save(GRADE_KEY, g.key) }} className={`${chipClass(grade === g.key, 'green')} flex-1 px-1`}>
                {g.label}
              </button>
            ))}
          </div>
        )}
        {chip === 'mine' && !grade ? (
          <p className="py-6 text-center text-muted-fg">학년을 한 번 고르면 이 기기가 기억해요.</p>
        ) : (
          <PickGrid testid="student-grid" sites={list} markOf={chip === 'hot' && hot.real ? rankMark : undefined} ready={hot.now > 0} freshOf={(s) => (hot.now ? freshKind(s, hot.now) : null)} />
        )}
      </section>
    </div>
  )
}

/** 오늘의 한 판 — 날마다 한 곳. 폰은 낮은 가로 카드 */
function TodayPan({ site }: { site: LearningSite | null }) {
  return (
    <section aria-labelledby="today-title" data-testid="today-pan" className="flex-1 min-w-0 rounded-2xl border border-line bg-card p-2.5 2xl:p-3 shadow-sm">
      <a
        href={site?.url}
        data-slug={site?.slug}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!site}
        onClick={site ? () => recordClick(site.slug, site.name) : undefined}
        className="group flex items-center gap-3 md:gap-4"
      >
        <span className="relative block shrink-0 w-[112px] md:w-[136px] 2xl:w-[200px] aspect-[16/10] overflow-hidden rounded-xl bg-muted">
          {site && <Image src={site.thumb ?? site.image} alt="" fill sizes="200px" className="object-cover object-top" />}
        </span>
        <span className="min-w-0 flex-1 flex max-md:items-center md:flex-col gap-2 2xl:gap-3">
          <span className="min-w-0 max-md:flex-1">
            <span id="today-title" className="block text-[13px] md:text-sm font-bold text-primary-700 dark:text-primary-300">오늘의 한 판</span>
            <span className="block text-base md:text-lg 2xl:text-xl font-extrabold leading-snug text-fg line-clamp-2 min-h-[1.4em]">{site && koName(site.name)}</span>
          </span>
          <span className={`shrink-0 self-center md:self-start inline-flex items-center gap-1 min-h-11 px-4 rounded-full bg-amber-300 text-[15px] font-extrabold text-amber-950 group-hover:bg-amber-400 ${site ? '' : 'opacity-0'}`}>
            <Play className="w-4 h-4 fill-current" aria-hidden /> 바로 하기
          </span>
        </span>
      </a>
    </section>
  )
}
