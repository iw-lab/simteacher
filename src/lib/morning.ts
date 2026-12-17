// 아침 칠판 순수 함수 — 오늘의 속담 고르기 · 오늘은 무슨 날
import DAYS from '../data/special-days.json'
import { PROVERBS, type Proverb } from '../data/proverbs'
import { daysBetween } from './school-today'

/** 수업일(월~금)마다 하나씩 넘어간다 — 주말에 열면 금요일 것 · 100번에 한 바퀴 · 전국이 같은 날 같은 문제 */
export function proverbOf(day: string, step = 0): Proverb {
  const n = daysBetween('20260105', day), wd = Math.floor(n / 7) * 5 + Math.min(4, ((n % 7) + 7) % 7)
  return PROVERBS[(((wd + step) % PROVERBS.length) + PROVERBS.length) % PROVERBS.length]
}
/** 오늘이 무슨 날인지, 아니면 7일 안에 올 날 */
export function specialDay(day: string): { gap: number; names: string[] } | null {
  for (const [d, names] of Object.entries(DAYS as Record<string, string[]>)) { const gap = daysBetween(day, d); if (gap >= 0 && gap <= 7) return { gap, names } }
  return null
}
