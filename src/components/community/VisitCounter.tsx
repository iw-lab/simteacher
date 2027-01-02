'use client'

import { useEffect, useState } from 'react'
import { fetchTodayClicks, fetchVisitCounts, recordVisit, type VisitCounts } from '@/lib/community'
import { sumClicks } from '@/lib/click-writes'

const loadClicks = async () => sumClicks(await fetchTodayClicks())

/**
 * 방문·이용(게임+도구 클릭) 카운터. 마운트되면 새로 들어온 방문일 때만(새로고침·페이지 이동 제외) 1을 올리고 현재 수치를 읽는다.
 * 들어올 때 한 번만 읽는다 — 자동 갱신은 사람이 늘면 서버비가 같이 늘어 뺐다(2026-12-17 사용자 «비용이 드는거면 실시간은 빼자»).
 * 줄은 처음부터 그려 자리를 잡아 둔다 — 숫자가 늦게 와도 아래가 안 밀린다. 못 읽은 숫자는 «–»(0이나 지어낸 수를 적지 않는다).
 */
export function VisitCounter({ className = '' }: { className?: string }) {
  const [counts, setCounts] = useState<VisitCounts | null>(null)
  const [clicks, setClicks] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        await recordVisit()
      } catch {
        /* 기록 실패해도 조회는 해 본다 */
      }
      const [c, k] = await Promise.allSettled([fetchVisitCounts(), loadClicks()])
      if (!alive) return
      if (c.status === 'fulfilled') setCounts(c.value)
      if (k.status === 'fulfilled') setClicks(k.value)
    })()
    return () => {
      alive = false
    }
  }, [])

  const num = (v: number | undefined, w: string) => <b className={`inline-block text-fg tabular-nums ${w}`}>{v === undefined ? '–' : v.toLocaleString()}</b>
  const dot = <span aria-hidden className="opacity-40">·</span>
  return (
    <p data-visit-counter className={`flex items-center gap-1.5 whitespace-nowrap text-xs xl:text-[13px] leading-4 text-muted-fg ${className}`}>
      <span>오늘 방문 {num(counts?.today, 'min-w-[2.6em]')}</span>
      {dot}
      <span>누적 {num(counts?.total, 'min-w-[4em]')}</span>
      {dot}
      <span title="오늘 놀이·도구를 누른 횟수">오늘 이용 {num(clicks ?? undefined, 'min-w-[3.2em]')}</span>
    </p>
  )
}
