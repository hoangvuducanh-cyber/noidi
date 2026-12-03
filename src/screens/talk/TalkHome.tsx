import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
import { Mascot, mascotSrc } from '../../core/Mascot'
import type { SituationMeta } from '../../core/types'
import { categoryTile } from '../learn/categories'
import { getTopicOfTheDay } from './topics'

const base = import.meta.env.BASE_URL
const iconSrc = (name: string) => `${base}icons/${name}.png`
const stickerSrc = (name: string) => `${base}stickers/${name}.png`
const IT_CATEGORIES = new Set(['it-work', 'it-school', 'it-friends'])

export default function TalkHome() {
  const navigate = useNavigate()
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const todayTopic = getTopicOfTheDay()

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(data => {
        if (!active) return
        setSituations(data.situations ?? [])
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tải được danh sách tình huống')
        setLoading(false)
      })
    return () => { active = false }
  }, [])

  return (
    <main className="page stack" style={{ gap: 18 }}>
      <section className="mc-hero" aria-label="Nói chuyện thực chiến">
        <div className="mc-hero-blob" aria-hidden="true" />
        <div className="mc-hero-top">
          <div className="mc-hero-copy">
            <span className="label">HỘI THOẠI THỰC CHIẾN</span>
            <h1 className="mc-hero-title">Nói chuyện</h1>
            <p className="mc-hero-sub">
              Nhập vai tình huống thật hoặc tán gẫu tự do cùng Sư phụ Hạc.
            </p>
            <div className="mc-hero-pills">
              <span className="mc-hero-pill">
                <img src={iconSrc('mic')} width={15} height={15} alt="" draggable={false} />
                <span>AI Roleplay</span>
              </span>
            </div>
          </div>
          <div className="mc-hero-art" aria-hidden="true">
            <img
              className="sticker mc-hero-sticker"
              src={mascotSrc('dog-full')}
              width={96}
              height={96}
              alt=""
              draggable={false}
            />
          </div>
        </div>

        <div className="mc-tip-row">
          <span className="mc-tip-avatar">
            <img src={stickerSrc('master-teach')} alt="" draggable={false} />
          </span>
          <span className="mc-tip-bubble">
            Đừng ngại vấp! Cứ mở mic nói tự nhiên, Sư phụ Hạc sửa lại câu chuẩn bản xứ ngay!
          </span>
        </div>
      </section>

      <section className="stack">
        <div className="tile tile-gold free-topic-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="talk-pill-tag">
              <img src={iconSrc('sparkle')} width={14} height={14} alt="" draggable={false} />
              <span>Chủ đề hôm nay</span>
            </span>
            <span className="talk-pill-tag">+20 XP</span>
          </div>
          <div className="free-topic-title">{todayTopic.vi}</div>
          <p className="free-topic-goal">{todayTopic.goal}</p>
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate('/talk/free')}
          >
            <img src={iconSrc('mic')} width={20} height={20} alt="" draggable={false} />
            <span>Bắt đầu nói tự do →</span>
          </button>
        </div>
      </section>

      <section className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Nhập vai theo tình huống</h2>
          {situations.length > 0 && (
            <span className="caption">{situations.length} tình huống</span>
          )}
        </div>
        {loading && <div className="card muted">Đang tải các tình huống…</div>}
        {error && <div className="card no">{error}</div>}
        {!loading && !error && situations.length === 0 && (
          <div className="card stack" style={{ alignItems: 'center', padding: 24 }}>
            <Mascot mood="empty" size={76} />
          </div>
        )}
        <div className="stack" style={{ gap: 10 }}>
          {situations.map(s => {
            const tile = categoryTile(s.category)
            const isIt = IT_CATEGORIES.has(s.category)
            return (
              <button
                key={s.id}
                type="button"
                className={`tile tile-${tile} situation-card`}
                onClick={() => navigate(`/talk/${s.id}`)}
              >
                <span className="situation-emoji" aria-hidden>{s.emoji}</span>
                <div className="grow stack" style={{ gap: 2 }}>
                  <div className="situation-title">{s.titleVi}</div>
                  <div className="situation-sub">{s.title}</div>
                  <div className="row" style={{ marginTop: 4, gap: 6, flexWrap: 'wrap' }}>
                    {isIt && <span className="talk-it-pill">IT</span>}
                    <span className={`talk-lvl lvl-${s.level}`}>{s.level}</span>
                    <span className="talk-pill-tag">{s.count} câu mẫu</span>
                  </div>
                </div>
                <span style={{ fontSize: 20, opacity: 0.65, fontWeight: 900 }} aria-hidden>›</span>
              </button>
            )
          })}
        </div>
      </section>
    </main>
  )
}
