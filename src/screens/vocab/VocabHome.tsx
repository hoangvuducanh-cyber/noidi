import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { mascotLine, mascotSrc } from '../../core/Mascot'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { db } from '../../core/db'
import type { Card, SituationMeta, VocabSet } from '../../core/types'
import GoldenCard from '../golden/GoldenCard'
import LevelChart from '../golden/LevelChart'
import { categoryTile } from '../learn/categories'
import { ProgressRing } from './VocabWidgets'
import { getLevelInfo, isWordCard } from './vocabHelpers'

const base = import.meta.env.BASE_URL
const stickerSrc = (name: string) => `${base}stickers/${name}.png`
const iconSrc = (name: string) => `${base}icons/${name}.png`
const IT_CATEGORIES = new Set(['it-work', 'it-school', 'it-friends'])

export default function VocabHome() {
  const navigate = useNavigate()
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useLiveQuery(() => db.stats.toArray(), [])
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [vocabMap, setVocabMap] = useState<Record<string, VocabSet | null>>({})
  const [heroLine] = useState(() => mascotLine('hello'))

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(idx => {
        if (!active) return
        setSituations(idx.situations)
        for (const s of idx.situations) {
          loadVocab(s.id)
            .then(set => {
              if (!active) return
              const valid = set && Array.isArray(set.words) ? set : null
              setVocabMap(prev => (prev[s.id] === valid ? prev : { ...prev, [s.id]: valid }))
            })
            .catch(() => {
              if (!active) return
              setVocabMap(prev => (s.id in prev ? prev : { ...prev, [s.id]: null }))
            })
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const wordCards = useMemo(() => (cards ?? []).filter(isWordCard), [cards])
  const learnedWordsTotal = useMemo(() => wordCards.filter(c => c.level > 0).length, [wordCards])
  const cardById = useMemo(() => {
    const m = new Map<string, Card>()
    for (const c of wordCards) m.set(c.id, c)
    return m
  }, [wordCards])

  const totalXp = useMemo(
    () => (stats ?? []).reduce((sum, s) => sum + (s.xp || 0), 0),
    [stats],
  )
  const levelInfo = useMemo(() => getLevelInfo(totalXp), [totalXp])

  return (
    <main className="page stack" style={{ gap: 18 }}>
      <section className="mc-hero" aria-label="Kho từ vựng">
        <div className="mc-hero-blob" aria-hidden="true" />
        <div className="mc-hero-top">
          <div className="mc-hero-copy">
            <span className="label">KHO TỪ VỰNG</span>
            <h1 className="mc-hero-title">Từ vựng</h1>
            <p className="mc-hero-sub">
              Cấp {levelInfo.level} · {levelInfo.title}
            </p>
            <div className="mc-hero-pills">
              <span className="mc-hero-pill">
                <img src={iconSrc('sparkle')} width={16} height={16} alt="" draggable={false} />
                <span>{learnedWordsTotal} từ đã học</span>
              </span>
            </div>
          </div>

          <div className="mc-hero-art" aria-hidden="true">
            <img
              className="sticker mc-hero-sticker"
              src={stickerSrc('pet')}
              width={94}
              height={94}
              alt=""
              draggable={false}
            />
            <img
              className="sticker mc-hero-sticker-sm"
              src={mascotSrc('brain')}
              width={44}
              height={44}
              alt=""
              draggable={false}
            />
          </div>
        </div>

        <div className="mc-tip-row">
          <span className="mc-tip-avatar">
            <img src={mascotSrc('cat')} alt="" draggable={false} />
          </span>
          <span className="mc-tip-bubble">{heroLine}</span>
        </div>

        <div className="mc-hero-bar">
          <div className="stack" style={{ gap: 2 }}>
            <span className="label">TIẾN ĐỘ CẢNH GIỚI</span>
            <div className="mv-vocab-count">Đã thuộc {learnedWordsTotal} từ</div>
          </div>
          <ProgressRing
            value={levelInfo.progressPct}
            max={100}
            size={64}
            stroke={7}
            color="var(--sun)"
            trackColor="var(--surface)"
          >
            <strong className="display" style={{ fontSize: 13, color: 'var(--text)' }}>
              Lv.{levelInfo.level}
            </strong>
            <span style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--muted)' }}>
              {levelInfo.progressPct}%
            </span>
          </ProgressRing>
        </div>
      </section>

      <GoldenCard cards={wordCards} scopeLabel="Từ vựng" />

      <LevelChart cards={wordCards} title="Cấp độ nhớ từ vựng" />

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>Chủ đề từ vựng</h2>
        <span className="caption">{situations.length} chủ đề</span>
      </div>

      <section className="mv-topic-grid" aria-label="Danh sách chủ đề từ vựng">
        {situations.map(s => {
          const set = vocabMap[s.id]
          const total = set?.words.length ?? 0
          const learned = set
            ? set.words.filter(w => (cardById.get(w.id)?.level ?? 0) > 0).length
            : wordCards.filter(c => c.situationId === s.id && c.level > 0).length
          const mastered = set
            ? set.words.filter(w => (cardById.get(w.id)?.level ?? 0) >= 3).length
            : 0
          const hasCrown = total > 0 && mastered === total
          const pct = total > 0 ? Math.round((learned / total) * 100) : 0
          const tile = categoryTile(s.category)
          const isIt = IT_CATEGORIES.has(s.category)

          return (
            <button
              key={s.id}
              type="button"
              className={`tile tile-${tile} mv-topic-tile${hasCrown ? ' done' : ''}`}
              onClick={() => navigate(`/vocab/${s.id}`)}
            >
              {hasCrown && (
                <span className="mv-topic-crown" title="Đã thành thạo toàn bộ từ!" aria-label="Đã thành thạo">
                  ✓
                </span>
              )}
              <div className="mv-topic-top">
                <span className="mv-topic-emoji" aria-hidden>
                  {s.emoji}
                </span>
                {isIt && !hasCrown && <span className="mv-topic-it-tag">IT</span>}
              </div>
              <div className="stack" style={{ gap: 6, width: '100%' }}>
                <div className="mv-topic-title">{s.titleVi}</div>
                {total > 0 ? (
                  <>
                    <div className="mv-topic-bar">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="mv-topic-count">
                      {learned}/{total} từ
                    </span>
                  </>
                ) : (
                  <span className="mv-topic-count">
                    {set === null ? 'Đang cập nhật' : '…'}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </section>
    </main>
  )
}
