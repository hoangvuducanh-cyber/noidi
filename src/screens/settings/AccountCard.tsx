import { memo, useId, useState, useSyncExternalStore, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Mascot } from '../../core/Mascot'
import {
  cloudEnabled,
  onSync,
  signIn,
  signOut,
  signUp,
  sync,
  syncState,
} from '../../core/cloud'
import { formatSyncTime, validateAuthForm } from './helpers'

type AuthTab = 'signin' | 'signup'

interface Props {
  session: Session | null
  sessionReady: boolean
}

const ConfirmMascot = memo(function ConfirmMascot() {
  return (
    <Mascot
      mood="hello"
      size={68}
      line="Mở email, bấm link xác nhận, rồi quay lại đăng nhập nha!"
    />
  )
})

export default function AccountCard({ session, sessionReady }: Props) {
  const emailId = useId()
  const pwId = useId()

  const [tab, setTab] = useState<AuthTab>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsConfirmEmail, setNeedsConfirmEmail] = useState<string | null>(null)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const syncInfo = useSyncExternalStore(onSync, syncState)

  function switchTab(next: AuthTab) {
    setTab(next)
    setError(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const validationErr = validateAuthForm(tab, email, password)
    if (validationErr) {
      setError(validationErr)
      return
    }

    const cleanEmail = email.trim()
    setSubmitting(true)
    try {
      if (tab === 'signin') {
        await signIn(cleanEmail, password)
        setPassword('')
      } else {
        const res = await signUp(cleanEmail, password)
        setPassword('')
        if (res.needsConfirm) {
          setNeedsConfirmEmail(cleanEmail)
        } else {
          void sync()
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra, thử lại nhé')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      await signOut()
      setConfirmSignOut(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đăng xuất được lúc này')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <section className="card st-card" aria-label="Tài khoản và đồng bộ">
      <div className="st-card-head">
        <span className="st-card-ico sky" aria-hidden>
          ☁️
        </span>
        <div className="grow">
          <h2 className="st-card-title">Tài khoản &amp; đồng bộ</h2>
          <p className="st-card-sub">Học trên máy nào cũng giữ tiến độ</p>
        </div>
      </div>

      {!cloudEnabled ? (
        <div className="st-alert info" role="status">
          Bản này chưa bật đồng bộ. Tiến độ vẫn được lưu ngay trên máy này.
        </div>
      ) : !sessionReady ? (
        <div className="row muted small" role="status">
          <span className="st-spinner" aria-hidden />
          <span>Đang kiểm tra tài khoản…</span>
        </div>
      ) : session ? (
        <div className="stack">
          <div className="st-account-box">
            <span className="small muted" style={{ fontWeight: 700 }}>
              Đang đăng nhập
            </span>
            <div className="st-email">{session.user.email ?? 'Tài khoản Nói Đi'}</div>

            <div className="st-sync-line" role="status" aria-live="polite">
              {syncInfo.busy ? (
                <>
                  <span className="st-spinner" aria-hidden />
                  <span>Đang đồng bộ...</span>
                </>
              ) : syncInfo.error ? (
                <>
                  <span className="st-sync-dot error" aria-hidden />
                  <span className="no">Đồng bộ chưa xong</span>
                </>
              ) : syncInfo.at ? (
                <>
                  <span className="st-sync-dot" aria-hidden />
                  <span className="ok">Đã đồng bộ lúc {formatSyncTime(syncInfo.at)}</span>
                </>
              ) : (
                <>
                  <span className="st-sync-dot idle" aria-hidden />
                  <span>Sẵn sàng đồng bộ đám mây</span>
                </>
              )}
            </div>
          </div>

          {syncInfo.error && (
            <div className="st-alert bad" role="alert">
              Lỗi đồng bộ: {syncInfo.error}
            </div>
          )}

          {error && (
            <div className="st-alert bad" role="alert">
              {error}
            </div>
          )}

          {confirmSignOut ? (
            <div className="st-confirm-box warn" role="region" aria-label="Xác nhận đăng xuất">
              <p className="small" style={{ margin: 0, fontWeight: 700 }}>
                Chắc chắn muốn đăng xuất? Dữ liệu học trên máy vẫn được giữ nguyên.
              </p>
              <div className="st-actions-2">
                <button
                  type="button"
                  className="btn"
                  disabled={signingOut}
                  onClick={() => setConfirmSignOut(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn st-btn-danger"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  {signingOut ? (
                    <>
                      <span className="st-spinner" aria-hidden />
                      Đang thoát…
                    </>
                  ) : (
                    'Đăng xuất'
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="st-actions-2">
              <button
                type="button"
                className="btn primary"
                disabled={syncInfo.busy}
                aria-busy={syncInfo.busy}
                onClick={() => void sync()}
              >
                {syncInfo.busy ? (
                  <>
                    <span className="st-spinner" aria-hidden />
                    Đang đồng bộ...
                  </>
                ) : (
                  '🔄 Đồng bộ ngay'
                )}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmSignOut(true)}
              >
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      ) : needsConfirmEmail ? (
        <div className="st-confirm-email" role="status" aria-live="polite">
          <ConfirmMascot />
          <div className="stack" style={{ gap: 6 }}>
            <strong className="display" style={{ fontSize: '1.08rem' }}>
              Mở email, bấm link xác nhận, rồi quay lại đăng nhập
            </strong>
            <p className="small muted" style={{ margin: 0 }}>
              Thư xác nhận đã được gửi tới <strong>{needsConfirmEmail}</strong>. Nếu chưa thấy,
              kiểm tra thêm mục Spam nhé.
            </p>
          </div>
          <button
            type="button"
            className="btn primary block"
            onClick={() => {
              setNeedsConfirmEmail(null)
              setTab('signin')
              setError(null)
            }}
          >
            Quay lại đăng nhập
          </button>
        </div>
      ) : (
        <div className="stack">
          <div className="st-tabs" role="tablist" aria-label="Chế độ tài khoản">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signin'}
              className="st-tab"
              onClick={() => switchTab('signin')}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              className="st-tab"
              onClick={() => switchTab('signup')}
            >
              Tạo tài khoản
            </button>
          </div>

          <form className="stack" onSubmit={e => void handleSubmit(e)} noValidate>
            <div className="st-field">
              <label htmlFor={emailId} className="st-label">
                Email
              </label>
              <input
                id={emailId}
                className="input st-input-plain"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="ban@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="st-field">
              <label htmlFor={pwId} className="st-label">
                Mật khẩu
              </label>
              <div className="st-input-wrap">
                <input
                  id={pwId}
                  className="input"
                  type={showPw ? 'text' : 'password'}
                  autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                  placeholder={tab === 'signup' ? 'Ít nhất 6 ký tự' : 'Nhập mật khẩu'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
                <button
                  type="button"
                  className="st-eye-btn"
                  aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={showPw}
                  onClick={() => setShowPw(v => !v)}
                >
                  {showPw ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {error && (
              <div className="st-alert bad" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className={`btn block ${tab === 'signin' ? 'primary' : 'sun'}`}
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting ? (
                <>
                  <span className="st-spinner" aria-hidden />
                  {tab === 'signin' ? 'Đang đăng nhập…' : 'Đang tạo tài khoản…'}
                </>
              ) : tab === 'signin' ? (
                'Đăng nhập'
              ) : (
                'Tạo tài khoản'
              )}
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
