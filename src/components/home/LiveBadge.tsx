/** 지금 하고 있는 사람 수 — 그림 오른쪽 위에 겹쳐 그려 카드 높이·자리가 안 움직인다. 1명 이상일 때만. 작은 그림(small)은 점과 숫자만 */
export function LiveBadge({ n, small = false }: { n: number; small?: boolean }) {
  if (n < 1) return null
  return (
    <span data-live={n} className={`absolute z-10 right-0.5 top-0.5 inline-flex items-center gap-1 rounded-full bg-neutral-900/90 font-extrabold text-white whitespace-nowrap tabular-nums ${small ? 'px-1 text-[10px] leading-4' : 'px-1.5 text-[11px] md:text-xs leading-[18px]'}`}>
      <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      <span aria-hidden>{small ? n : `지금 ${n}명`}</span>
      <span className="sr-only">지금 {n}명이 하고 있어요</span>
    </span>
  )
}
