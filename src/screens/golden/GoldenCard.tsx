import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mascotSrc } from '../../core/Mascot'
import type { Card } from '../../core/types'
import './golden.css'
import { formatNextGoldenLine, getGoldenState } from './goldenHelpers'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

export interface GoldenCardProps {
  cards: Card[]
  scopeLabel?: string
  onReview?: () => void
  hideAction?: boolean
}

export default function GoldenCard({
  cards,
  scopeLabel,
  onReview,
  hideAction = false,
}: GoldenCardProps) {
  const navigate = useNavigate()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const state = useMemo(() => getGoldenState(cards, now), [cards, now])

  function handleReview() {
    if (onReview) onReview()
    else navigate('/learn/review')
  }

  return (
    <section
      className={`gn-card ${state.status}`}
      aria-label="Thời điểm vàng ôn tập"
      aria-live="polite"
    >
      <div className="gn-card-top">
        <div className="gn-clock-badge" aria-hidden="true">
          <img
            src={iconSrc('clock')}
            className="gn-clock-ico"
            width={32}
            height={32}
            alt=""
            draggable={false}
          />
          <img
            src={mascotSrc('star')}
            className="gn-clock-star"
            width={24}
            height={24}
            alt=""
            draggable={false}
          />
        </div>

        <div className="gn-card-copy">
          <span className="gn-card-kicker">
            THỜI ĐIỂM VÀNG{scopeLabel ? ` · ${scopeLabel.toUpperCase()}` : ''}
          </span>

          {state.status === 'due' && (
            <>
              <h2 className="gn-card-title">
                <span className="gn-card-num">{state.count}</span> thẻ đang ở độ nhớ vàng
              </h2>
              <p className="gn-card-sub">
                Ôn đúng lúc sắp quên giúp chốt trí nhớ dài hạn nhanh nhất.
              </p>
            </>
          )}

          {state.status === 'upcoming' && (
            <>
              <h2 className="gn-card-title">
                {formatNextGoldenLine(state.at, state.count, now)}
              </h2>
              <p className="gn-card-sub">
                Não đang ghi nhớ rất tốt — quay lại đúng giờ vàng để giữ chuỗi nhớ nhé!
              </p>
            </>
          )}

          {state.status === 'empty' && (
            <>
              <h2 className="gn-card-title">Học vài từ để mở lịch ôn vàng</h2>
              <p className="gn-card-sub">
                Học xong thẻ đầu tiên, hệ thống sẽ tự hẹn đúng thời điểm vàng cho bạn.
              </p>
            </>
          )}
        </div>
      </div>

      {state.status === 'due' && !hideAction && (
        <button
          type="button"
          className="btn primary block gn-review-btn"
          onClick={handleReview}
        >
          Ôn ngay ({state.count} thẻ) →
        </button>
      )}
    </section>
  )
}
