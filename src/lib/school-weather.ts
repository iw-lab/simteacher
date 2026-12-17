// 우리 학교 동네 날씨·미세먼지(2026-12-17 사용자 «오늘의 날씨라던지 학교 기준으로 · 미세먼지도»)
//   자료 = 기상청 단기예보·에어코리아 — 스쿨데스크 워커 /local 이 학교 시군구로 묶어 준다(60분 캐시). 못 읽으면 칸째 숨는다.
import { SCHEDULE_URL, officeOf, ymd } from './school-today'
import type { MySchool } from './school-league'

export const LOCAL_URL = SCHEDULE_URL.replace('/schedule', '/local')
export type Sky = 'sun' | 'cloud' | 'gray' | 'rain' | 'snow'
export interface Local { temp: number | null; sky: Sky; min: number | null; max: number | null; rain: { hour: number; pop: number; snow: boolean } | null; air: { level: 0 | 1 | 2 | 3; station: string } | null }
export const SKY_NAME: Record<Sky, string> = { sun: '맑음', cloud: '구름 많음', gray: '흐림', rain: '비', snow: '눈' }
export const AIR_NAME = ['좋음', '보통', '나쁨', '매우 나쁨'] as const

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const isSnow = (c: number) => c === 56 || c === 67 || (c >= 71 && c <= 77)
export const skyOf = (c: number): Sky => (isSnow(c) ? 'snow' : c >= 50 ? 'rain' : c >= 3 ? 'gray' : c >= 1 ? 'cloud' : 'sun')
/** 환경부 예보 등급 — 미세먼지(30·80·150)와 초미세먼지(15·35·75) 중 나쁜 쪽 */
export function airLevel(pm10: number | null, pm25: number | null): 0 | 1 | 2 | 3 | null {
  const g = (v: number | null, cut: number[]) => (v === null ? -1 : cut.filter((c) => v > c).length)
  const l = Math.max(g(pm10, [30, 80, 150]), g(pm25, [15, 35, 75]))
  return l < 0 ? null : (l as 0 | 1 | 2 | 3)
}
export function parseLocal(raw: unknown, now: number): Local | null {
  const r = raw as { weather?: { current?: Record<string, unknown>; daily?: Record<string, unknown>; hours?: { hour: number; code: number; pop: number }[] } | null; air?: { pm10?: unknown; pm25?: unknown; station?: unknown } | null } | null
  const w = r?.weather
  if (!w?.current) return null
  const h = new Date(now + 9 * 3600e3).getUTCHours()
  // 지금부터 오늘 밤까지 비·눈 올 확률이 가장 높은 때(60% 넘을 때만 말한다) — 24 이상은 내일
  const wet = (Array.isArray(w.hours) ? w.hours : []).filter((x) => x && x.hour < 24 && x.hour + 3 > h && num(x.pop) !== null && x.pop >= 60).sort((a, b) => b.pop - a.pop || a.hour - b.hour)[0]
  const level = airLevel(num(r?.air?.pm10), num(r?.air?.pm25))
  const round = (v: unknown) => { const n = num(v); return n === null ? null : Math.round(n) + 0 }
  return {
    temp: round(w.current.temperature), sky: skyOf(num(w.current.weatherCode) ?? 0), min: round(w.daily?.tempMin), max: round(w.daily?.tempMax),
    rain: wet ? { hour: Math.max(wet.hour, h), pop: wet.pop, snow: isSnow(wet.code) } : null,
    air: level === null ? null : { level, station: String(r?.air?.station ?? '') },
  }
}
/** 오늘 바깥 놀이 — 학교에 있는 시간(8~17시)에만 말한다. 미세먼지를 모르면 «좋아요»라고 하지 않는다 */
export function outdoor(l: Local, now: number): { ok: boolean; text: string } | null {
  const h = new Date(now + 9 * 3600e3).getUTCHours()
  if (h < 8 || h >= 17) return null
  const no = (why: string) => ({ ok: false, text: `${why} 실내 놀이가 좋아요` })
  if (l.air && l.air.level >= 2) return no('미세먼지가 나빠서')
  if (l.sky === 'rain' || l.sky === 'snow') return no(`${SKY_NAME[l.sky]}${l.sky === 'rain' ? '가' : '이'} 와서`)
  if (l.temp !== null && l.temp >= 33) return no('너무 더워서')
  if (l.temp !== null && l.temp <= -5) return no('너무 추워서')
  return l.air && l.temp !== null ? { ok: true, text: '운동장에서 놀기 좋아요' } : null
}
/** 한 시간에 한 번만 묻는다 */
export async function fetchLocal(s: MySchool, now = Date.now()): Promise<Local | null> {
  if (!s.g && s.r !== '세종') return null
  const slot = `${ymd(now)}${new Date(now + 9 * 3600e3).getUTCHours()}`, key = 'ssam.local'
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); if (v?.c === s.c && v.slot === slot) return parseLocal(v.v, now) } catch { /* 저장 막힘 */ }
  try {
    const r = await fetch(`${LOCAL_URL}?${new URLSearchParams({ scCode: officeOf(s.r), sgg: s.g ?? '' })}`)
    if (!r.ok) return null
    const v = await r.json(), out = parseLocal(v, now)
    if (out?.air) try { localStorage.setItem(key, JSON.stringify({ c: s.c, slot, v })) } catch { /* 저장 막힘 */ }
    return out
  } catch { return null }
}
