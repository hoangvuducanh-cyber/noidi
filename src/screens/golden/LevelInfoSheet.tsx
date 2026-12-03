import { useEffect, useMemo } from 'react'
import { MAX_LEVEL } from '../../core/srs'
import './golden.css'
import { getLevelMetas } from './goldenHelpers'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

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
            <span className="label">THANG TRÍ NHỚ</span>
            <h2 id="gn-level-info-title" style={{ margin: '2px 0 0' }}>
              {MAX_LEVEL} cấp độ Thời điểm vàng
            </h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="small muted" style={{ margin: 0 }}>
          Trả lời <strong style={{ color: 'var(--text)' }}>đúng</strong> sẽ bước lên{' '}
          <strong style={{ color: 'var(--text)' }}>1 bậc</strong> và giãn lịch ôn đúng lúc sắp quên.
          Trả lời <strong style={{ color: 'var(--text)' }}>sai</strong> sẽ lùi{' '}
          <strong style={{ color: 'var(--text)' }}>2 bậc</strong> (thấp nhất Cấp 1) để gặp lại sớm hơn.
        </p>

        <div className="gn-level-list">
          {levels.map((lv, idx) => {
            const cardCount = counts?.[idx]
            return (
              <div key={lv.level} className={`tile tile-${lv.tile} gn-level-row`}>
                <span className={`gn-level-dot lv-${lv.level}`}>
                  Cấp {lv.level}
                </span>
                <div className="grow stack" style={{ gap: 4 }}>
                  <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <strong className="display" style={{ fontSize: '1rem' }}>
                      {lv.title}
                    </strong>
                    <span className="gn-level-wait">
                      <img src={iconSrc('clock')} width={14} height={14} alt="" draggable={false} />
                      <span>Ôn sau {lv.waitLabel}</span>
                    </span>
                  </div>
                  <p className="small gn-level-desc" style={{ margin: 0 }}>
                    {lv.description}
                  </p>
                  {typeof cardCount === 'number' && (
                    <span className="caption gn-level-count">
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
