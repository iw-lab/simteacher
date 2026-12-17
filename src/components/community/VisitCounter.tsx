'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { fetchTodayClicks, fetchTodayVisits, fetchVisitCounts, recordVisit, todayKey, type VisitCounts } from '@/lib/community'
import { COUNTER_POLL_MS, liveTotal, shouldPoll, sumGameClicks } from '@/lib/live-counter'

/** 게임이 아닌 곳(수업 도구·선생님 도구)의 slug — 목록이 커서 머리글에 싣지 않고 그때 불러온다 */
let notGamesOnce: Promise<Set<string>> | null = null
const notGames = () =>
  (notGamesOnce ??= Promise.all([import('@/data/projects'), import('@/lib/catalog')])
    .then(([p, c]) => new Set([...p.learningSites.filter((s) => c.isToolOnly(s)), ...p.teacherTools].map((s) => s.slug)))
    .catch((e) => {
      notGamesOnce = null
      throw e
    }))
const loadClicks = async () => {
  const [c, skip] = await Promise.all([fetchTodayClicks(), notGames()])
  return sumGameClicks(c, skip)
}

/**
 * 방문자·게임 클릭 카운터. 마운트되면 "오늘 이 브라우저의 첫 방문"일 때만 1을 올리고 현재 수치를 읽는다.
 * 그 뒤로는 보고 있는 동안만 스스로 갱신한다(규칙·서버비 = lib/live-counter.ts).
 * 집계가 실패하면 아무것도 그리지 않는다 — 통계는 사이트의 본체가 아니다.
 */
export function VisitCounter({ compact = false }: { compact?: boolean }) {
  const [counts, setCounts] = useState<VisitCounts | null>(null)
  const [clicks, setClicks] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    let base: VisitCounts | null = null
    let day = todayKey()
    let lastInput = Date.now()
    let lastLoad = Date.now()

    const loadAll = async () => {
      day = todayKey()
      const [c, k] = await Promise.allSettled([fetchVisitCounts(), loadClicks()])
      if (!alive) return
      if (c.status === 'fulfilled') {
        base = c.value
        setCounts(c.value)
      }
      if (k.status === 'fulfilled') setClicks(k.value)
    }
    const tick = async () => {
      if (!shouldPoll({ now: Date.now(), hidden: document.hidden, lastInput, lastLoad })) return
      lastLoad = Date.now()
      // 자정을 넘겼거나 처음에 못 읽었으면 처음부터
      if (!base || day !== todayKey()) return loadAll()
      const b = base
      const [t, k] = await Promise.allSettled([fetchTodayVisits(day), loadClicks()])
      if (!alive) return
      if (t.status === 'fulfilled') setCounts({ today: t.value, total: liveTotal(b, t.value) })
      if (k.status === 'fulfilled') setClicks(k.value)
    }
    const onInput = () => {
      const now = Date.now()
      const rested = now - lastLoad >= COUNTER_POLL_MS
      lastInput = now
      if (rested) void tick() // 쉬던 화면을 다시 만지면 바로 최신으로
    }
    const onShow = () => {
      if (document.hidden) return
      lastInput = Date.now()
      void tick() // 게임을 하고 돌아오면 바로 최신으로
    }

    void (async () => {
      try {
        await recordVisit()
      } catch {
        /* 기록 실패해도 조회는 해 본다 */
      }
      await loadAll()
    })()
    const id = window.setInterval(tick, COUNTER_POLL_MS)
    const inputs = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const
    inputs.forEach((e) => window.addEventListener(e, onInput, { passive: true }))
    document.addEventListener('visibilitychange', onShow)
    return () => {
      alive = false
      window.clearInterval(id)
      inputs.forEach((e) => window.removeEventListener(e, onInput))
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [])

  if (!counts) return null

  return (
    <div
      data-visit-counter
      className={`inline-flex items-center whitespace-nowrap text-muted-fg ${
        compact ? 'gap-1.5 text-[11px] min-[360px]:text-xs xl:text-sm' : 'gap-2 text-sm'
      }`}
    >
      <Users className={`${compact ? 'hidden sm:block' : ''} w-4 h-4 text-primary-500 dark:text-primary-300`} />
      {/* 좁은 화면은 두 줄, 넓은 화면은 한 줄 */}
      <span className="flex flex-col items-end leading-tight min-[1400px]:flex-row min-[1400px]:items-center min-[1400px]:gap-1.5">
        <span>
          오늘 <b className="text-fg tabular-nums">{counts.today.toLocaleString()}</b>명
          <span aria-hidden className="opacity-40 mx-1 sm:mx-1.5">·</span>
          전체 <b className="text-fg tabular-nums">{counts.total.toLocaleString()}</b>명
        </span>
        {clicks !== null && (
          <span title="오늘 게임을 누른 횟수">
            <span aria-hidden className="opacity-40 mr-1.5 hidden min-[1400px]:inline">·</span>
            오늘 게임 <b className="text-fg tabular-nums">{clicks.toLocaleString()}</b>번
          </span>
        )}
      </span>
    </div>
  )
}
