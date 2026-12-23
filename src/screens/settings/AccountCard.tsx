import { useState, useSyncExternalStore, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloudEnabled, onSync, signIn, signOut, signUp, sync, syncState } from '../../core/cloud'
import { formatSyncTime, validateAuthForm } from './helpers'

export default function AccountCard({ session, sessionReady }: { session: Session | null; sessionReady: boolean }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmMail, setConfirmMail] = useState('')
  const state = useSyncExternalStore(onSync, syncState)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const bad = validateAuthForm(mode, email, password)
    setError(bad ?? '')
    if (bad) return
    setBusy(true)
    try {
      if (mode === 'signin') await signIn(email.trim(), password)
      else if ((await signUp(email.trim(), password)).needsConfirm) setConfirmMail(email.trim())
      setPassword('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Có lỗi, thử lại nhé.') } finally { setBusy(false) }
  }
  if (!cloudEnabled || !sessionReady) return null
  return (
    <section className="st-card">
      <h2>Tài khoản</h2>
      {session ? <>
        <div className="st-row"><span className="grow"><strong>{session.user.email}</strong><span>{state.busy ? 'Đang đồng bộ…' : state.error ? `Chưa đồng bộ được: ${state.error}` : state.at ? `Đã đồng bộ lúc ${formatSyncTime(state.at)}` : 'Tiến độ được lưu lên đám mây'}</span></span></div>
        <div className="row"><button type="button" className="btn grow" disabled={state.busy} onClick={() => void sync()}>Đồng bộ ngay</button><button type="button" className="btn grow" disabled={busy} onClick={() => { setBusy(true); void signOut().catch(() => setError('Chưa đăng xuất được.')).finally(() => setBusy(false)) }}>Đăng xuất</button></div>
        <p className="nd-sub">Đăng xuất thì dữ liệu trên máy này vẫn còn.</p>
      </> : confirmMail ? <>
        <p className="nd-sub">Đã gửi thư xác nhận tới {confirmMail}. Bấm link trong thư (xem cả mục Spam) rồi quay lại đăng nhập.</p>
        <button type="button" className="btn primary block" onClick={() => { setConfirmMail(''); setMode('signin') }}>Đăng nhập</button>
      </> : <>
        <p className="nd-sub">Đăng nhập để học tiếp trên máy khác và nhận nhắc học.</p>
        <form className="stack" onSubmit={e => void submit(e)} noValidate>
          <input className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Email" aria-label="Email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
          <input className="input" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} placeholder={mode === 'signin' ? 'Mật khẩu' : 'Mật khẩu, ít nhất 6 ký tự'} aria-label="Mật khẩu" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
          <button type="submit" className="btn primary block" disabled={busy}>{busy ? 'Chờ chút…' : mode === 'signin' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
          <button type="button" className="link-btn" onClick={() => { setMode(m => (m === 'signin' ? 'signup' : 'signin')); setError('') }}>{mode === 'signin' ? 'Chưa có tài khoản? Tạo mới' : 'Đã có tài khoản? Đăng nhập'}</button>
        </form>
      </>}
      {error && <p className="sp-error" role="alert">{error}</p>}
    </section>
  )
}
