// 시험 주소(Firebase 임시 채널) 빌드 — NEXT_PUBLIC_PREVIEW=1 이면 읽기는 진짜 자료, 저장은 전부 막는다.
// 시험하며 누른 수·글이 진짜 집계와 게시판에 섞이지 않게(2027-01-02).
export const PREVIEW = process.env.NEXT_PUBLIC_PREVIEW === '1'
export const PREVIEW_NOTE = '시험 주소라서 저장되지 않아요.'
/** 저장하는 함수 맨 앞에서 부른다 — 시험 주소면 까닭을 말하며 멈춘다 */
export function assertCanSave(): void {
  if (PREVIEW) throw new Error(PREVIEW_NOTE)
}
