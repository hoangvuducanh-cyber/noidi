import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadVideoIndex } from '../../core/content'
import { Mascot, mascotSrc } from '../../core/Mascot'
import type { VideoIndex } from '../../core/types'
import HeroScene from '../home/HeroScene'
import { categoryTile } from '../learn/categories'

const CATEGORY_LABELS: Record<string, string> = {
  food: '🍜 Ăn uống',
  daily: '☀️ Hằng ngày',
  social: '👋 Giao tiếp',
  travel: '✈️ Du lịch',
  work: '💼 Công việc',
  shopping: '🛍️ Mua sắm',
  interview: '🎯 Phỏng vấn',
  health: '🩺 Sức khỏe',
  online: '💻 Trực tuyến',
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
    <main className="page stack" style={{ gap: 16 }}>
      <section className="dusk-banner">
        <HeroScene variant="market" />
        <div className="dusk-banner-content">
          <div className="dusk-banner-top">
            <div className="grow">
              <h1 className="dusk-banner-title">Nghe &amp; Nhại</h1>
              <p className="dusk-banner-sub">
                Xem video thực tế, chép chính tả và nói theo từng câu.
              </p>
            </div>
            {videos.length > 0 && (
              <span className="dusk-glass-pill">🎧 {videos.length} video</span>
            )}
          </div>
          <div className="dusk-tip-row">
            <span className="dusk-muop-avatar">
              <img src={mascotSrc('cat')} alt="" draggable={false} />
            </span>
            <span className="dusk-glass-bubble">
              Bật tai nghe lên! Nghe người bản xứ nói rồi chép và nhại theo nha 🎧
            </span>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <div className="listen-chips" role="tablist" aria-label="Chủ đề video">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`chip${category === 'all' ? ' on' : ''}`}
            onClick={() => setCategory('all')}
          >
            ✨ Tất cả ({videos.length})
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
        <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', padding: 24 }}>
          <Mascot mood="empty" size={76} />
          <strong>Chưa có video nào trong mục này</strong>
          <p className="muted small" style={{ margin: 0 }}>
            Hãy chạy <code>node scripts/videos.mjs</code> để tải thêm video có phụ đề tiếng Anh.
          </p>
        </div>
      )}

      <div className="stack" style={{ gap: 14 }}>
        {filtered.map(v => {
          const tile = categoryTile(v.category)
          return (
            <button
              key={v.id}
              type="button"
              className={`tile tile-${tile} video-card`}
              onClick={() => navigate(`/listen/${v.id}`)}
            >
              <div className="video-thumb-wrap">
                <img
                  className="video-thumb"
                  src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`}
                  alt={v.title}
                  loading="lazy"
                />
                <span className={`video-level-badge lvl-${v.level}`}>{v.level}</span>
                <span className="video-play-pill" aria-hidden>▶ Luyện ngay</span>
              </div>
              <div className="video-card-body">
                <div className="video-card-title">{v.title}</div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="video-cat-tag">{categoryLabel(v.category)}</span>
                  <span className="caption">Trình độ {v.level}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </main>
  )
}
