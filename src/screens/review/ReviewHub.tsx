import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { Mascot } from '../../core/Mascot'
import { db } from '../../core/db'
import { dueQueue, untilText } from '../../core/srs'
import GoldenCard from '../golden/GoldenCard'
import LevelChart from '../golden/LevelChart'
import { cardFallbackEmoji, getUpcomingCards } from './reviewHelpers'
import './review.css'

const base = import.meta.env.BASE_URL
const iconSrc = (name: string) => `${base}icons/${name}.png`
const stickerSrc = (name: string) => `${base}stickers/${name}.png`

function CafeGameArt() {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true">
      {/* Bright pastel café backdrop */}
      <rect x="2" y="2" width="52" height="52" rx="14" fill="#fff4cf" stroke="#33261f" strokeWidth="2.2" />
      {/* Striped warm awning */}
      <rect x="4" y="6" width="48" height="10" rx="4" fill="#ffffff" stroke="#33261f" strokeWidth="1.6" />
      <rect x="8" y="6" width="8" height="10" fill="#f7b59a" />
      <rect x="24" y="6" width="8" height="10" fill="#f7b59a" />
      <rect x="40" y="6" width="8" height="10" fill="#f7b59a" />
      {/* Wooden counter */}
      <rect x="4" y="42" width="48" height="10" rx="3" fill="#e6b88a" stroke="#33261f" strokeWidth="1.6" />
      {/* Steaming coffee cup */}
      <rect x="17" y="24" width="18" height="18" rx="5" fill="#ffffff" stroke="#33261f" strokeWidth="2" />
      <path d="M35,28 C41,28 41,36 35,36" fill="none" stroke="#33261f" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="20" y="27" width="12" height="4" rx="2" fill="#d97742" />
      {/* Steam puffs */}
      <circle cx="23" cy="19" r="2.2" fill="#f6c744" />
      <circle cx="29" cy="17" r="2.2" fill="#f6c744" />
    </svg>
  )
}

function HarborGameArt() {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true">
      {/* Sunny pastel harbor sky */}
      <rect x="2" y="2" width="52" height="52" rx="14" fill="#e2f1fb" stroke="#33261f" strokeWidth="2.2" />
      {/* Warm sun & lantern */}
      <circle cx="42" cy="14" r="6" fill="#f6c744" stroke="#33261f" strokeWidth="1.6" />
      <circle cx="15" cy="15" r="4" fill="#ffffff" />
      <circle cx="20" cy="16" r="3" fill="#ffffff" />
      {/* Bright blue waves */}
      <path d="M2,33 Q14,28 28,33 T54,33 L54,54 L2,54 Z" fill="#9fd3ec" stroke="#33261f" strokeWidth="1.6" />
      <path d="M2,42 Q14,38 28,42 T54,42 L54,54 L2,54 Z" fill="#5fb4df" />
      {/* Message bottle + golden fish */}
      <rect x="11" y="32" width="11" height="7" rx="3" fill="#fffaf0" stroke="#33261f" strokeWidth="1.6" transform="rotate(-12 16 35)" />
      <ellipse cx="37" cy="43" rx="7" ry="4.5" fill="#f6c744" stroke="#33261f" strokeWidth="1.6" />
      <polygon points="44,43 50,39 50,47" fill="#f08a24" stroke="#33261f" strokeWidth="1.4" />
      <circle cx="34.5" cy="42.5" r="1.2" fill="#33261f" />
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
    <main className="page stack" style={{ gap: 18 }}>
      <header className="rev-head">
        <div className="rev-head-copy">
          <span className="label">NHỊP NHỚ TỐI ƯU</span>
          <h1>Ôn vàng</h1>
          <p className="rev-head-sub">
            Ôn đúng lúc sắp quên để biến trí nhớ ngắn hạn thành phản xạ tự nhiên.
          </p>
        </div>
        <img
          className="sticker rev-head-sticker"
          src={stickerSrc('pet')}
          width={68}
          height={68}
          alt=""
          draggable={false}
        />
      </header>

      <GoldenCard cards={allCards} hideAction />

      <button
        type="button"
        className="btn primary block rev-primary-cta"
        disabled={dueCount === 0}
        onClick={() => navigate('/learn/review')}
      >
        Ôn ngay ({dueCount} thẻ)
      </button>

      <LevelChart cards={allCards} showFilter title="Thang trí nhớ 5 cấp" />

      <section className="stack" style={{ gap: 12 }} aria-label="Trò chơi ôn từ">
        <div className="rev-section-head">
          <div>
            <span className="label">ARCADE PHẢN XẠ</span>
            <h2>Trò chơi ôn từ</h2>
          </div>
          <img src={iconSrc('game')} width={24} height={24} alt="" draggable={false} />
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
                <span className="rev-game-pill">
                  <img src={iconSrc('play')} width={14} height={14} alt="" draggable={false} />
                  <span>Chơi ngay →</span>
                </span>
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
                <span className="rev-game-pill">
                  <img src={iconSrc('play')} width={14} height={14} alt="" draggable={false} />
                  <span>Chơi ngay →</span>
                </span>
              </div>
            </div>
          </button>
        </div>
      </section>

      <section className="stack" style={{ gap: 12 }} aria-label="Thẻ sắp đến hạn ôn">
        <div className="rev-section-head">
          <div>
            <span className="label">LỊCH ÔN SẮP TỚI</span>
            <h2>Sắp đến hạn</h2>
          </div>
          <span className="tag">
            {upcoming.length > 0 ? `${upcoming.length} thẻ gần nhất` : 'Chưa có lịch chờ'}
          </span>
        </div>

        {upcoming.length === 0 ? (
          <div className="card rev-empty-upcoming">
            <Mascot
              mood="empty"
              size={64}
              line={
                dueCount > 0
                  ? 'Tất cả thẻ đều đã đến hạn ôn ngay rồi, vào chiến thôi!'
                  : 'Học thêm vài từ hoặc câu để lên lịch ôn vàng tự động nhé.'
              }
            />
          </div>
        ) : (
          <div className="rev-upcoming-list">
            {upcoming.map(card => (
              <div key={card.id} className="rev-upcoming-row">
                <span className="rev-upcoming-emoji" aria-hidden="true">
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
