import { defineConfig } from 'vitest/config'
// 시험 주소용 빌드(NEXT_PUBLIC_PREVIEW=1 = 저장 전부 막음)에서 postbuild 로 시험이 돌면 «저장된다» 시험까지 막혔다(2027-01-02) — 시험은 늘 진짜 빌드 설정으로 본다
export default defineConfig({ test: { env: { NEXT_PUBLIC_PREVIEW: '', NEXT_PUBLIC_EMULATOR: '' } } })
