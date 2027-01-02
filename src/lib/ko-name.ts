/** 좁은 카드에 쓰는 이름 — «한뼘 땅따먹기 SpanLand» 에서 한글 낱말만. 한글이 없으면 그대로 */
export const koName = (name: string) => name.split(' ').filter((w) => /[가-힣]/.test(w)).join(' ') || name
