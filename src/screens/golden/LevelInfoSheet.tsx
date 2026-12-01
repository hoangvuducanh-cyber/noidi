import { useEffect, useMemo } from 'react'
import { MAX_LEVEL } from '../../core/srs'
import './golden.css'
import { getLevelMetas } from './goldenHelpers'

export interface LevelInfoSheetProps {
  counts?: number[]
  onClose: () => void
}

export default function LevelInfoSheet({ counts, onClose }: LevelInfoSheetProps) {
  const levels = useMemo(() => getLevelMetas(), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="gn-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gn-level-info-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="gn-sheet">
        <div className="gn-sheet-head">
          <div>
            <h2 id="gn-level-info-title" style={{ margin: 0 }}>
              {MAX_LEVEL} cấp độ Thời điểm vàng ⏰
            </h2>
            <span className="small muted">Cấp càng cao càng nhớ lâu</span>
          </div>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="small" style={{ margin: 0 }}>
          Trả lời <strong>đúng</strong> sẽ lên <strong>1 cấp</strong> và giãn lịch ôn ra đúng lúc sắp quên.
          Trả lời <strong>sai</strong> sẽ lùi <strong>2 cấp</strong> (thấp nhất Cấp 1) để bạn gặp lại sớm hơn.
        </p>

        <div className="gn-level-list">
          {levels.map((lv, idx) => {
            const cardCount = counts?.[idx]
            return (
              <div key={lv.level} className="gn-level-row">
                <span
                  className={`gn-level-dot lv-${lv.level}`}
                  style={{ background: lv.colorVar }}
                >
                  Cấp {lv.level}
                </span>
                <div className="grow stack" style={{ gap: 4 }}>
                  <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <strong className="display" style={{ fontSize: '0.98rem' }}>
                      {lv.title}
                    </strong>
                    <span className="gn-level-wait">
                      ⏱ Ôn sau {lv.waitLabel}
                    </span>
                  </div>
                  <p className="small muted" style={{ margin: 0 }}>
                    {lv.description}
                  </p>
                  {typeof cardCount === 'number' && (
                    <span className="small" style={{ fontWeight: 700, color: 'var(--text)' }}>
                      Hiện có {cardCount} thẻ ở cấp này
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <button type="button" className="btn primary block" onClick={onClose}>
          Đã hiểu
        </button>
      </div>
    </div>
  )
}
