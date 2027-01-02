'use client'

import { useEffect, useState } from 'react'
import { Crown } from 'lucide-react'
import { fetchBoard, leader, type Board } from '@/lib/school-league'

/* 학교 대항전 — 2026-11-03 사용자 «학교 성적 너무 과해 · 1~5등 종합 순위로 간단하게 · 게임별 1등은 썸네일 아래 · 첫 화면에 콘텐츠가 가장 많이»
 *   홈엔 게임별 1위(카드 밑 CardLeader)만. 학교 종합 줄(SchoolTop5)은 2027-01-02 새 첫 화면에서 빠지고 «학교 순위»(/ranks/)에만 있다. */

/** 판 한 벌을 여러 칸이 같이 쓴다(요청은 한 번) — 못 읽으면 null 그대로(칸이 숨는다) */
export function useBoard(): Board | null {
  const [b, setB] = useState<Board | null>(null)
  useEffect(() => {
    let alive = true
    fetchBoard().then((x) => alive && setB(x))
    return () => {
      alive = false
    }
  }, [])
  return b
}

/** 게임 카드 한 줄 — 학교 순위가 있는 게임이면 이번 주 1위 학교(아직 없으면 «첫 1위 도전»). 학교 순위가 없는 게임은 아무것도 안 그린다.
 *  인기 순위 띠·최신순 목록 두 곳이 같이 쓴다(2026-11-03 «멀티 아니어도 학교 순위 있는 게임은 모두 표시») */
export function CardLeader({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const board = useBoard()
  const g = board?.games.find((x) => x.slug === slug)
  if (!g) return null
  const l = leader(g, 'week')
  return (
    <p data-card-leader className={`${compact ? 'mt-0.5' : 'mt-2'} flex items-center gap-1 text-xs min-w-0`}>
      <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden />
      {l ? (
        <>
          <span className="text-muted-fg shrink-0">{compact ? '주 1위' : '이번 주 1위'}</span>
          <b className="text-fg truncate">{l.top.n}</b>
        </>
      ) : (
        <span className="text-muted-fg truncate">{compact ? '1위 도전!' : '이번 주 1위 자리 비었어요 — 첫 1위 도전!'}</span>
      )}
    </p>
  )
}
