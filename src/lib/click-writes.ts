// 게임 클릭 한 번을 어디에 +1 하나 — 브라우저(REST)와 시험이 같은 것을 쓴다. 규칙 = firestore.rules clicks·clicksDaily·clickSum
/** 합계 문서의 칸으로 쓸 수 있는 slug(규칙 clickKeyOk 와 같다). sheet-* · insta-* = 인쇄한 한 장의 QR, 인스타그램 링크로 들어온 수라 놀이 이용이 아니다 —
 *  합계에 넣으면 머리글 «오늘 이용»(모든 칸의 합)이 부풀고, 등록된 앱만 남기는 seed-click-sums 와도 어긋난다(2027-01-01). */
export const SUM_SLUG = /^(?!sheet-|insta-)[a-z0-9-]{1,60}$/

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

/** 하루 합계 문서의 칸(slug → 수)을 전부 더한다 — 게임·수업 도구·선생님 도구 모두(2026-12-17 사용자 «오늘 이용으로 해서 도구까지 포함하자») */
export function sumClicks(c: Record<string, number>): number {
  return Object.values(c).reduce((n, v) => (v > 0 ? n + v : n), 0)
}
