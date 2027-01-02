// Firestore 를 일반 HTTPS 로 쓰는 주소 — 실시간 채널이 막힌 학교 망에서도 된다(2026-11-18).
// NEXT_PUBLIC_EMULATOR=1 은 내 컴퓨터 시험용(에뮬레이터 자리 = NEXT_PUBLIC_EMULATOR_FS·_AUTH, 없으면 8080·9099) — 배포 빌드에는 쓰지 않는다.
export const EMULATOR = process.env.NEXT_PUBLIC_EMULATOR === '1'
export const EMU_FS = Number(process.env.NEXT_PUBLIC_EMULATOR_FS || 8080)
export const EMU_AUTH = Number(process.env.NEXT_PUBLIC_EMULATOR_AUTH || 9099)
export const FS_PROJECT = EMULATOR ? 'demo-rules' : process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
/** 문서 이름의 뿌리(쓰기 묶음에 들어가는 꼴) */
export const FS_ROOT = `projects/${FS_PROJECT}/databases/(default)/documents`
export const FS_DOCS = `${EMULATOR ? `http://127.0.0.1:${EMU_FS}` : 'https://firestore.googleapis.com'}/v1/${FS_ROOT}`
export const FS_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? ''
