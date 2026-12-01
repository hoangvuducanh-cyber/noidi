import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadVideoIndex } from '../../core/content'
import type { VideoIndex } from '../../core/types'

const CATEGORY_LABELS: Record<string, string> = {
  food: 'Ăn uống',
  daily: 'Hằng ngày',
  social: 'Giao tiếp',
  travel: 'Du lịch',
  work: 'Công việc',
  shopping: 'Mua sắm',
  interview: 'Phỏng vấn',
  health: 'Sức khỏe',
  online: 'Trực tuyến',
}

function categoryLabel(cat: string): string {
  return CATEGORY_LABELS[cat] ?? cat
}

export default function VideoList() {
  const navigate = useNavigate()
  const [videos, setVideos] = useState<VideoIndex['videos']>([])
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    loadVideoIndex()
      .then(data => {
        if (!active) return
        setVideos(data.videos ?? [])
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tải được danh sách video')
        setLoading(false)
      })
    return () => { active = false }
  }, [])

  const categories = useMemo(() => {
    const unique = Array.from(new Set(videos.map(v => v.category).filter(Boolean)))
    return unique
  }, [videos])

  const filtered = useMemo(
    () => (category === 'all' ? videos : videos.filter(v => v.category === category)),
    [videos, category],
  )

  return (
    <main className="page stack">
      <div>
        <h1>Nghe</h1>
        <p className="muted small">Xem video thực tế, chép chính tả và nói theo từng câu.</p>
      </div>

      {categories.length > 0 && (
        <div className="listen-chips" role="tablist" aria-label="Chủ đề video">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`chip${category === 'all' ? ' on' : ''}`}
            onClick={() => setCategory('all')}
          >
            Tất cả
          </button>
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={`chip${category === cat ? ' on' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {categoryLabel(cat)}
            </button>
          ))}
        </div>
      )}

      {loading && <div className="card muted">Đang tải danh sách video…</div>}
      {error && <div className="card no">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="card stack">
          <strong>Chưa có video nào trong mục này</strong>
          <p className="muted small">Hãy chạy <code>node scripts/videos.mjs</code> để tải thêm video có phụ đề tiếng Anh.</p>
        </div>
      )}

      <div className="stack">
        {filtered.map(v => (
          <button
            key={v.id}
            type="button"
            className="card video-card"
            onClick={() => navigate(`/listen/${v.id}`)}
          >
            <div className="video-thumb-wrap">
              <img
                className="video-thumb"
                src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`}
                alt={v.title}
                loading="lazy"
              />
              <span className="video-level-badge">{v.level}</span>
            </div>
            <div className="video-card-body">
              <div className="video-card-title">{v.title}</div>
              <div className="row">
                <span className="tag">{categoryLabel(v.category)}</span>
                <span className="tag">{v.level}</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </main>
  )
}
