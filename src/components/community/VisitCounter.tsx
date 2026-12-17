'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { fetchTodayClicks, fetchVisitCounts, recordVisit, type VisitCounts } from '@/lib/community'
import { sumGameClicks } from '@/lib/click-writes'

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
 * 방문자·게임 클릭 카운터. 마운트되면 새로 들어온 방문일 때만(새로고침·페이지 이동 제외) 1을 올리고 현재 수치를 읽는다.
 * 들어올 때 한 번만 읽는다 — 자동 갱신은 사람이 늘면 서버비가 같이 늘어 뺐다(2026-12-17 사용자 «비용이 드는거면 실시간은 빼자»).
 * 집계가 실패하면 아무것도 그리지 않는다 — 통계는 사이트의 본체가 아니다.
 */
export function VisitCounter({ compact = false }: { compact?: boolean }) {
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
          오늘 방문 <b className="text-fg tabular-nums">{counts.today.toLocaleString()}</b>
          <span aria-hidden className="opacity-40 mx-1 sm:mx-1.5">·</span>
          전체 <b className="text-fg tabular-nums">{counts.total.toLocaleString()}</b>
        </span>
        {clicks !== null && (
          <span title="오늘 게임을 누른 횟수">
            <span aria-hidden className="opacity-40 mr-1.5 hidden min-[1400px]:inline">·</span>
            오늘 게임 <b className="text-fg tabular-nums">{clicks.toLocaleString()}</b>
          </span>
        )}
      </span>
    </div>
  )
}
