import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
import { Mascot, mascotSrc } from '../../core/Mascot'
import type { SituationMeta } from '../../core/types'
import HeroScene from '../home/HeroScene'
import { categoryTile } from '../learn/categories'
import { getTopicOfTheDay } from './topics'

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
      <section className="dusk-banner">
        <HeroScene variant="cafe" />
        <div className="dusk-banner-content">
          <div className="dusk-banner-top">
            <div className="grow">
              <h1 className="dusk-banner-title">Nói chuyện</h1>
              <p className="dusk-banner-sub">
                Nhập vai tình huống thật hoặc tán gẫu tự do với Mướp &amp; Cún.
              </p>
            </div>
            <span className="dusk-glass-pill">🎙️ AI Roleplay</span>
          </div>
          <div className="dusk-tip-row">
            <span className="dusk-muop-avatar">
              <img src={mascotSrc('cat')} alt="" draggable={false} />
            </span>
            <span className="dusk-glass-bubble">
              Đừng ngại sai! Cứ nói tự nhiên, Mướp sửa cho như Tây 😼
            </span>
          </div>
        </div>
      </section>

      <section className="stack">
        <div className="tile tile-lav free-topic-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="talk-pill-tag">☀️ Chủ đề hôm nay</span>
            <span className="talk-pill-tag">+20 XP</span>
          </div>
          <div className="free-topic-title">{todayTopic.vi}</div>
          <p className="free-topic-goal">{todayTopic.goal}</p>
          <button
            type="button"
            className="btn speak block"
            onClick={() => navigate('/talk/free')}
          >
            🎙️ Bắt đầu nói tự do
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
                  <div className="row" style={{ marginTop: 4, gap: 6 }}>
                    <span className={`talk-lvl lvl-${s.level}`}>{s.level}</span>
                    <span className="talk-pill-tag">{s.count} câu mẫu</span>
                  </div>
                </div>
                <span style={{ fontSize: 20, opacity: 0.65 }} aria-hidden>›</span>
              </button>
            )
          })}
        </div>
      </section>
    </main>
  )
}
