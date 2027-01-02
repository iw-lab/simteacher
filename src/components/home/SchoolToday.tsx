'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, ChevronDown, Search, UtensilsCrossed } from 'lucide-react'
import { MY_SCHOOL_KEY, medalRank, readMySchool, type MySchool } from '@/lib/school-league'
import { learningSites } from '@/data/projects'
import { recordClick } from '@/lib/community'
import { MealVote } from '@/components/home/MealVote'
import { fetchVotes, voteOpen, votedToday, type Count } from '@/lib/meal-vote'
import { AIR_DOT, SkyIcon, useLocal } from '@/components/home/Weather'
import { AllergyPicker, Dishes, usePicks } from '@/components/home/Allergy'
import { AIR_NAME, outdoor, SKY_NAME } from '@/lib/school-weather'
import { useBoard } from '@/components/home/SchoolLeague'
import { dateLabel, daysBetween, fetchEvents, fetchMeals, lookupSchool, pickMeal, schoolFromHash, upcoming, vacation, ymd, type Event, type Meal } from '@/lib/school-today'

/** 급식표로 그 음식을 직접 만들어 보는 놀이 */
const LUNCH = learningSites.find((s) => s.slug === 'school-lunch-maker')

type Hit = { code: string; name: string; sido: string; region: string }

/** «우리 학교» — 급식 · 방학까지 며칠 · 종합 순위(2026-12-17). 머리글 바로 아래 한 줄(2027-01-02). 누르면 다음 급식 5번과 다가오는 행사가 펼쳐진다.
 *  학교는 여기서 한 번 고르거나, 놀이에서 «선행쌤 가 보기»로 오면 따라온다(#sch=코드). 이 기기에만 저장한다. */
export function SchoolToday({ className = '' }: { className?: string }) {
  const [ready, setReady] = useState(false)
  const [school, setSchool] = useState<MySchool | null>(null)
  const [meals, setMeals] = useState<Meal[] | null | undefined>(undefined)
  const [events, setEvents] = useState<Event[]>([])
  const [now, setNow] = useState(0)
  const [open, setOpen] = useState(false)
  const [finding, setFinding] = useState(false)
  const board = useBoard()
  const allergy = usePicks()
  const [picking, setPicking] = useState(false)

  const choose = (s: MySchool) => {
    try { localStorage.setItem(MY_SCHOOL_KEY, JSON.stringify(s)) } catch { /* 저장 막힘 — 이번만 보인다 */ }
    setSchool(s); setFinding(false)
  }

  useEffect(() => {
    let dead = false
    const saved = (() => { try { return readMySchool(localStorage.getItem(MY_SCHOOL_KEY)) } catch { return null } })()
    const init = () => { setNow(Date.now()); setSchool(saved); setReady(true) }
    init()
    const { code, rest } = schoolFromHash(location.hash)
    if (rest !== location.hash) history.replaceState(history.state, '', location.pathname + location.search + rest)
    // 놀이에서 온 학교 · 시군구를 모르던 때 고른 학교(날씨용으로 한 번만 채운다)
    const ask = code && code !== saved?.c ? code : saved && saved.g === undefined ? saved.c : ''
    if (ask) void lookupSchool(ask).then((s) => { if (s && !dead) choose(s) })
    // 켜 둔 채로 점심·자정을 넘겨도 맞게 — 다시 볼 때와 5분마다
    const tick = () => { if (!document.hidden) setNow(Date.now()) }
    const id = window.setInterval(tick, 300e3)
    document.addEventListener('visibilitychange', tick)
    return () => { dead = true; window.clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const day = now ? ymd(now) : ''
  useEffect(() => {
    if (!school || !day) return
    let dead = false
    const reset = () => { setMeals(undefined); setEvents([]) }
    reset()
    void fetchMeals(school).then((m) => { if (!dead) setMeals(m) })
    void fetchEvents(school).then((e) => { if (!dead) setEvents(e ?? []) })
    return () => { dead = true }
  }, [school, day])

  const pick = meals ? pickMeal(meals, now) : null
  const vac = vacation(events, now)
  const rank = board && school ? medalRank(board, school.c) : null
  const next = upcoming(events, now)
  const local = useLocal(school, now)
  const out = local && outdoor(local, now)
  // 급식 한 표 — 오늘 급식이 있고 11:30 이 지났을 때(서버도 같은 시각부터 받는다)
  const [voted, setVoted] = useState(0)
  const lunch = voteOpen(now) ? meals?.find((m) => m.d === day) : undefined
  const ask = !!lunch && !votedToday(now)
  const searching = ready && (!school || finding)
  // 이번 주 전국 인기 메뉴(급식 한 표 합계) — 넓은 화면 줄 오른쪽 끝에 작게(2026-12-18 «1~3위, 길면 1등만»). 표를 던지면 다시 받는다
  const [top, setTop] = useState<Count[]>([])
  useEffect(() => {
    if (!school || !day) return
    let dead = false
    void fetchVotes(school.c).then((b) => { if (!dead && b) setTop(b.top) })
    return () => { dead = true }
  }, [school, day, voted])

  return (
    <section data-testid="school-today" aria-label="우리 학교" className={`rounded-2xl border border-line bg-card ${className}`}>
      <div className="flex items-center gap-2 min-h-11 px-3">
        <UtensilsCrossed className="w-4 h-4 shrink-0 text-orange-500" aria-hidden />
        {searching ? (
          <Finder onPick={choose} onCancel={school ? () => setFinding(false) : undefined} />
        ) : !school ? (
          <span className="text-sm font-bold text-fg">우리 학교</span>
        ) : (
          <button type="button" data-testid="school-today-open" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex-1 min-w-0 min-h-11 flex items-center gap-2 text-left text-sm">
            <b className="shrink-0 text-fg">{school.n}</b>
            <span data-testid="school-meal" className={`flex-1 min-w-0 truncate text-fg ${meals && !pick && vac ? 'pupil:max-sm:invisible' : ''}`}>
              {pick ? <><b className="text-orange-600 dark:text-orange-400">{pick.label} 급식</b> {pick.meal.dishes.join(' · ')}</>
                : <span className="text-muted-fg">{meals === undefined ? '급식을 불러오는 중…' : meals === null ? '지금은 급식을 못 불러왔어요' : '올라온 급식이 없어요'}</span>}
            </span>
            {local?.temp != null && <span data-testid="school-weather" title={SKY_NAME[local.sky]} className="hidden sm:inline-flex shrink-0 items-center gap-1 font-bold text-fg tabular-nums"><SkyIcon sky={local.sky} className="w-4 h-4 text-sky-500" />{local.temp}°{local.air && <><span className={`ml-1 w-2 h-2 rounded-full ${AIR_DOT[local.air.level]}`} aria-hidden /><span className="hidden lg:inline font-medium">미세먼지 {AIR_NAME[local.air.level]}</span></>}</span>}
            {ask && <span data-testid="meal-ask" className="shrink-0 rounded-full bg-orange-500 px-2.5 py-0.5 font-bold text-white dark:bg-orange-400 dark:text-orange-950">한 표</span>}
            {vac && <span data-testid="school-vacation" className={`shrink-0 ${pick ? 'pupil:max-sm:hidden' : ''} rounded-full bg-sky-500/15 px-2.5 py-0.5 font-bold text-sky-700 dark:text-sky-300 tabular-nums`}>{vac}</span>}
            {rank && <span data-testid="school-rank" className="max-md:hidden shrink-0 font-bold text-amber-700 dark:text-amber-400 tabular-nums">종합 {rank}위</span>}
            <ChevronDown className={`w-4 h-4 shrink-0 text-muted-fg transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
        )}
        {LUNCH?.url && (
          <a href={LUNCH.url} data-testid="lunch-make" target="_blank" rel="noopener noreferrer" aria-label={`${LUNCH.name} 놀이 열기`} onClick={() => recordClick(LUNCH.slug, LUNCH.name)}
            className="teacher:hidden shrink-0 -mr-1 inline-flex items-center min-h-11 px-1.5 text-[13px] sm:text-sm font-bold text-orange-700 dark:text-orange-300 hover:underline">만들어 보기</a>
        )}
      </div>
      {open && school && !searching && (
        <div data-testid="school-today-panel" className="border-t border-line px-3 py-3 grid gap-3">
          {local && (
            <p data-testid="school-weather-line" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-bold"><SkyIcon sky={local.sky} className="w-5 h-5 text-sky-500" />{school.g || school.r} {SKY_NAME[local.sky]}{local.temp != null && ` ${local.temp}°`}</span>
              {local.min != null && local.max != null && <span>최저 {local.min}° · 최고 {local.max}°</span>}
              {local.rain && <span className="font-bold text-sky-700 dark:text-sky-300">{local.rain.hour}시쯤 {local.rain.snow ? '눈' : '비'} {local.rain.pop}%{local.rain.snow ? '' : ' — 우산 챙겨요'}</span>}
              {local.air && <span className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${AIR_DOT[local.air.level]}`} aria-hidden />미세먼지 <b>{AIR_NAME[local.air.level]}</b></span>}
              {out && (out.ok ? <b data-testid="outdoor" className="text-emerald-700 dark:text-emerald-400">{out.text}</b>
                : <a data-testid="outdoor" href="#learning-sites" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center font-bold text-amber-700 underline dark:text-amber-400">{out.text}</a>)}
              <span className="text-xs text-muted-fg">기상청 · 에어코리아{local.air?.station && ` ${local.air.station}`}</span>
            </p>
          )}
          {lunch && <MealVote school={school} meal={lunch} now={now} onVoted={() => setVoted(voted + 1)} />}
          {!!meals?.length && (
            <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {meals.map((m) => (
                <li key={m.d} className={`rounded-lg border p-2.5 text-sm ${m === pick?.meal ? 'border-orange-400/70 bg-orange-500/10' : 'border-line'}`}>
                  <b className="text-fg">{dateLabel(m.d)}</b>
                  <Dishes meal={m} picks={allergy.picks} />
                </li>
              ))}
            </ol>
          )}
          <NationalTop top={top} />
          {picking && <AllergyPicker {...allergy} />}
          {allergy.picks.length > 0 && <p data-testid="allergy-note" className="text-xs text-muted-fg">학교가 나이스에 올린 번호로만 표시해요. 표시가 없어도 꼭 학교 급식표로 확인해요.</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            {next.length > 0 && <CalendarDays className="w-4 h-4 text-sky-500" aria-hidden />}
            {next.map((e) => { const g = daysBetween(day, e.d); return (
              <span key={e.n} className="text-fg tabular-nums">{e.n} <span className="text-muted-fg">{dateLabel(e.d)} · {g ? `D-${g}` : '오늘'}</span></span>
            ) })}
            <span className="ml-auto flex flex-wrap items-center gap-x-3">
              <button type="button" data-testid="allergy-open" aria-expanded={picking} onClick={() => setPicking((v) => !v)} className="min-h-11 font-bold text-red-700 dark:text-red-400 hover:underline">알레르기 표시</button>
              <Link href="/morning/" data-testid="morning-link" className="min-h-11 inline-flex items-center font-bold text-emerald-700 dark:text-emerald-400 hover:underline">아침 칠판</Link>
              <Link href="/ranks/" className="min-h-11 inline-flex items-center font-bold text-amber-600 dark:text-amber-400 hover:underline">학교 순위</Link>
              <button type="button" data-testid="school-change" onClick={() => setFinding(true)} className="min-h-11 text-muted-fg underline hover:text-fg">학교 바꾸기</button>
            </span>
          </div>
        </div>
      )}
    </section>
  )
}

/** 전국 친구들이 고른 메뉴(서버가 학교 3곳 넘게 고른 것만 준다 · 2026-12-18 «더 안전하게») — 펼쳤을 때만 나온다(2027-01-02) */
function NationalTop({ top }: { top: Count[] }) {
  if (!top.length) return null
  const three = top.slice(0, 3)
  return (
    <span data-testid="meal-national" title={`이번 주 전국 친구들이 «급식 한 표»로 고른 메뉴(학교 3곳 넘게 고른 것만 · 학교 이름은 안 나와요) — ${top.map((x, i) => `${i + 1}위 ${x.d} ${x.n}표`).join(' · ')}`}
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-fg">
      <span className="shrink-0">전국 친구들 투표</span>
      {three.map((x, i) => (
        <span key={x.d} className="inline-flex items-center gap-0.5 min-w-0">
          <b className="text-orange-600 dark:text-orange-400 tabular-nums">{i + 1}</b>
          <span className="text-fg">{x.d}</span>
        </span>
      ))}
    </span>
  )
}

/** 학교 찾기 — 전국 초등 목록(키트 사본)은 칸을 누를 때만 받는다 */
export function Finder({ onPick, onCancel }: { onPick: (s: MySchool) => void; onCancel?: () => void }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const load = useRef<Promise<typeof import('@/lib/gb-school-search.js')> | null>(null)
  const list = () => (load.current ??= import('@/lib/gb-school-search.js'))
  useEffect(() => {
    if (!q.trim()) { setHits(null); return }
    let dead = false
    list().then((m) => { if (!dead) setHits(m.searchSchools(q, '', 12) as Hit[]) }).catch(() => { load.current = null })
    return () => { dead = true }
  }, [q])
  return (
    <div className="flex-1 min-w-0">
      <label className="flex items-center gap-2 min-h-11">
        <b className="shrink-0 text-sm text-fg">우리 학교</b>
        <Search className="w-4 h-4 shrink-0 text-muted-fg" aria-hidden />
        <input data-testid="school-find" value={q} onFocus={() => void list().catch(() => { load.current = null })} onChange={(e) => setQ(e.target.value)}
          placeholder="학교 이름 찾기" autoComplete="off" spellCheck={false} aria-label="학교 이름으로 찾기"
          className="flex-1 min-w-0 min-h-11 bg-transparent text-base text-fg outline-none placeholder:text-muted-fg" />
        {onCancel && <button type="button" onClick={onCancel} className="shrink-0 min-h-11 px-2 text-sm text-muted-fg hover:text-fg">취소</button>}
      </label>
      {hits && (hits.length ? (
        <ul className="flex flex-wrap gap-2 pb-3">
          {hits.map((h) => (
            <li key={h.code}>
              <button type="button" data-testid="school-hit" onClick={() => onPick({ c: h.code, n: h.name.replace(/초등학교$/, '초'), r: h.region.split(' ')[0], g: h.region.split(' ').slice(1).join(' ') })}
                className="min-h-11 rounded-full border border-line bg-card px-3 text-sm hover:border-orange-400/70">
                <b className="text-fg">{h.name.replace(/초등학교$/, '초')}</b> <span className="text-muted-fg">{h.region}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="pb-3 text-sm text-muted-fg">그런 초등학교를 못 찾았어요. 지역을 같이 써 보세요.</p>)}
    </div>
  )
}
