'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { Play } from 'lucide-react'
import { fetchRecentCountsOnce, fetchSettledCountsOnce, fetchTotalCountsOnce, recordClick, todayKey } from '@/lib/community'
import { gameSites, searchAll } from '@/lib/catalog'
import { freshKind, newsFirst, rankByClicks } from '@/lib/ranking'
import { STUDENT_CHIPS, rankMark, studentPicks, todayPick, type ChipKey } from '@/lib/home-picks'
import { setHomeQuery, useHomeQuery } from '@/lib/home-search'
import { useHomeView } from '@/lib/home-view'
import { learningSites, type LearningSite } from '@/data/projects'
import { koName } from '@/lib/ko-name'
import { RoomsTile, useLiveCounts } from '@/components/community/LiveRooms'
import { Elsewhere } from '@/components/home/Catalog'
import { LiveBadge } from '@/components/home/LiveBadge'
import { ContinueTiles } from '@/components/home/RecentStrip'
import { GameGrid } from '@/components/home/GameGrid'
import { SEARCH_ALL } from '@/components/home/SearchPanel'
import { holdPicks, picksShown } from '@/lib/pick-hold'

const GAMES = newsFirst(gameSites(learningSites))
const BY = new Map(GAMES.map((s) => [s.slug, s]))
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

/** 학생 화면 — 이어서 하기 · 오늘의 한 판(폰은 온라인 방과 나란히) · 종류 단추 · 카드(2027-01-02). 카드가 곧 전체 목록이라 모든 놀이 링크가 미리 만든 화면에 들어 있다 */
export function StudentHome() {
  const [chip, setChip] = useState<ChipKey>('all')
  const [low, setLow] = useState(false)   // «1·2학년만»
  const [step, setStep] = useState(0)     // «더 보기»를 누른 수
  const q = useHomeQuery(), typed = q.trim() !== ''
  const view = useHomeView()
  // 카드 차례를 정하는 것 한 벌 — 한 번에 넣는다. 나눠 넣으면 카드가 두 번 움직인다
  const [hot, setHot] = useState<Hot>({ counts: null, now: 0, real: false })
  const late = useRef<Hot | null>(null)   // 보여 준 뒤에 온 것 — 단추를 눌러 어차피 카드가 바뀔 때 쓴다
  useLayoutEffect(() => holdPicks(), [])
  const [pan, setPan] = useState<LearningSite | null>(null)
  const [totals, setTotals] = useState<Record<string, number> | null>(null)

  const swap = () => {
    if (late.current) { setHot(late.current); late.current = null }
    setStep(0)
  }

  useEffect(() => {
    let alive = true
    const now = Date.now()
    const old = readHot()
    const fresh = fetchRecentCountsOnce().then((c) => { save(HOT_KEY, { t: now, c }); return c }, () => null)
    fetchTotalCountsOnce().then((c) => { if (alive) setTotals(c) }, () => {})

    // 오늘의 한 판 — 지금 1위와 같은 놀이면 다음 것으로. 둘 다 안 뒤 한 번만 그린다(보인 뒤에 바뀌지 않게)
    const day = todayKey()
    const kept = (() => { try { const v = JSON.parse(localStorage.getItem(PAN_KEY) ?? '') as { d: string; s: string }; return v.d === day ? BY.get(v.s) : undefined } catch { return undefined } })()
    let panned = false
    const show = (s: LearningSite | null | undefined) => { if (alive && s && !panned) { panned = true; setPan(s) } }
    void fresh.then(async (c) => {
      const first = c ? rankByClicks(GAMES, c)[0]?.slug : undefined
      if (kept && kept.slug !== first) return show(kept)
      const settled = await fetchSettledCountsOnce(now).catch(() => null)
      const s = todayPick(GAMES, settled, day, first)
      if (s && settled) save(PAN_KEY, { d: day, s: s.slug })
      show(s)
    })

    const put = (next: Hot) => {
      if (!alive) return
      if (shown || picksShown()) late.current = next
      else { shown = true; setHot(next) }
    }
    // 방금 읽은 것이 먼저. 늦거나 막히면 지난번 차례로 보여 주되 순위 숫자는 안 붙인다(48시간 진짜 순위가 아니다)
    let shown = false
    const spare = () => { if (old && !shown) put({ counts: old, now, real: false }); show(kept) }
    const t = window.setTimeout(spare, SPARE_MS)
    void fresh.then((c) => { if (c) put({ counts: c, now, real: true }); else if (old) spare(); else put({ counts: null, now, real: false }) })

    const reset = () => { swap(); setChip('all'); setLow(false); setHomeQuery('') }
    window.addEventListener('ssamzip:home-reset', reset)
    return () => { alive = false; window.clearTimeout(t); window.removeEventListener('ssamzip:home-reset', reset) }
  }, [])

  const found = useMemo(() => searchAll(q, SEARCH_ALL), [q])
  const picks = useMemo(() => studentPicks(GAMES, chip, hot.counts, hot.now, low), [chip, hot, low])
  const sites: LearningSite[] = typed ? found.games : picks
  const ranked = hot.real && !typed && chip !== 'new'
  const views = (slug: string) => (totals ? totals[slug] ?? 0 : undefined)
  const kind = STUDENT_CHIPS.find((c) => c.key === chip)!.label
  const title = typed ? `찾은 놀이 ${sites.length}개` : chip === 'new' ? '새로 나온 놀이' : chip === 'all' ? '요즘 인기' : `요즘 인기 ${kind}`
  const other = found.tools.length + found.teacher.length + found.preview.length

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-2 xl:flex xl:flex-row gap-2 md:gap-3">
        <ContinueTiles big className="col-span-2 xl:order-last xl:w-[54%] shrink-0" />
        <TodayPan site={pan} />
        <RoomsTile className="xl:hidden" />
      </div>

      {/* id = 찾기 «목록 보기»·메뉴가 오는 자리. 선생님 화면에서는 아래 전체 목록(Catalog)이 그 자리다 */}
      <section id={view === 'student' ? 'learning-sites' : undefined} aria-labelledby="picks-title" data-testid="student-picks" className="scroll-mt-36 md:scroll-mt-24">
        <div role="group" aria-label="종류 고르기" data-testid="kind-chips" className="grid grid-cols-5 gap-1.5 md:flex md:flex-wrap md:gap-2">
          {STUDENT_CHIPS.map((c) => (
            <button
              key={c.key}
              type="button"
              data-chip={c.key}
              aria-pressed={!typed && chip === c.key}
              onClick={() => { swap(); setHomeQuery(''); setChip(c.key) }}
              className={`inline-flex items-center justify-center min-h-11 md:px-4 rounded-full border text-sm md:text-[15px] font-bold whitespace-nowrap transition-colors ${!typed && chip === c.key ? 'border-primary-600 bg-primary-600 text-white' : 'border-line bg-card text-fg hover:border-primary-500/60'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 min-h-11">
          <h2 id="picks-title" className="text-lg md:text-xl font-extrabold text-fg">{title}</h2>
          {!typed && (
            <button type="button" role="switch" aria-checked={low} data-testid="low-grade" onClick={() => { swap(); setLow(!low) }} className="shrink-0 inline-flex items-center gap-2 min-h-11 text-sm font-bold text-fg">
              1·2학년만
              <span aria-hidden className={`relative w-10 h-6 rounded-full border transition-colors ${low ? 'border-primary-600 bg-primary-600' : 'border-muted-fg/60 bg-muted'}`}>
                <span className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full transition-transform ${low ? 'translate-x-4 bg-white' : 'bg-muted-fg'}`} />
              </span>
            </button>
          )}
        </div>
        {typed && found.instead && (
          <p className="pb-3 text-muted-fg" data-testid="catalog-instead">«<b className="text-fg">{q.trim()}</b>» 놀이는 이 목록에 아직 없어요. 대신 다른 운동을 보여 드려요.</p>
        )}
        {!sites.length && (
          <p data-testid="catalog-empty" className="py-8 text-center text-muted-fg">
            {typed ? (other ? '교실 놀이에는 없어요. 아래에서 찾았어요.' : '찾는 놀이가 없어요.') : '아직 없어요.'}{' '}
            <button type="button" onClick={() => { swap(); setHomeQuery(''); setChip('all'); setLow(false) }} className="min-h-11 px-2 font-bold text-primary-700 dark:text-primary-300 hover:underline">모두 보기</button>
          </p>
        )}
        <GameGrid sites={sites} rankOf={(s) => (ranked ? rankMark(s as never) : null)} freshOf={(s) => hot.now > 0 && (freshKind(s, hot.now) === 'new' || (ranked && !!(s as { promoted?: boolean }).promoted))}
          views={views} step={step} all={typed} ready={hot.now > 0} onMore={() => setStep(step + 1)} />
        {typed && <Elsewhere other={found} views={views} />}
      </section>
    </div>
  )
}

/** 오늘의 한 판 — 날마다 한 곳(지금 1위와는 다른 놀이). 폰은 온라인 방과 나란한 작은 칸 */
function TodayPan({ site }: { site: LearningSite | null }) {
  const live = useLiveCounts()
  return (
    <section aria-labelledby="today-title" data-testid="today-pan" className="xl:flex-1 min-w-0 rounded-2xl border border-line bg-card p-2 xl:p-2.5 2xl:p-3 shadow-sm">
      <a
        href={site?.url}
        data-slug={site?.slug}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!site}
        onClick={site ? () => recordClick(site.slug, site.name) : undefined}
        className="group grid grid-cols-[44px_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)] gap-x-2 xl:gap-x-4 xl:items-center"
      >
        <span id="today-title" className="max-xl:col-span-2 max-xl:mb-1 xl:col-start-2 xl:self-end block text-xs leading-4 xl:text-sm font-bold text-primary-700 dark:text-primary-300">오늘의 한 판</span>
        <span className="relative block w-11 h-11 xl:row-span-3 xl:row-start-1 xl:w-[136px] xl:h-auto xl:aspect-[16/10] 2xl:w-[200px] overflow-hidden rounded-lg xl:rounded-xl bg-muted">
          {site && <Image src={site.thumb ?? site.image} alt="" fill sizes="200px" className="object-cover object-top" />}
          {site && <LiveBadge small n={live(site.slug)} />}
        </span>
        <span data-pan-name className="self-center h-11 xl:h-auto flex items-center break-keep text-[13px] max-[359px]:text-[11.5px] leading-[1.2] xl:text-lg 2xl:text-xl font-extrabold text-fg xl:min-h-[1.4em]">{site && koName(site.name)}</span>
        <span className={`max-xl:hidden self-start justify-self-start inline-flex items-center gap-1 min-h-11 px-4 rounded-full bg-amber-300 text-[15px] font-extrabold text-amber-950 group-hover:bg-amber-400 ${site ? '' : 'opacity-0'}`}>
          <Play className="w-4 h-4 fill-current" aria-hidden /> 바로 하기
        </span>
      </a>
    </section>
  )
}
