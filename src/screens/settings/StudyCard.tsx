import { sync } from '../../core/cloud'
import { MINUTES_PER_DAY_OPTIONS, NEW_PER_DAY_OPTIONS } from './helpers'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

interface Props {
  newPerDay: number
  minutesPerDay: number
  onSave: (patch: { newPerDay?: number; minutesPerDay?: number }) => Promise<void>
}

export default function StudyCard({ newPerDay, minutesPerDay, onSave }: Props) {
  async function selectNewPerDay(n: number) {
    await onSave({ newPerDay: n })
    void sync()
  }

  async function selectMinutes(m: number) {
    await onSave({ minutesPerDay: m })
    void sync()
  }

  return (
    <section className="tile tile-lav st-card" aria-label="Cài đặt học tập">
      <div className="st-card-head">
        <span className="st-card-ico" aria-hidden="true">
          <img src={iconSrc('target')} width={24} height={24} alt="" draggable={false} />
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
    </section>
  )
}
