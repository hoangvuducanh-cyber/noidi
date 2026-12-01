import { useMemo, useState } from 'react'
import type { Card } from '../../core/types'
import './golden.css'
import LevelInfoSheet from './LevelInfoSheet'
import {
  type CardKindFilter,
  computeBarHeights,
  filterCardsByKind,
  getCountsPair,
} from './goldenHelpers'

const FILTER_OPTIONS: ReadonlyArray<{ id: CardKindFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'word', label: 'Từ' },
  { id: 'sentence', label: 'Câu' },
]

// Rising staircase ceiling & floor so the 5 bars visibly ascend left -> right
const STAIR_FLOOR = [18, 28, 38, 48, 58] as const

export interface LevelChartProps {
  cards: Card[]
  previousCards?: Card[]
  title?: string
  showFilter?: boolean
  caption?: string
}

export default function LevelChart({
  cards,
  previousCards,
  title = 'Cấp độ ghi nhớ',
  showFilter = false,
  caption = 'Cấp càng cao càng nhớ lâu',
}: LevelChartProps) {
  const [filter, setFilter] = useState<CardKindFilter>('all')
  const [infoOpen, setInfoOpen] = useState(false)

  const filteredCards = useMemo(
    () => (showFilter ? filterCardsByKind(cards, filter) : cards),
    [cards, filter, showFilter],
  )
  const filteredPrev = useMemo(
    () => (previousCards ? (showFilter ? filterCardsByKind(previousCards, filter) : previousCards) : undefined),
    [previousCards, filter, showFilter],
  )

  const { counts, previousCounts } = useMemo(
    () => getCountsPair(filteredCards, filteredPrev),
    [filteredCards, filteredPrev],
  )

  const { currentPct, previousPct, deltas } = useMemo(
    () => computeBarHeights(counts, previousCounts),
    [counts, previousCounts],
  )

  const totalLearned = useMemo(() => counts.reduce((sum, n) => sum + n, 0), [counts])

  return (
    <>
      <section className="card gn-chart-card" aria-label={title}>
        <div className="gn-chart-head">
          <div className="stack" style={{ gap: 2 }}>
            <h3 className="gn-chart-title">{title}</h3>
            <span className="caption">
              {previousCards ? `${totalLearned} thẻ vừa ôn` : `${totalLearned} thẻ đang theo dõi`}
            </span>
          </div>
          <button
            type="button"
            className="gn-info-pill"
            aria-label="Xem giải thích 5 cấp độ ghi nhớ"
            onClick={() => setInfoOpen(true)}
          >
            ⓘ Chi tiết
          </button>
        </div>

        {showFilter && (
          <div className="gn-filter-row" role="group" aria-label="Lọc loại thẻ">
            {FILTER_OPTIONS.map(opt => {
              const active = filter === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip gn-filter-chip ${active ? 'on' : ''}`}
                  aria-pressed={active}
                  onClick={() => setFilter(opt.id)}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        )}

        <button
          type="button"
          className="gn-chart-trigger"
          aria-label="Mở bảng giải thích 5 cấp độ thời điểm vàng"
          onClick={() => setInfoOpen(true)}
        >
          {previousPct && (
            <div className="gn-legend" aria-hidden>
              <span className="gn-legend-item">
                <i className="gn-legend-swatch before" /> Trước ôn
              </span>
              <span className="gn-legend-item">
                <i className="gn-legend-swatch after" /> Sau ôn
              </span>
            </div>
          )}

          <div className="gn-bars">
            {counts.map((count, i) => {
              const lv = i + 1
              const delta = deltas ? deltas[i] : 0
              const prevHeight = previousPct ? previousPct[i] : null
              const prevCount = previousCounts ? previousCounts[i] : null
              const floor = STAIR_FLOOR[i]
              const displayPct =
                count === 0
                  ? floor
                  : Math.min(100, Math.round(floor + ((100 - floor) * currentPct[i]) / 100))

              return (
                <div key={lv} className="gn-bar-col">
                  <div className="gn-bar-num-wrap">
                    {deltas && delta !== 0 && (
                      <span className={`gn-bar-delta ${delta > 0 ? 'up' : 'down'}`}>
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                    )}
                    <span className={`gn-bar-count display${count === 0 ? ' empty' : ''}`}>
                      {count}
                    </span>
                  </div>

                  <div className="gn-bar-track">
                    {prevHeight !== null && (
                      <div
                        className="gn-bar-prev"
                        style={{
                          height: `${prevCount === 0 ? Math.round(floor * 0.72) : Math.min(100, Math.round(floor + ((100 - floor) * prevHeight) / 100))}%`,
                          opacity: prevCount === 0 ? 0.35 : 0.85,
                        }}
                      />
                    )}
                    <div
                      className={`gn-bar-fill lv-${lv} ${prevHeight !== null ? 'paired' : ''} ${count === 0 ? 'zero' : ''}`}
                      style={{ height: `${displayPct}%` }}
                    >
                      <span className="gn-bar-step-dot" aria-hidden />
                    </div>
                  </div>

                  <span className="gn-bar-label">Cấp {lv}</span>
                </div>
              )
            })}
          </div>

          <div className="gn-chart-foot">
            <span className="gn-chart-caption">{caption}</span>
            <span className="caption">Chạm để xem lịch →</span>
          </div>
        </button>
      </section>

      {infoOpen && <LevelInfoSheet counts={counts} onClose={() => setInfoOpen(false)} />}
    </>
  )
}
