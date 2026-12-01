import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db } from '../../core/db'
import { dueQueue, untilText } from '../../core/srs'
import GoldenCard from '../golden/GoldenCard'
import LevelChart from '../golden/LevelChart'
import { cardFallbackEmoji, getUpcomingCards } from './reviewHelpers'
import './review.css'

function CafeGameArt() {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true">
      {/* Twilight café backdrop */}
      <rect x="2" y="2" width="52" height="52" rx="10" fill="#1e2f49" />
      {/* Striped café awning */}
      <rect x="4" y="6" width="48" height="10" rx="3" fill="#fef3c7" />
      <rect x="8" y="6" width="8" height="10" fill="#ea580c" />
      <rect x="24" y="6" width="8" height="10" fill="#ea580c" />
      <rect x="40" y="6" width="8" height="10" fill="#ea580c" />
      {/* Counter */}
      <rect x="4" y="42" width="48" height="10" rx="2" fill="#7c2d12" />
      {/* Steaming coffee cup */}
      <rect x="18" y="24" width="18" height="18" rx="4" fill="#fff7ed" />
      <path d="M36,28 C41,28 41,36 36,36" fill="none" stroke="#fff7ed" strokeWidth="3" />
      <rect x="20" y="26" width="14" height="4" rx="2" fill="#c2410c" />
      {/* Pixel steam */}
      <rect x="22" y="18" width="3" height="4" rx="1" fill="#fde68a" />
      <rect x="28" y="16" width="3" height="5" rx="1" fill="#fde68a" />
      {/* Speed star */}
      <circle cx="45" cy="24" r="3" fill="#fbbf24" />
    </svg>
  )
}

function HarborGameArt() {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true">
      {/* Night harbor sky */}
      <rect x="2" y="2" width="52" height="52" rx="10" fill="#12293d" />
      {/* Stars & glowing lantern */}
      <circle cx="12" cy="11" r="1.5" fill="#fef3c7" />
      <circle cx="44" cy="12" r="1.5" fill="#bae6fd" />
      <line x1="28" y1="4" x2="28" y2="11" stroke="#94a3b8" strokeWidth="1.5" />
      <circle cx="28" cy="16" r="8" fill="#fbbf24" opacity="0.24" />
      <rect x="24" y="11" width="8" height="10" rx="4" fill="#fbbf24" />
      {/* Water waves */}
      <path d="M2,34 Q14,29 28,34 T54,34 L54,54 L2,54 Z" fill="#0284c7" />
      <path d="M2,42 Q14,38 28,42 T54,42 L54,54 L2,54 Z" fill="#0c4a6e" />
      {/* Message bottle + golden fish */}
      <rect x="12" y="33" width="10" height="6" rx="2" fill="#e0f2fe" transform="rotate(-14 17 36)" />
      <ellipse cx="38" cy="43" rx="7" ry="4" fill="#fbbf24" />
      <polygon points="44,43 50,39 50,47" fill="#f59e0b" />
      <circle cx="35" cy="42.5" r="1" fill="#181d27" />
    </svg>
  )
}

export default function ReviewHub() {
  const navigate = useNavigate()
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const allCards = useMemo(() => cards ?? [], [cards])
  const dueCount = useMemo(() => dueQueue(allCards, now).length, [allCards, now])
  const upcoming = useMemo(() => getUpcomingCards(allCards, now, 10), [allCards, now])

  return (
    <main className="page stack" style={{ gap: 16 }}>
      <header className="rev-head">
        <h1>Ôn thời điểm vàng ⏰</h1>
        <p className="caption" style={{ margin: 0 }}>
          Ôn đúng lúc sắp quên để biến trí nhớ ngắn hạn thành phản xạ tự nhiên.
        </p>
      </header>

      <GoldenCard cards={allCards} hideAction />

      <button
        type="button"
        className="btn sun block rev-primary-cta"
        disabled={dueCount === 0}
        onClick={() => navigate('/learn/review')}
      >
        Ôn ngay ({dueCount} thẻ)
      </button>

      <LevelChart cards={allCards} showFilter title="Thang trí nhớ 5 cấp" />

      <section className="stack" style={{ gap: 10 }} aria-label="Trò chơi ôn từ">
        <div className="rev-section-head">
          <h2>Trò chơi ôn từ</h2>
          <span className="caption">Arcade phản xạ</span>
        </div>

        <div className="rev-games">
          <button
            type="button"
            className="tile tile-peach rev-game-card"
            onClick={() => navigate('/review/game/cafe')}
          >
            <span className="rev-game-art">
              <CafeGameArt />
            </span>
            <div className="rev-game-body">
              <h3 className="rev-game-title">Quán cà phê giờ cao điểm</h3>
              <p className="rev-game-desc">
                Phản xạ nhanh: chạm đúng ly từ trước khi khách tới quầy
              </p>
              <div className="rev-game-foot">
                <span className="rev-game-pill">☕ Chơi ngay →</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            className="tile tile-sky rev-game-card"
            onClick={() => navigate('/review/game/harbor')}
          >
            <span className="rev-game-art">
              <HarborGameArt />
            </span>
            <div className="rev-game-body">
              <h3 className="rev-game-title">Câu đèn ở bến cảng</h3>
              <p className="rev-game-desc">
                Nghe câu, câu đúng chai từ, nói to để bắt cá vàng
              </p>
              <div className="rev-game-foot">
                <span className="rev-game-pill">🎣 Chơi ngay →</span>
              </div>
            </div>
          </button>
        </div>
      </section>

      <section className="stack" style={{ gap: 10 }} aria-label="Thẻ sắp đến hạn ôn">
        <div className="rev-section-head">
          <h2>Sắp đến hạn</h2>
          <span className="caption">
            {upcoming.length > 0 ? `${upcoming.length} thẻ gần nhất` : 'Chưa có lịch chờ'}
          </span>
        </div>

        {upcoming.length === 0 ? (
          <div className="card rev-empty-upcoming">
            <span style={{ fontSize: 28 }} aria-hidden>🌙</span>
            <strong className="small">
              {dueCount > 0
                ? 'Tất cả thẻ của bạn đều đã đến hạn ôn ngay rồi!'
                : 'Học thêm vài từ hoặc câu để lên lịch ôn tự động nhé.'}
            </strong>
          </div>
        ) : (
          <div className="rev-upcoming-list">
            {upcoming.map(card => (
              <div key={card.id} className="rev-upcoming-row">
                <span className="rev-upcoming-emoji" aria-hidden>
                  {cardFallbackEmoji(card)}
                </span>
                <div className="rev-upcoming-copy">
                  <span className="rev-upcoming-en">{card.en}</span>
                  <span className="rev-upcoming-vi">{card.vi}</span>
                </div>
                <div className="rev-upcoming-meta">
                  <span className="tag">Cấp {card.level}</span>
                  <span className="rev-upcoming-time">{untilText(card.due, now)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
