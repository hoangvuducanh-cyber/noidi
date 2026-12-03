import { useEffect, useId, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  disablePush,
  enablePush,
  isStandalone,
  pushEnabled,
  pushSupported,
  sync,
} from '../../core/cloud'
import { isIOSDevice } from './helpers'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

interface Props {
  session: Session | null
  remindAt: string
  onSaveRemindAt: (next: string) => Promise<void>
}

function IosInstallGuide() {
  return (
    <div className="st-ios-guide" aria-label="Hướng dẫn thêm vào màn hình chính trên iPhone">
      <h3 className="st-ios-guide-title">
        📱 Bật thông báo trên iPhone trong 3 bước
      </h3>
      <ol className="st-ios-steps">
        <li className="st-ios-step">
          <span className="st-ios-art" aria-hidden>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" opacity="0.22" />
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
            </svg>
          </span>
          <div className="grow small">
            <span className="st-ios-num">1</span>
            Mở <strong>Nói Đi</strong> bằng trình duyệt <strong>Safari</strong> trên iPhone.
          </div>
        </li>

        <li className="st-ios-step">
          <span className="st-ios-art" aria-hidden>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12" />
              <path d="m8 7 4-4 4 4" />
              <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </svg>
          </span>
          <div className="grow small">
            <span className="st-ios-num">2</span>
            Bấm nút <strong>Chia sẻ</strong> ở thanh dưới, rồi chọn{' '}
            <strong>&ldquo;Thêm vào MH chính&rdquo;</strong>.
          </div>
        </li>

        <li className="st-ios-step">
          <span className="st-ios-art" aria-hidden>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor" opacity="0.16" />
              <path d="M12 8v8" />
              <path d="M8 12h8" />
            </svg>
          </span>
          <div className="grow small">
            <span className="st-ios-num">3</span>
            Mở app <strong>Nói Đi</strong> từ biểu tượng trên <strong>Màn hình chính</strong> rồi quay lại đây bật thông báo.
          </div>
        </li>
      </ol>
    </div>
  )
}

export default function ReminderCard({ session, remindAt, onSaveRemindAt }: Props) {
  const timeId = useId()
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedTime, setSavedTime] = useState<string | null>(null)

  const needsIosInstall = useMemo(() => isIOSDevice() && !isStandalone(), [])
  const supported = useMemo(() => pushSupported(), [])

  useEffect(() => {
    let active = true
    async function refresh() {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        if (active) setEnabled(false)
        return
      }
      try {
        const on = await pushEnabled()
        if (active) setEnabled(on)
      } catch {
        if (active) setEnabled(false)
      }
    }
    void refresh()
    return () => {
      active = false
    }
  }, [session])

  async function handleTogglePush() {
    setBusy(true)
    setError(null)
    try {
      if (enabled) {
        await disablePush()
        setEnabled(false)
      } else {
        await enablePush()
        setEnabled(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đổi được cài đặt thông báo')
    } finally {
      setBusy(false)
    }
  }

  async function handleTimeChange(next: string) {
    if (!next) return
    setSavedTime(null)
    try {
      await onSaveRemindAt(next)
      setSavedTime(next)
      void sync()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được giờ nhắc học')
    }
  }

  const switchSub = busy
    ? 'Đang cập nhật…'
    : enabled
      ? 'Đang bật trên thiết bị này'
      : !supported
        ? 'Trình duyệt hoặc bản dựng này chưa bật Web Push'
        : !session
          ? 'Đăng nhập tài khoản trước để bật nhắc học'
          : 'Đang tắt'

  return (
    <section className="tile tile-gold st-card" aria-label="Nhắc học">
      <div className="st-card-head">
        <span className="st-card-ico" aria-hidden="true">
          <img src={iconSrc('clock')} width={24} height={24} alt="" draggable={false} />
        </span>
        <div className="grow">
          <h2 className="st-card-title">Nhắc học</h2>
          <p className="st-card-sub">
            Tiểu Vân sẽ nhắc đúng lúc thẻ đến hạn ôn (thời điểm vàng) và nhắc giữ chuỗi vào giờ bạn chọn.
          </p>
        </div>
      </div>

      {needsIosInstall ? (
        <IosInstallGuide />
      ) : (
        <div className="st-switch-row">
          <div className="grow">
            <div style={{ fontWeight: 700, lineHeight: 1.3 }}>
              Thông báo thời điểm vàng &amp; giữ chuỗi
            </div>
            <div className="small muted">{switchSub}</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Thông báo thời điểm vàng và giữ chuỗi"
            className="st-switch-btn"
            disabled={busy}
            onClick={() => void handleTogglePush()}
          >
            <span className="st-switch-track">
              <span className="st-switch-thumb" />
            </span>
          </button>
        </div>
      )}

      {error && (
        <div className="st-alert bad" role="alert">
          {error}
        </div>
      )}

      <div className="st-time-row">
        <label htmlFor={timeId} className="grow" style={{ cursor: 'pointer' }}>
          <div style={{ fontWeight: 700, lineHeight: 1.3 }}>Giờ nhắc giữ chuỗi hằng ngày</div>
          <div className="small muted">
            {savedTime ? `Đã lưu giờ nhắc ${savedTime}` : 'Chọn khung giờ bạn rảnh nhất'}
          </div>
        </label>
        <input
          id={timeId}
          type="time"
          className="st-time-input"
          value={remindAt}
          onChange={e => void handleTimeChange(e.target.value)}
        />
      </div>
    </section>
  )
}
