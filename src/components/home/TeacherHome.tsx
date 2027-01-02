'use client'

import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { todayKey } from '@/lib/community'
import { newsFirst } from '@/lib/ranking'
import { GRADES, SHOW, SUBJECTS, WHENS, teacherPicks, teacherSites, type Pick3 } from '@/lib/home-picks'
import { useHomeView } from '@/lib/home-view'
import { learningSites } from '@/data/projects'
import { holdPicks, picksShown } from '@/lib/pick-hold'
import { ContinueTiles } from '@/components/home/RecentStrip'
import { PickGrid, chipClass } from '@/components/home/PickCard'
import { WishForm } from '@/components/wish/WishForm'

const SITES = newsFirst(teacherSites(learningSites))
const START: Pick3 = { when: ['board'], grade: '', subject: '' }

/** 선생님 화면 — «지금 교실은?»(겹쳐 고르기)과 «학년·과목». 날마다 다른 여덟 장(2027-01-02) */
export function TeacherHome() {
  const [p, setP] = useState<Pick3>(START)
  const [day, setDay] = useState('')
  const view = useHomeView()
  useLayoutEffect(() => holdPicks(), [])
  useEffect(() => {
    const first = () => { if (!picksShown()) setDay(todayKey()) }   // 이미 보여 준 뒤면 차례를 안 바꾼다
    first()
    const reset = () => setP(START)
    window.addEventListener('ssamzip:home-reset', reset)
    return () => window.removeEventListener('ssamzip:home-reset', reset)
  }, [])
  const { title, exact, fill, note } = useMemo(() => teacherPicks(SITES, p, day), [p, day])
  const row = 'flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5'
  const label = 'shrink-0 w-[84px] text-[15px] font-extrabold text-fg max-md:hidden'

  return (
    <div className="grid grid-cols-1 gap-3">
      <ContinueTiles />
      <div className="grid grid-cols-1 gap-2 md:rounded-2xl md:border md:border-line md:bg-card md:p-3">
        <div role="group" aria-label="지금 교실은?" data-testid="when-row">
          <p className="md:hidden mb-1 text-sm font-extrabold text-fg">지금 교실은?</p>
          <div className={row}>
            <span className={label} aria-hidden>지금 교실은?</span>
            {WHENS.map((w) => {
              const on = p.when.includes(w.key)
              return (
                <button key={w.key} type="button" data-when={w.key} aria-pressed={on} onClick={() => setP({ ...p, when: on ? p.when.filter((x) => x !== w.key) : [...p.when, w.key] })} className={chipClass(on)}>
                  {w.label}
                </button>
              )
            })}
          </div>
        </div>
        <div role="group" aria-label="학년·과목" data-testid="grade-row" className={row}>
          <span className={label} aria-hidden>학년·과목</span>
          {GRADES.map((g) => (
            <button key={g.key} type="button" data-grade={g.key} aria-pressed={p.grade === g.key} onClick={() => setP({ ...p, grade: p.grade === g.key ? '' : g.key })} className={chipClass(p.grade === g.key, 'green')}>
              {g.label}
            </button>
          ))}
          <span className="shrink-0 w-px h-6 bg-line" aria-hidden />
          {SUBJECTS.map((s) => (
            <button key={s} type="button" data-subject={s} aria-pressed={p.subject === s} onClick={() => setP({ ...p, subject: p.subject === s ? '' : s })} className={chipClass(p.subject === s, 'green')}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <section aria-labelledby="teacher-title">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
          <h2 id="teacher-title" data-testid="teacher-title" className="text-lg md:text-xl font-extrabold text-fg">{title}</h2>
          <span className="text-sm text-muted-fg">누르면 바로 열려요</span>
        </div>
        {note && (
          <p role="status" data-testid="teacher-note" className="mb-2 text-sm font-bold text-amber-800 dark:text-amber-300">
            {note}
          </p>
        )}
        <PickGrid testid="teacher-grid" sites={[...exact, ...fill].slice(0, SHOW)} ready={day !== ''} filledFrom={exact.length ? exact.length : undefined} />
      </section>
      <WishForm compact active={view === 'teacher'} />
    </div>
  )
}
