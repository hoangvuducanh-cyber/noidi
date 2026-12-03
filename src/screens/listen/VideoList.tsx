import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadVideoIndex } from '../../core/content'
import { Mascot, mascotSrc } from '../../core/Mascot'
import type { VideoIndex } from '../../core/types'
import { categoryTile } from '../learn/categories'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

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
  'it-work': '🧑‍💻 IT · Sếp & team',
  'it-school': '🎓 IT · Thầy cô & lớp',
  'it-friends': '🌏 IT · Bạn quốc tế',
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
    <main className="page stack" style={{ gap: 18 }}>
      <section className="mc-hero" aria-label="Luyện nghe và nhại">
        <div className="mc-hero-blob" aria-hidden="true" />
        <div className="mc-hero-top">
          <div className="mc-hero-copy">
            <span className="label">LUYỆN TAI &amp; NGỮ ĐIỆU</span>
            <h1 className="mc-hero-title">Nghe &amp; Nhại</h1>
            <p className="mc-hero-sub">
              Xem video bản xứ, chép chính tả và nói theo từng câu.
            </p>
            {videos.length > 0 && (
              <div className="mc-hero-pills">
                <span className="mc-hero-pill">
                  <img src={iconSrc('play')} width={15} height={15} alt="" draggable={false} />
                  <span>{videos.length} video</span>
                </span>
              </div>
            )}
          </div>
          <div className="mc-hero-art" aria-hidden="true">
            <img
              className="sticker mc-hero-sticker"
              src={mascotSrc('cat')}
              width={92}
              height={92}
              alt=""
              draggable={false}
            />
            <img
              className="sticker mc-hero-sticker-sm"
              src={mascotSrc('headphone')}
              width={48}
              height={48}
              alt=""
              draggable={false}
            />
          </div>
        </div>

        <div className="mc-tip-row">
          <span className="mc-tip-avatar">
            <img src={mascotSrc('headphone')} alt="" draggable={false} />
          </span>
          <span className="mc-tip-bubble">
            Đeo tai nghe lên! Nghe người bản xứ nói rồi chép và nhại từng câu nha!
          </span>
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
            Tất cả ({videos.length})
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
              className="video-card"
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
                  <span className={`video-cat-tag tile-${tile}`}>{categoryLabel(v.category)}</span>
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
