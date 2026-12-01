import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
import { Mascot } from '../../core/Mascot'
import type { SituationMeta } from '../../core/types'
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
    <main className="page stack" style={{ gap: 20 }}>
      <div>
        <h1 style={{ margin: 0 }}>Nói chuyện 🎙️</h1>
        <p className="muted small" style={{ margin: '2px 0 0' }}>
          Nhập vai tình huống thật hoặc tán gẫu tự do với Mướp &amp; Cún.
        </p>
      </div>

      <section className="stack">
        <div className="card free-topic-card stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="tag" style={{ background: 'var(--surface)', color: 'var(--text)' }}>
              ☀️ Chủ đề hôm nay
            </span>
            <span className="tag" style={{ background: 'var(--surface)', color: 'var(--accent)' }}>
              +20 XP
            </span>
          </div>
          <Mascot
            mood="hello"
            size={60}
            line="Đừng ngại sai! Cứ nói tự nhiên, Mướp sửa cho như Tây 😼"
          />
          <div className="big">{todayTopic.vi}</div>
          <p className="muted small" style={{ margin: 0 }}>{todayTopic.goal}</p>
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate('/talk/free')}
          >
            🎙️ Bắt đầu nói tự do
          </button>
        </div>
      </section>

      <section className="stack">
        <h2>🎭 Nhập vai theo tình huống</h2>
        {loading && <div className="card muted">Đang tải các tình huống…</div>}
        {error && <div className="card no">{error}</div>}
        {!loading && !error && situations.length === 0 && (
          <div className="card stack" style={{ alignItems: 'center', padding: 24 }}>
            <Mascot mood="empty" size={76} />
          </div>
        )}
        <div className="stack">
          {situations.map(s => (
            <button
              key={s.id}
              type="button"
              className="card situation-card"
              onClick={() => navigate(`/talk/${s.id}`)}
            >
              <span className="situation-emoji" aria-hidden>{s.emoji}</span>
              <div className="grow">
                <div className="display" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                  {s.titleVi}
                </div>
                <div className="muted small">{s.title}</div>
                <div className="row" style={{ marginTop: 6 }}>
                  <span className={`talk-lvl lvl-${s.level}`}>{s.level}</span>
                  <span className="tag">{s.count} câu mẫu</span>
                </div>
              </div>
              <span className="muted" style={{ fontSize: 22 }} aria-hidden>›</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
