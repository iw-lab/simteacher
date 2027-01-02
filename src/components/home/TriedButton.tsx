'use client'

import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { fetchTriedOnce, markTried, triedToday, TRIED_MIN } from '@/lib/tried'
import { PREVIEW_NOTE } from '@/lib/preview-mode'

const EVENT = 'ssam:tried'

/** 카드의 작은 «+ 해 봤어요» — 카드(놀이로 가는 링크)와 따로 눌린다. 한 기기 한 놀이 하루 한 번, 숫자는 5부터 보인다 */
export function TriedButton({ slug, name }: { slug: string; name: string }) {
  const [n, setN] = useState(0)
  const [done, setDone] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    let alive = true
    const sync = () => setDone(triedToday().includes(slug))
    // 같은 놀이 카드가 위아래 두 곳에 있으면 같이 바뀐다
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail === slug) { setDone(true); setN((x) => x + 1) } }
    sync()
    void fetchTriedOnce().then((t) => alive && setN((x) => x + (t[slug] ?? 0)))
    window.addEventListener(EVENT, on)
    return () => { alive = false; window.removeEventListener(EVENT, on) }
  }, [slug])
  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(''), 2600)
    return () => window.clearTimeout(t)
  }, [note])

  const busy = useRef(false)   // 답이 오기 전에 연달아 눌러도 한 번만 보낸다
  const press = async () => {
    if (busy.current || triedToday().includes(slug)) return   // 어제 눌러 둔 채 켜 둔 탭이면 오늘 다시 센다
    busy.current = true
    const r = await markTried(slug)
    busy.current = false
    if (r === 'ok') window.dispatchEvent(new CustomEvent(EVENT, { detail: slug }))
    else if (r === 'already') setDone(true)
    else setNote(r === 'off' ? PREVIEW_NOTE : '지금은 안 눌려요. 조금 뒤에 다시 해요.')
  }
  return (
    <span className="relative inline-flex shrink-0">
      <button
        type="button"
        data-tried={slug}
        aria-pressed={done}
        aria-label={`${name} 해 봤어요${n >= TRIED_MIN ? ` ${n}번` : ''}`}
        onClick={() => void press()}
        className="group/tried inline-flex items-center min-h-11 min-w-11"
      >
        <span className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${done ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200' : 'bg-primary-50 text-primary-700 group-hover/tried:bg-primary-100 dark:bg-primary-500/15 dark:text-primary-200'}`}>
          {done ? <Check className="w-3 h-3" strokeWidth={3} aria-hidden /> : '+ '}해 봤어요
          {n >= TRIED_MIN && <b className="ml-1 tabular-nums">{n.toLocaleString()}</b>}
        </span>
      </button>
      {note && <span role="status" className="absolute right-0 bottom-full z-20 w-max max-w-[220px] rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs font-bold text-white shadow-lg">{note}</span>}
    </span>
  )
}
