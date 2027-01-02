'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Maximize } from 'lucide-react'
import { Finder } from '@/components/home/SchoolToday'
import { MY_SCHOOL_KEY, readMySchool, type MySchool } from '@/lib/school-league'
import { fetchEvents, fetchMeals, lookupSchool, pickMeal, upcoming, vacation, weekday, ymd, dateLabel, daysBetween, type Event, type Meal } from '@/lib/school-today'
import { AIR_DOT, SkyIcon, useLocal } from '@/components/home/Weather'
import { AIR_NAME, outdoor, SKY_NAME } from '@/lib/school-weather'
import { proverbOf, specialDay } from '@/lib/morning'

const NOTE_KEY = 'ssam.morning.note'
const CHALK = 'text-[#f4f1e6]', YELLOW = 'text-[#ffe08a]'

/** 아침 칠판 — 교실 뒷자리에서도 읽히는 큰 글씨 한 장. 밝은 테마·어두운 테마와 상관없이 늘 칠판색. */
export function MorningBoard() {
  const [now, setNow] = useState(0)
  const [school, setSchool] = useState<MySchool | null>(null)
  const [finding, setFinding] = useState(false)
  const [meals, setMeals] = useState<Meal[] | null | undefined>(undefined)
  const [events, setEvents] = useState<Event[]>([])
  const [step, setStep] = useState(0)
  const [shown, setShown] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    const init = () => {
      setNow(Date.now())
      try { setSchool(readMySchool(localStorage.getItem(MY_SCHOOL_KEY))); setNote(localStorage.getItem(NOTE_KEY) ?? '') } catch { /* 저장 막힘 */ }
    }
    init()
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    document.body.style.overflow = 'hidden'
    return () => { window.clearInterval(id); document.body.style.overflow = '' }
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

  const choose = (s: MySchool) => { try { localStorage.setItem(MY_SCHOOL_KEY, JSON.stringify(s)) } catch { /* 저장 막힘 */ } setSchool(s); setFinding(false) }
  useEffect(() => { if (school && school.g === undefined) void lookupSchool(school.c).then((s) => { if (s) choose(s) }) }, [school])
  const local = useLocal(school, now)
  const out = local && outdoor(local, now)
  const pick = meals ? pickMeal(meals, now) : null
  const vac = now ? vacation(events, now) : ''
  const next = now ? upcoming(events, now, 3) : []
  const sp = day ? specialDay(day) : null
  const pv = day ? proverbOf(day, step) : null
  const t = new Date(now + 9 * 3600e3)
  const box = 'min-w-0 rounded-2xl border-2 border-white/20 p-[clamp(14px,min(1.6vw,2.48vh),30px)]'
  const head = `text-[clamp(16px,min(1.5vw,2.33vh),28px)] font-bold ${YELLOW}`
  const btn = 'inline-flex items-center gap-2 min-h-11 rounded-xl border border-white/30 px-4 text-[clamp(15px,min(1.1vw,1.71vh),20px)] font-bold hover:bg-white/10'

  return (
    <main data-testid="morning" className={`fixed inset-0 z-[60] overflow-y-auto bg-[#1f3b30] ${CHALK}`}>
      <div className="min-h-full flex flex-col gap-[clamp(10px,min(1.2vw,1.86vh),22px)] p-[clamp(14px,min(2vw,3.1vh),40px)]">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h1 className="text-[clamp(30px,min(3.8vw,5.9vh),76px)] font-black leading-tight tabular-nums">{day ? `${+day.slice(4, 6)}월 ${+day.slice(6, 8)}일 ${weekday(day)}요일` : '아침 칠판'}</h1>
          {day && <span data-testid="morning-clock" className="text-[clamp(24px,min(3vw,4.6vh),58px)] font-bold tabular-nums opacity-90">{t.getUTCHours()}:{String(t.getUTCMinutes()).padStart(2, '0')}</span>}
          {local && (
            <span data-testid="morning-weather" className="flex flex-wrap items-center gap-x-5 text-[clamp(20px,min(2vw,3.1vh),38px)] font-bold tabular-nums">
              <span className="inline-flex items-center gap-2"><SkyIcon sky={local.sky} className={`w-[1.4em] h-[1.4em] ${YELLOW}`} />{local.temp != null ? `${local.temp}°` : SKY_NAME[local.sky]}{local.min != null && local.max != null && <span className="text-[0.7em] font-medium text-white/75">{local.min}° ~ {local.max}°</span>}</span>
              {local.rain && <span className={YELLOW}>{local.rain.hour}시쯤 {local.rain.snow ? '눈' : '비'} {local.rain.pop}%</span>}
              {out && <span data-testid="morning-outdoor" className="order-last text-[0.75em]">{out.ok ? '운동장 좋아요' : '실내 놀이 추천'}</span>}
              {local.air && <span className="inline-flex items-center gap-2"><span className={`w-[0.6em] h-[0.6em] rounded-full ${AIR_DOT[local.air.level]}`} aria-hidden />미세먼지 {AIR_NAME[local.air.level]}</span>}
            </span>
          )}
          <span className="ml-auto flex gap-2">
            <button type="button" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => {}) }} className={btn}><Maximize className="w-5 h-5" aria-hidden />전체 화면</button>
            <Link href="/?view=teacher" className={btn}><ArrowLeft className="w-5 h-5" aria-hidden />선행쌤</Link>
          </span>
        </header>

        <div className="flex-1 grid gap-[clamp(10px,min(1.2vw,1.86vh),22px)] lg:grid-cols-[1.25fr_1fr]">
          <section className={box} aria-label="급식">
            {day && (!school || finding) ? (
              // 찾기 칸은 사이트 색을 쓰므로 종이 한 장 위에 둔다
              <div className="rounded-xl bg-card px-4 py-1"><Finder onPick={choose} onCancel={school ? () => setFinding(false) : undefined} /></div>
            ) : (
              <>
                <h2 className={head}>{pick ? `${pick.label} 급식` : '급식'}{school && <button type="button" onClick={() => setFinding(true)} className="ml-3 min-h-11 text-[0.75em] font-medium text-white/70 underline">{school.n}</button>}</h2>
                {pick ? (
                  <ul data-testid="morning-meal" className="mt-1 grid sm:grid-cols-2 gap-x-6 text-[clamp(22px,min(2.7vw,4.19vh),52px)] font-bold leading-[1.35] break-keep">{pick.meal.dishes.map((d) => <li key={d}>{d}</li>)}</ul>
                ) : <p className="mt-2 text-[clamp(20px,min(2vw,3.1vh),36px)]">{meals === undefined ? '불러오는 중…' : meals === null ? '지금은 급식을 못 불러왔어요' : '올라온 급식이 없어요'}</p>}
              </>
            )}
          </section>

          <section className={box} aria-label="다가오는 날">
            {vac && <p data-testid="morning-vacation" className="text-[clamp(32px,min(4.4vw,6.82vh),84px)] font-black leading-tight tabular-nums">{vac}</p>}
            {sp && <p className="mt-1 text-[clamp(20px,min(2vw,3.1vh),38px)] font-bold break-keep"><span className={YELLOW}>{sp.gap === 0 ? '오늘은' : sp.gap === 1 ? '내일은' : `${sp.gap}일 뒤는`}</span> {sp.names.join(', ')}</p>}
            <ul className="mt-2 grid gap-1 text-[clamp(17px,min(1.6vw,2.48vh),30px)] tabular-nums">
              {next.map((e) => <li key={e.n}>{e.n} <span className="text-white/70">{dateLabel(e.d)}{daysBetween(day, e.d) ? ` · ${daysBetween(day, e.d)}일 남음` : ' · 오늘'}</span></li>)}
            </ul>
            {day && !vac && !sp && !next.length && <p className="text-[clamp(20px,min(2vw,3.1vh),36px)]">{school ? '다가오는 행사가 아직 안 올라왔어요' : '학교를 고르면 방학까지 남은 날이 나와요'}</p>}
          </section>

          <section className={`${box} lg:col-span-2`} aria-label="오늘의 속담">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className={head}>오늘의 속담 — 빈칸에 들어갈 말은?</h2>
              <span className="ml-auto flex gap-2">
                <button type="button" data-testid="morning-answer" onClick={() => setShown((v) => !v)} className={btn}>{shown ? '가리기' : '정답 보기'}</button>
                <button type="button" onClick={() => { setStep((v) => v + 1); setShown(false) }} className={btn}>다른 속담</button>
              </span>
            </div>
            {pv && (
              <p data-testid="morning-proverb" className="mt-2 text-[clamp(26px,min(3.4vw,5.27vh),64px)] font-black leading-snug break-keep">
                {pv.a}{' '}<span className={`inline-block min-w-[3.2em] text-center border-b-4 border-[#ffe08a] ${YELLOW}`}>{shown ? pv.x : '?'}</span>
                {/^(가|이|은|는|을|를|도|로|부터|까지|에|에서|이다|하다|라도|만|으로|이라|이요)( |$)/.test(pv.b) ? '' : ' '}{pv.b}
              </p>
            )}
            {pv && shown && <p className="mt-1 text-[clamp(18px,min(1.8vw,2.79vh),34px)] text-white/85 break-keep">{pv.m}</p>}
          </section>

          <section className={`${box} lg:col-span-2`} aria-label="선생님 한마디">
            <label className="block">
              <span className={head}>선생님 한마디</span>
              <textarea data-testid="morning-note" value={note} maxLength={200} rows={2} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem(NOTE_KEY, e.target.value) } catch { /* 저장 막힘 */ } }}
                placeholder="여기를 눌러 적어요 (예: 1교시 과학실 · 독서록 내기)" className="mt-1 block w-full resize-none bg-transparent text-[clamp(22px,min(2.4vw,3.72vh),46px)] font-bold leading-snug outline-none placeholder:text-white/60 placeholder:font-medium focus:bg-white/5 rounded-lg" />
            </label>
          </section>
        </div>
      </div>
    </main>
  )
}
