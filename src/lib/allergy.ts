// 내 알레르기 표시(2026-12-17) — 나이스 급식의 알레르기 번호(식약처 19가지)와 고른 번호를 맞춰 본다.
//   🔴 고른 것은 건강 정보다 → 이 기기에만 두고 어디로도 보내지 않으며, 펼친 칸에서만 보인다(접힌 줄·아침 칠판에는 안 띄운다).
//   🔴 표시가 없다고 안전하다는 뜻이 아니다 — 번호를 안 올린 학교가 있다. 화면이 그렇게 말해야 한다.
import type { Meal } from './school-today'

export const ALLERGENS = ['난류(달걀)', '우유', '메밀', '땅콩', '대두(콩)', '밀', '고등어', '게', '새우', '돼지고기', '복숭아', '토마토', '아황산류', '호두', '닭고기', '쇠고기', '오징어', '조개류', '잣'] as const
const KEY = 'ssam.allergy'
export const cleanPicks = (v: unknown): number[] => [...new Set((Array.isArray(v) ? v : []).filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 19))].sort((a, b) => a - b)
export function readPicks(): number[] { try { return cleanPicks(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return [] } }
export function savePicks(v: number[]): void { try { if (v.length) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY) } catch { /* 저장 막힘 */ } }
/** 이 음식에 든 «내가 고른 것» 이름들 */
export const hitsOf = (m: Meal, i: number, picks: number[]): string[] => (m.al?.[i] ?? []).filter((n) => picks.includes(n)).map((n) => ALLERGENS[n - 1])
/** 그날 급식표에 번호가 하나라도 있나 — 없으면 «표시할 수 없음» */
export const hasNumbers = (m: Meal): boolean => !!m.al?.some((a) => a.length)
