'use client'

import { useState } from 'react'
import { X } from 'lucide-react'

/** 시험 주소에만 뜨는 알림(NEXT_PUBLIC_PREVIEW=1) — 누른 수와 글이 저장되지 않는다고 솔직하게 말한다 */
export function PreviewNote() {
  const [on, setOn] = useState(true)
  if (!on) return null
  // 글 부분은 눌림이 그대로 지나간다 — 폰에서 밑에 깔린 단추(급식 펼치기)를 가로챘다
  return (
    <div data-testid="preview-note" className="pointer-events-none fixed bottom-2 left-2 z-40 inline-flex min-h-11 items-center rounded-xl bg-neutral-900 pl-3 text-xs font-bold text-white">
      시험 주소예요 · 누른 수와 글은 저장되지 않아요
      <button type="button" onClick={() => setOn(false)} aria-label="닫기" className="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center"><X className="w-4 h-4" aria-hidden /></button>
    </div>
  )
}
