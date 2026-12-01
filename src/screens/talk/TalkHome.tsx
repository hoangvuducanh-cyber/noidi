import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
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
        <h1>Nói</h1>
        <p className="muted small">Nhập vai tình huống thật hoặc trò chuyện tự do với AI.</p>
      </div>

      <section className="stack">
        <h2>Nói tự do</h2>
        <div className="card free-topic-card stack">
          <div className="row">
            <span className="tag">Chủ đề hôm nay</span>
          </div>
          <div className="big">{todayTopic.vi}</div>
          <p className="muted small">{todayTopic.goal}</p>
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
        <h2>Nhập vai</h2>
        {loading && <div className="card muted">Đang tải các tình huống…</div>}
        {error && <div className="card no">{error}</div>}
        {!loading && !error && situations.length === 0 && (
          <div className="card muted">Chưa có tình huống nhập vai nào.</div>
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
                <div style={{ fontWeight: 700 }}>{s.titleVi}</div>
                <div className="muted small">{s.title}</div>
                <div className="row" style={{ marginTop: 6 }}>
                  <span className="tag">{s.level}</span>
                  <span className="tag">{s.count} câu mẫu</span>
                </div>
              </div>
              <span className="muted" aria-hidden>›</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
