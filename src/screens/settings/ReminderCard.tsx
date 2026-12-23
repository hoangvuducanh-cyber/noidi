import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { disablePush, enablePush, isStandalone, pushEnabled, pushSupported } from '../../core/cloud'
import Switch from './Switch'
import { isIOSDevice } from './helpers'

interface Props { session: Session | null; remindAt: string; onSaveRemindAt: (next: string) => Promise<void> }

export default function ReminderCard({ session, remindAt, onSaveRemindAt }: Props) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const needInstall = isIOSDevice() && !isStandalone()
  const supported = pushSupported()
  useEffect(() => {
    let active = true
    void pushEnabled().then(v => { if (active) setOn(v) }, () => {})
    return () => { active = false }
  }, [session])
  async function toggle() {
    setBusy(true); setError('')
    try {
      if (on) await disablePush(); else await enablePush()
      setOn(!on)
    } catch (err) { setError(err instanceof Error ? err.message : 'Không đổi được cài đặt thông báo.') } finally { setBusy(false) }
  }
  return (
    <section className="st-card">
      <h2>Nhắc học</h2>
      {needInstall ? <>
        <p className="nd-sub">iPhone chỉ cho gửi thông báo khi app nằm trên màn hình chính:</p>
        <ol className="st-steps"><li>Mở trang này bằng Safari</li><li>Bấm nút Chia sẻ, chọn "Thêm vào MH chính"</li><li>Mở Nói Đi từ biểu tượng vừa thêm rồi quay lại đây</li></ol>
      </> : (
        <Switch on={on} label="Nhắc khi đến giờ ôn" disabled={busy || !supported || (!session && !on)} onToggle={() => void toggle()}
          note={!supported ? 'Trình duyệt này không gửi thông báo được' : !session && !on ? 'Đăng nhập ở mục bên dưới để bật' : 'Khi có thẻ sắp quên, và để giữ chuỗi ngày'} />
      )}
      <label className="st-row"><span className="grow"><strong>Giờ nhắc giữ chuỗi</strong></span><input type="time" className="st-time" value={remindAt} onChange={e => { if (e.target.value) void onSaveRemindAt(e.target.value).catch(() => setError('Không lưu được giờ nhắc.')) }} /></label>
      {error && <p className="sp-error" role="alert">{error}</p>}
    </section>
  )
}
