'use client'

import { useEffect } from 'react'
import { countOnly } from '@/lib/community'

/** 어디서 왔는지 주소에 적힌 것 → 수를 적는 칸 앞이름과 이름. sheet = 인쇄한 한 장의 QR · insta = 인스타그램 프로필 링크 */
const FROM: Record<string, string> = { sheet: '선생님용 한 장 QR', insta: '인스타그램 링크' }

/** ?from=sheet · ?from=insta 로 들어온 수만 센다 — clicks/sheet-<id> · clicks/insta-<id>. 누가 왔는지는 남기지 않는다. 새로 고침에 두 번 세지 않게 표시는 바로 지운다. */
export function FromSheet({ id }: { id: string }) {
  useEffect(() => {
    const u = new URL(window.location.href)
    const from = u.searchParams.get('from') ?? ''
    if (!(from in FROM)) return
    u.searchParams.delete('from')
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash)
    countOnly(`${from}-${id}`, FROM[from])
  }, [id])
  return null
}
