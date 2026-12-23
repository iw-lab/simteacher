#!/usr/bin/env node
// 등재한 놀이의 «이번 주 1위»가 비지 않는가 — 배포 맨 끝에서(2026-12-23 사용자 «영어왕국처럼 주간 1위가 없는 게 있는데»).
//   영어왕국은 12-20 주소를 옮긴 뒤 순위 길만 끊겼는데 놀이는 멀쩡해 사흘 동안 아무도 몰랐다. 허브에 직접 물어(--live) 빠진 곳을 이름으로 찍는다.
//   순위가 원래 없는 도구 = ssam-ranks/tools/not-games.json 에 까닭과 함께. 다른 컴퓨터엔 ssam-ranks 가 없다 → 건너뛴다고 말한다.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import os from 'node:os'
const dir = process.env.SSAM_RANKS_DIR || `${os.homedir()}/Documents/dev/ssam-ranks`
if (!existsSync(`${dir}/tools/coverage.mjs`)) { console.log('check-ranks-covered: 건너뜀 — ssam-ranks 폴더 없음'); process.exit(0) }
const r = spawnSync('node', ['tools/coverage.mjs', '--live'], { cwd: dir, encoding: 'utf8', timeout: 180000 })
process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '')
if (r.status !== 0) console.error('check-ranks-covered: FAIL — 위 MISS 는 선행쌤 카드에 이번 주 1위가 안 뜬다. 주소를 옮겼으면 ssam-ranks/src/core.js DIRECT, 순위 없는 도구면 tools/not-games.json')
process.exit(r.status ?? 1)
