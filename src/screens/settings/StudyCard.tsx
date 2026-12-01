import { useState } from 'react'
import { sync } from '../../core/cloud'
import { setMuted, sfx } from '../../core/fx'
import { MINUTES_PER_DAY_OPTIONS, NEW_PER_DAY_OPTIONS, readSfxEnabled } from './helpers'

interface Props {
  newPerDay: number
  minutesPerDay: number
  onSave: (patch: { newPerDay?: number; minutesPerDay?: number }) => Promise<void>
}

export default function StudyCard({ newPerDay, minutesPerDay, onSave }: Props) {
  const [soundOn, setSoundOn] = useState(() => readSfxEnabled())

  async function selectNewPerDay(n: number) {
    await onSave({ newPerDay: n })
    void sync()
  }

  async function selectMinutes(m: number) {
    await onSave({ minutesPerDay: m })
    void sync()
  }

  function toggleSound() {
    const next = !soundOn
    setSoundOn(next)
    setMuted(!next)
    if (next) sfx.flip()
  }

  return (
    <section className="st-card purple" aria-label="Cài đặt học tập">
      <div className="st-card-head">
        <span className="st-card-ico purple" aria-hidden>
          🎯
        </span>
        <div className="grow">
          <h2 className="st-card-title">Học tập</h2>
          <p className="st-card-sub">Chỉnh nhịp học vừa sức để duy trì đều mỗi ngày</p>
        </div>
      </div>

      <div className="st-chip-group">
        <span className="st-label">Số từ/câu mới mỗi ngày</span>
        <div className="st-chips" role="group" aria-label="Số từ hoặc câu mới mỗi ngày">
          {NEW_PER_DAY_OPTIONS.map(n => {
            const on = newPerDay === n
            return (
              <button
                key={n}
                type="button"
                className={`chip st-chip ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => void selectNewPerDay(n)}
              >
                {n} thẻ
              </button>
            )
          })}
        </div>
      </div>

      <div className="st-chip-group">
        <span className="st-label">Mục tiêu phút/ngày</span>
        <div className="st-chips" role="group" aria-label="Mục tiêu phút mỗi ngày">
          {MINUTES_PER_DAY_OPTIONS.map(m => {
            const on = minutesPerDay === m
            return (
              <button
                key={m}
                type="button"
                className={`chip st-chip ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => void selectMinutes(m)}
              >
                {m} phút
              </button>
            )
          })}
        </div>
      </div>

      <div className="st-switch-row">
        <div className="grow">
          <div style={{ fontWeight: 700, lineHeight: 1.3 }}>Âm thanh hiệu ứng</div>
          <div className="small muted">
            {soundOn ? 'Đang bật tiếng ting khi trả lời đúng/lên cấp' : 'Đang tắt âm thanh hiệu ứng'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={soundOn}
          aria-label="Âm thanh hiệu ứng"
          className="st-switch-btn"
          onClick={toggleSound}
        >
          <span className="st-switch-track">
            <span className="st-switch-thumb" />
          </span>
        </button>
      </div>
    </section>
  )
}
