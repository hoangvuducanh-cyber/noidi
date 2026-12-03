import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadDeckIndex } from '../../core/content'
import { db } from '../../core/db'
import { mascotSrc } from '../../core/Mascot'
import type { SituationMeta } from '../../core/types'
import { CafePickerArt, HarborPickerArt, PostcardStamp } from './Art'
import CafeGame from './CafeGame'
import HarborGame from './HarborGame'
import {
  DEFAULT_FALLBACK_TOPIC,
  LEARNED_TOPIC_ID,
  extractLearnedTopicIds,
} from './pool'
import { getCafeBest, getSavedTopic, getStamps, saveTopic } from './storage'
import './games.css'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

const FEATURED_FALLBACK_IDS = [
  'cafe-order',
  'restaurant-order',
  'airport-checkin',
  'greetings-small-talk',
  'shopping-clothes',
  'hotel-checkin',
]

function GamePicker() {
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [showAllTopics, setShowAllTopics] = useState(false)
  const [selectedTopic, setSelectedTopic] = useState<string>(() => getSavedTopic() ?? '')

  const wordCards = useLiveQuery(
    async () => (await db.cards.toArray()).filter(c => c.kind === 'word'),
    [],
    [],
  )

  const learnedTopics = useMemo(() => extractLearnedTopicIds(wordCards), [wordCards])
  const learnedWordCount = useMemo(
    () => wordCards.filter(c => c.level > 0).length,
    [wordCards],
  )

  const cafeBest = useMemo(() => getCafeBest(), [])
  const stamps = useMemo(() => getStamps(), [])
  const stampIds = useMemo(() => Object.keys(stamps), [stamps])

  useEffect(() => {
    let alive = true
    void loadDeckIndex()
      .then(d => {
        if (alive) setSituations(d.situations)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  // Effective topic selection: user choice -> learned mix (if any) -> 'cafe-order'
  const activeTopic = selectedTopic || (learnedTopics.length > 0 ? LEARNED_TOPIC_ID : DEFAULT_FALLBACK_TOPIC)

  const selectTopic = (id: string) => {
    setSelectedTopic(id)
    saveTopic(id)
  }

  const orderedTopics = useMemo(() => {
    const byId = new Map(situations.map(s => [s.id, s]))
    const out: SituationMeta[] = []
    const added = new Set<string>()
    for (const id of [...learnedTopics, ...FEATURED_FALLBACK_IDS]) {
      const s = byId.get(id)
      if (s && !added.has(s.id)) {
        added.add(s.id)
        out.push(s)
      }
    }
    for (const s of situations) {
      if (!added.has(s.id)) {
        added.add(s.id)
        out.push(s)
      }
    }
    return out
  }, [situations, learnedTopics])

  const quickTopics = orderedTopics.slice(0, 8)
  const stampShowcase = useMemo(() => {
    const byId = new Map(situations.map(s => [s.id, s]))
    const out: { id: string; emoji: string; title: string; unlocked: boolean }[] = []
    const seen = new Set<string>()

    for (const id of stampIds) {
      const meta = byId.get(id)
      out.push({
        id,
        emoji: meta?.emoji ?? '📮',
        title: meta?.titleVi ?? id,
        unlocked: true,
      })
      seen.add(id)
    }

    for (const s of orderedTopics) {
      if (out.length >= Math.max(6, stampIds.length + 2)) break
      if (seen.has(s.id)) continue
      out.push({
        id: s.id,
        emoji: s.emoji,
        title: s.titleVi,
        unlocked: false,
      })
      seen.add(s.id)
    }
    return out
  }, [situations, orderedTopics, stampIds])

  const topicQuery = `?topic=${encodeURIComponent(activeTopic)}`
  const activeTopicLabel = useMemo(() => {
    if (activeTopic === LEARNED_TOPIC_ID) return `Từ đã học (${learnedWordCount} từ)`
    const found = situations.find(s => s.id === activeTopic)
    return found ? `${found.emoji} ${found.titleVi}` : '☕ Gọi cà phê'
  }, [activeTopic, learnedWordCount, situations])

  return (
    <main className="gm-page">
      <header className="gm-topbar">
        <Link to="/review" className="gm-back" aria-label="Về Ôn vàng">
          ←
        </Link>
        <div className="grow">
          <span className="label">ÔN TẬP PHẢN XẠ</span>
          <h1 style={{ margin: 0, fontSize: 22 }}>Phòng chơi từ vựng</h1>
        </div>
      </header>

      {/* Bright Daytime Arcade Hero */}
      <section className="mc-hero" aria-label="Phòng chơi từ vựng">
        <div className="mc-hero-blob" aria-hidden="true" />
        <div className="mc-hero-top">
          <div className="mc-hero-copy">
            <span className="label">VỪA CHƠI VỪA ÔN VÀNG</span>
            <h2 className="mc-hero-title">Luyện phản xạ cực cuốn</h2>
            <p className="mc-hero-sub">
              Mở quán cà phê nắng sớm hay ra bến cảng xanh câu chai chữ cùng Tiểu Vân &amp; Sư phụ Hạc.
            </p>
            <div className="mc-hero-pills">
              <span className="mc-hero-pill">
                <img src={iconSrc('game')} width={15} height={15} alt="" draggable={false} />
                <span>Đúng từ đến hạn tự cộng Ôn vàng</span>
              </span>
            </div>
          </div>
          <div className="mc-hero-art" aria-hidden="true">
            <img
              className="sticker mc-hero-sticker"
              src={mascotSrc('cat-full')}
              width={94}
              height={94}
              alt=""
              draggable={false}
            />
            <img
              className="sticker mc-hero-sticker-sm"
              src={mascotSrc('trophy')}
              width={44}
              height={44}
              alt=""
              draggable={false}
            />
          </div>
        </div>
      </section>

      {/* Topic Selector Tray */}
      <section className="tray gm-topic-tray" aria-label="Chọn bộ từ">
        <div className="gm-topic-head">
          <h3>Chọn bộ từ</h3>
          <span className="caption">{activeTopicLabel}</span>
        </div>

        <div className={showAllTopics ? 'gm-topic-grid' : 'gm-topic-chips'} role="radiogroup" aria-label="Bộ từ cho trò chơi">
          {learnedTopics.length > 0 && (
            <button
              type="button"
              role="radio"
              aria-checked={activeTopic === LEARNED_TOPIC_ID}
              className={`chip ${activeTopic === LEARNED_TOPIC_ID ? 'on' : ''}`}
              onClick={() => selectTopic(LEARNED_TOPIC_ID)}
            >
              ✨ Từ đã học ({learnedWordCount})
            </button>
          )}

          {(showAllTopics ? orderedTopics : quickTopics).map(topic => {
            const isSelected = activeTopic === topic.id
            const hasStamp = topic.id in stamps
            return (
              <button
                key={topic.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`chip ${isSelected ? 'on' : ''}`}
                onClick={() => selectTopic(topic.id)}
              >
                <span>{topic.emoji}</span>
                <span>{topic.titleVi}</span>
                {hasStamp && <span aria-label="Đã có tem">📮</span>}
              </button>
            )
          })}
        </div>

        {orderedTopics.length > quickTopics.length && (
          <button
            type="button"
            className="btn ghost gm-topic-expand"
            onClick={() => setShowAllTopics(v => !v)}
          >
            {showAllTopics ? 'Thu gọn danh sách' : `Xem tất cả ${orderedTopics.length} chủ đề ▾`}
          </button>
        )}
      </section>

      {/* Two Original Daytime Game Cards */}
      <section className="gm-cards" aria-label="Danh sách trò chơi">
        <Link to={`cafe${topicQuery}`} className="tile tile-peach gm-card">
          <CafePickerArt />
          <div className="gm-card-body">
            <div className="gm-card-head">
              <h2>Quán cà phê giờ cao điểm</h2>
              <span className="tag">Phản xạ nhanh</span>
            </div>
            <p className="gm-card-desc">
              Khách đi xuống 3 làn gọi món bằng tiếng Việt — chọn đúng cốc tiếng Anh hoặc giữ mic nói để 2× điểm &amp; quét làn.
            </p>
            <div className="gm-card-foot">
              <span className="gm-pill-badge">
                {cafeBest > 0 ? `🏆 Kỷ lục: ${cafeBest.toLocaleString('vi-VN')}` : '☕ Ưu tiên từ mới & đến hạn'}
              </span>
              <span className="gm-play-cta">Mở quán →</span>
            </div>
          </div>
        </Link>

        <Link to={`harbor${topicQuery}`} className="tile tile-sky gm-card">
          <HarborPickerArt />
          <div className="gm-card-body">
            <div className="gm-card-head">
              <h2>Câu đèn ở bến cảng</h2>
              <span className="tag">Nghe &amp; Nói</span>
            </div>
            <p className="gm-card-desc">
              Nghe câu ví dụ bên bến cảng nắng xanh, chọn chai chữ đúng chỗ trống — giữ nút micro để câu Cá Vàng 2× điểm.
            </p>
            <div className="gm-card-foot">
              <span className="gm-pill-badge">
                📮 {stampIds.length} tem bưu thiếp
              </span>
              <span className="gm-play-cta">Thả câu →</span>
            </div>
          </div>
        </Link>
      </section>

      {/* Postcard Stamp Collection Grid */}
      <section className="tray stack" aria-label="Bộ sưu tập tem bưu thiếp">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>Tem bưu thiếp bến cảng</h3>
          <span className="caption">Đạt 3⭐ mỗi chủ đề để mở khóa</span>
        </div>
        <div className="gm-stamps-grid">
          {stampShowcase.map(st => (
            <PostcardStamp
              key={st.id}
              emoji={st.emoji}
              title={st.title}
              unlocked={st.unlocked}
            />
          ))}
        </div>
      </section>
    </main>
  )
}

export default function Games() {
  return (
    <Routes>
      <Route index element={<GamePicker />} />
      <Route path="cafe" element={<CafeGame />} />
      <Route path="harbor" element={<HarborGame />} />
      <Route path="*" element={<Navigate to="" replace />} />
    </Routes>
  )
}
