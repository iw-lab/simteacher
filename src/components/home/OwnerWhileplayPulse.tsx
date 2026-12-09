'use client'

/**
 * 와일플레이 운영 알림(2026-12-09 사용자 «다른 선생님이 바이브 코딩 쓰고 싶다 하면 선행쌤 사이트로 나에게 알려 줘»).
 * 주인(심쌤)으로 로그인한 화면에만 뜬다. 와일플레이가 내주는 것 = 숫자 셋(이름·제목 0).
 * 허용·거절·게임 내리기는 와일플레이 /ops(운영자 세션을 서버가 검사)에서 한다.
 */
import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'
import { WHILEPLAY_ORIGIN, OPS_URL, safePulse, type OpsPulse } from '@/lib/kid-games'
import { isOwnerSignedIn, onAuthChange } from '@/lib/firebase'

export function OwnerWhileplayPulse() {
  const [owner, setOwner] = useState(false)
  const [p, setP] = useState<OpsPulse | null>(null)
  useEffect(() => {
    const sync = () => setOwner(isOwnerSignedIn())
    const off = onAuthChange(sync)
    sync()
    return off
  }, [])
  useEffect(() => {
    if (!owner) { setP(null); return }
    let alive = true
    fetch(`${WHILEPLAY_ORIGIN}/api/ops/pulse`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (alive) setP(safePulse(j)) })
      .catch(() => {})
    return () => { alive = false }
  }, [owner])
  if (!owner || !p || p.asks + p.review + p.flagged === 0) return null
  const parts = [p.asks && `바이브 코딩 신청 ${p.asks}건`, p.review && `학생 게임 확인 기다림 ${p.review}개`, p.flagged && `신고 들어온 학생 게임 ${p.flagged}개`].filter(Boolean)
  return (
    <a href={OPS_URL} target="_blank" rel="noopener" role="status" data-testid="owner-whileplay-pulse"
      className="mb-3 flex items-center gap-1.5 rounded-2xl border border-amber-400/50 bg-amber-400/10 p-3 text-sm font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-400/20">
      <BellRing className="w-4 h-4" aria-hidden />
      관리자 알림 · 와일플레이 {parts.join(' · ')} — 운영 화면 열기 →
    </a>
  )
}
