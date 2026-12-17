'use client'

import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { Meal } from '@/lib/school-today'
import { ALLERGENS, hasNumbers, hitsOf, readPicks, savePicks } from '@/lib/allergy'

/** 고른 알레르기(이 기기) — 펼친 칸이 열릴 때 처음 읽는다 */
export function usePicks() {
  const [picks, setPicks] = useState<number[]>(() => readPicks())
  const toggle = (n: number) => { const v = picks.includes(n) ? picks.filter((x) => x !== n) : [...picks, n].sort((a, b) => a - b); savePicks(v); setPicks(v) }
  return { picks, toggle }
}
export function AllergyPicker({ picks, toggle }: ReturnType<typeof usePicks>) {
  return (
    <div data-testid="allergy-picker" className="rounded-lg border border-line p-3 text-sm">
      <b className="text-fg">못 먹는 것을 고르면 급식에 표시돼요</b> <span className="text-muted-fg">이 기기에만 저장돼요</span>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ALLERGENS.map((t, i) => { const on = picks.includes(i + 1); return (
          <button key={t} type="button" aria-pressed={on} data-testid="allergy-pick" onClick={() => toggle(i + 1)} className={`min-h-11 rounded-full border px-3 font-medium ${on ? 'border-red-600 bg-red-600 text-white' : 'border-line bg-card text-fg hover:border-red-400'}`}>{t}</button>
        ) })}
      </div>
    </div>
  )
}
/** 하루 급식 — 고른 것이 든 음식은 아이콘·글자로 알린다 */
export function Dishes({ meal, picks }: { meal: Meal; picks: number[] }) {
  return (
    <p className="mt-0.5 text-fg leading-relaxed">
      {meal.dishes.map((d, i) => { const h = hitsOf(meal, i, picks); return (
        <span key={i}>{i > 0 && ', '}{h.length ? <b data-testid="allergy-hit" className="text-red-700 dark:text-red-400"><TriangleAlert className="inline w-3.5 h-3.5 -mt-0.5" aria-label="알레르기" /> {d}({h.join('·')})</b> : d}</span>
      ) })}
      {picks.length > 0 && !hasNumbers(meal) && <span data-testid="allergy-unknown" className="block text-xs text-muted-fg">알레르기 번호가 안 올라온 날이에요</span>}
    </p>
  )
}
