'use client'

import { useEffect } from 'react'
import { countOnly } from '@/lib/community'

/** 인쇄한 한 장의 QR(?from=sheet)로 들어온 수만 센다 — clicks/sheet-<id>. 누가 왔는지는 남기지 않는다. 새로 고침에 두 번 세지 않게 표시는 바로 지운다. */
export function FromSheet({ id }: { id: string }) {
  useEffect(() => {
    const u = new URL(window.location.href)
    if (u.searchParams.get('from') !== 'sheet') return
    u.searchParams.delete('from')
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash)
    countOnly(`sheet-${id}`, '선생님용 한 장 QR')
  }, [id])
  return null
}
