'use client'

/**
 * 주인(심쌤) 로그인 — 「심쌤 답변」 배지를 달기 위한 신원 확인.
 *
 * 🔴 여기서 하는 일은 **로그인뿐**이다. 비밀번호는 코드에 담기지 않고, 이 화면을 거쳐
 *    Firebase 로 바로 간다. 배지를 달 권한은 화면이 아니라 **보안 규칙**이 정한다
 *    (`firestore.rules` 의 ownerUid() 와 대조) — 이 페이지를 우회해도 배지는 못 단다.
 * 🔴 숨은 화면이다. 링크를 어디에도 걸지 않고 검색 색인에서도 뺀다. 다만 «숨김»은 보안이 아니다 —
 *    실제 방어는 비밀번호와 규칙이 한다.
 */

import { useEffect, useState } from 'react'
import { LogIn, LogOut, ShieldCheck } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { OwnerShowcaseFlags } from '@/components/home/OwnerShowcaseFlags'
import { OwnerWhileplayPulse } from '@/components/home/OwnerWhileplayPulse'
import { WishAdmin } from '@/components/wish/WishAdmin'
import { ARTON_ORIGIN } from '@/lib/art-showcase'
import { OWNER_UID, currentAccount, isOwnerSignedIn, onAuthChange, signInOwner, signInOwnerGoogle, finishOwnerRedirect, signOutOwner, OWNER_LOGIN_HOSTS, OWNER_LOGIN_URL } from '@/lib/firebase'

export default function AdminPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [acct, setAcct] = useState<{ uid: string; email: string | null } | null>(null)
  const [elsewhere, setElsewhere] = useState(false)
  useEffect(() => setElsewhere(!OWNER_LOGIN_HOSTS.includes(window.location.hostname)), [])

  useEffect(() => {
    const sync = () => { setSignedIn(isOwnerSignedIn()); setAcct(currentAccount()) }
    const off = onAuthChange(sync)
    sync()
    finishOwnerRedirect().then((code) => {
      if (code) setError(`Google 로그인 실패: ${code}`)
      sync()
      // ?go=1 = 열자마자 Google 계정 고르기로(주인이 링크 한 번으로 로그인 — 2026-11-13 «어디서 로그인해?»)
      const q = new URLSearchParams(window.location.search)
      if (!code && q.get('go') === '1' && !isOwnerSignedIn() && OWNER_LOGIN_HOSTS.includes(window.location.hostname)) {
        window.history.replaceState(null, '', window.location.pathname)
        signInOwnerGoogle().catch(() => setError('Google 로그인 화면으로 가지 못했어요.'))
      }
    })
    return off
  }, [])

  async function handleGoogle() {
    setBusy(true)
    setError(null)
    try {
      await signInOwnerGoogle()
    } catch {
      setError('Google 로그인 화면으로 가지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const notConfigured = OWNER_UID === 'OWNER_UID_NOT_SET'

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signInOwner(email.trim(), password)
      setPassword('')
    } catch {
      // 「이메일이 틀렸는지 비번이 틀렸는지」를 알려 주지 않는다 — 계정 존재 여부가 새어 나간다.
      setError('로그인하지 못했어요. 이메일과 비밀번호를 확인해주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-2 flex items-center gap-2 text-xl font-bold">
        <ShieldCheck className="h-5 w-5" aria-hidden />
        심쌤 로그인
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        로그인하면 답글에 「심쌤 답변」 배지가 붙습니다.
      </p>

      {notConfigured && (
        <p className="mb-6 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          아직 주인 계정이 설정되지 않았어요. Firebase 콘솔에서 계정을 만들고 그 UID를
          <code className="mx-1">NEXT_PUBLIC_OWNER_UID</code>와 보안 규칙의
          <code className="mx-1">ownerUid()</code>에 넣어주세요.
        </p>
      )}

      {signedIn ? (
        <div className="space-y-4">
          <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
            심쌤으로 로그인되어 있어요. 이제 남기는 답글에 배지가 붙습니다.
          </p>
          {/* 전시관 신고 알림(2026-11-17 «선행쌤 관리자인 나에게도 알림이») — 그림은 첫 화면 «학생 작품»에서 크게 볼 수 있다 */}
          <OwnerWhileplayPulse />
          <WishAdmin />
          <OwnerShowcaseFlags onOpen={(id) => window.open(`${ARTON_ORIGIN}/api/showcase/${id}`, '_blank', 'noopener')} />
          <a href="/contact/" className="block rounded-lg bg-primary-500 px-4 py-3 text-center font-semibold text-white">
            문의 게시판으로 가서 답글 달기
          </a>
          <Button
            onClick={async () => {
              await signOutOwner()
              setSignedIn(false)
            }}
          >
            <LogOut className="mr-1 h-4 w-4" aria-hidden />
            로그아웃
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {elsewhere && (
            <p data-login-elsewhere className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              이 주소에서는 Google 로그인이 안 돼요. <a className="font-semibold underline" href={OWNER_LOGIN_URL}>{OWNER_LOGIN_URL}</a> 에서
              로그인하고, 답글도 그 주소의 «문의»에서 달아주세요.
            </p>
          )}
          <Button onClick={handleGoogle} disabled={busy} className="w-full">
            <LogIn className="mr-1 h-4 w-4" aria-hidden />
            {busy ? '확인 중…' : 'Google 계정으로 로그인'}
          </Button>
          {acct && (
            <p data-acct className="rounded-lg border border-line p-3 text-sm break-all">
              로그인한 계정: {acct.email ?? '(이메일 없음)'}
              <br />
              UID: <code>{acct.uid}</code>
              <br />
              {notConfigured ? '아직 주인으로 정해지지 않았어요 — 이 UID 를 주인으로 넣으면 배지가 붙습니다.' : '이 계정은 주인이 아니에요.'}
            </p>
          )}
        <form onSubmit={handleSignIn} className="space-y-3">
          <Input
            type="email"
            autoComplete="username"
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" disabled={busy || !email || !password}>
            <LogIn className="mr-1 h-4 w-4" aria-hidden />
            {busy ? '확인 중…' : '로그인'}
          </Button>
        </form>
        </div>
      )}
    </div>
  )
}
