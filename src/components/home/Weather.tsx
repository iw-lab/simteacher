'use client'

import { useEffect, useState } from 'react'
import { Cloud, CloudRain, CloudSun, Snowflake, Sun } from 'lucide-react'
import type { MySchool } from '@/lib/school-league'
import { fetchLocal, type Local, type Sky } from '@/lib/school-weather'

const ICON = { sun: Sun, cloud: CloudSun, gray: Cloud, rain: CloudRain, snow: Snowflake } as const
export function SkyIcon({ sky, className }: { sky: Sky; className?: string }) { const I = ICON[sky]; return <I className={className} aria-hidden /> }
/** 좋음·보통·나쁨·매우 나쁨 — 색만으로 말하지 않는다(글자가 늘 함께) */
export const AIR_DOT = ['bg-sky-500', 'bg-emerald-500', 'bg-amber-500', 'bg-red-500']

/** 학교 동네 날씨 — 켜 둔 화면은 시간이 바뀌면 새로 읽는다 */
export function useLocal(school: MySchool | null, now: number): Local | null {
  const [v, setV] = useState<Local | null>(null)
  const hour = now ? Math.floor(now / 3600e3) : 0
  useEffect(() => {
    if (!school || !hour) return
    let dead = false
    void fetchLocal(school).then((x) => { if (!dead) setV(x) })
    return () => { dead = true }
  }, [school, hour])
  return v
}
