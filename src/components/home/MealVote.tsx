'use client'

import { useEffect, useState } from 'react'
import type { MySchool } from '@/lib/school-league'
import type { Meal } from '@/lib/school-today'
import { castVote, fetchVotes, votedToday, type VoteBoard } from '@/lib/meal-vote'

/** 오늘 급식에서 제일 맛있었던 것 하나 — 누르면 우리 학교 표와 이번 주 전국 인기 메뉴가 보인다. 서버를 못 읽으면 칸째 숨는다. */
export function MealVote({ school, meal, now, onVoted }: { school: MySchool; meal: Meal; now: number; onVoted: () => void }) {
  const [b, setB] = useState<VoteBoard | null>(null)
  const [picked, setPicked] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let dead = false
    const init = () => setPicked(votedToday(Date.now()))
    init()
    void fetchVotes(school.c).then((x) => { if (!dead) setB(x) })
    return () => { dead = true }
  }, [school.c])
  if (!b) return null
  const vote = async (dish: string) => {
    if (busy || picked) return
    setBusy(true); setMsg('')
    const r = await castVote(school, dish, now)
    setBusy(false)
    if (r) { setB(r); setPicked(votedToday(now) || dish); onVoted() } else setMsg('지금은 표를 못 받았어요. 조금 뒤에 다시 눌러 주세요.')
  }
  const of = (d: string) => b.mine.find((x) => x.d === d)?.n ?? 0
  return (
    <div data-testid="meal-vote" className="rounded-lg border border-orange-400/50 p-3 text-sm">
      <b className="text-base text-fg">{picked ? '오늘 우리 학교에서 맛있었던 급식' : '오늘 급식에서 뭐가 제일 맛있었나요?'}</b>
      {picked ? (
        <ul data-testid="meal-result" className="mt-2 grid gap-1">
          {meal.dishes.map((d) => ({ d, n: of(d) })).sort((x, y) => y.n - x.n).filter((x) => x.n > 0).map((x) => (
            <li key={x.d} className="relative overflow-hidden rounded-md px-2 py-1 text-fg">
              <span className="absolute inset-y-0 left-0 bg-orange-500/20" style={{ width: `${(x.n / Math.max(1, b.total)) * 100}%` }} aria-hidden />
              <span className="relative flex justify-between gap-2"><span>{x.d}{x.d === picked && <b className="ml-1.5 text-orange-600 dark:text-orange-400">내가 고름</b>}</span><b className="tabular-nums">{x.n}표</b></span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {meal.dishes.map((d) => (
            <button key={d} type="button" data-testid="meal-pick" disabled={busy} onClick={() => void vote(d)} className="min-h-11 rounded-full border border-line bg-card px-4 font-bold text-fg hover:border-orange-400 hover:bg-orange-500/10 disabled:opacity-50">{d}</button>
          ))}
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-red-600 dark:text-red-400">{msg}</p>}
      {b.top.length > 0 && (
        <p data-testid="meal-top" className="mt-2 text-fg"><span className="text-muted-fg">이번 주 전국 인기 메뉴</span> {b.top.map((x, i) => <span key={x.d} className="ml-2 whitespace-nowrap"><b className="text-orange-600 dark:text-orange-400">{i + 1}</b> {x.d} <span className="text-muted-fg tabular-nums">{x.n}표</span></span>)}</p>
      )}
    </div>
  )
}
