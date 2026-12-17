// 게임 클릭 한 번을 어디에 +1 하나 — 브라우저(REST)와 시험이 같은 것을 쓴다. 규칙 = firestore.rules clicks·clicksDaily·clickSum
/** 합계 문서의 칸으로 쓸 수 있는 slug(규칙 clickKeyOk 와 같다) */
export const SUM_SLUG = /^[a-z0-9-]{1,60}$/

export function clickWrites(root: string, slug: string, name: string, day: string) {
  const str = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }]))
  const up = (path: string, fields: Record<string, string>, field: string) => ({
    update: { name: `${root}/${path}`, fields: str(fields) },
    updateMask: { fieldPaths: Object.keys(fields) },
    updateTransforms: [{ fieldPath: field, increment: { integerValue: '1' } }],
  })
  return [
    up(`clicksDaily/${day}__${slug}`, { date: day, slug, name }, 'count'),
    up(`clicks/${slug}`, { slug, name }, 'count'),
    // 홈 인기 순위·머리글 합계 — 칸 이름에 - 가 있어 ` 로 감싼다
    ...(SUM_SLUG.test(slug) ? [day, 'total'].map((id) => up(`clickSum/${id}`, { k: slug }, `c.\`${slug}\``)) : []),
  ]
}

/** 하루 합계 문서의 칸(slug → 수)에서 게임만 더한다 — 수업 도구·선생님 도구는 뺀다 */
export function sumGameClicks(c: Record<string, number>, notGames: ReadonlySet<string>): number {
  let n = 0
  for (const [slug, v] of Object.entries(c)) if (!notGames.has(slug) && v > 0) n += v
  return n
}
