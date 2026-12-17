import type { Metadata } from 'next'
import { MorningBoard } from '@/components/morning/MorningBoard'

// 아침 칠판(2026-12-17) — 선생님이 아침마다 교실 화면에 켜 두는 한 장: 날짜·급식·방학까지 며칠·오늘은 무슨 날·오늘의 속담·선생님 한마디
export const metadata: Metadata = {
  title: '아침 칠판',
  description: '아침 시간 교실 화면에 켜 두는 한 장 — 오늘 날짜와 시계, 우리 학교 급식, 방학까지 남은 날, 오늘의 속담 퀴즈, 선생님 한마디',
}
export default function MorningPage() { return <MorningBoard /> }
