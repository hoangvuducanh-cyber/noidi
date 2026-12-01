import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { Mascot, mascotLine } from '../../core/Mascot'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { db } from '../../core/db'
import type { Card, SituationMeta, VocabSet } from '../../core/types'
import GoldenCard from '../golden/GoldenCard'
import LevelChart from '../golden/LevelChart'
import { ProgressRing } from './VocabWidgets'
import { getLevelInfo, isWordCard } from './vocabHelpers'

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
    <main className="page stack" style={{ gap: 16 }}>
      <section className="mv-vocab-hero">
        <Mascot mood="hello" size={72} line={heroLine} />
        <div className="mv-vocab-hero-bar">
          <div className="stack" style={{ gap: 4 }}>
            <span className="small" style={{ opacity: 0.9, fontWeight: 700 }}>
              Kho từ vựng của bạn
            </span>
            <div className="mv-vocab-count">Đã thuộc {learnedWordsTotal} từ</div>
            <span className="small" style={{ opacity: 0.95, fontWeight: 700 }}>
              Cấp {levelInfo.level} · {levelInfo.title}
            </span>
          </div>
          <ProgressRing
            value={levelInfo.progressPct}
            max={100}
            size={74}
            stroke={8}
            color="var(--sun)"
            trackColor="rgb(255 255 255 / 0.28)"
          >
            <strong className="display" style={{ fontSize: '1rem', color: '#fff' }}>
              Lv.{levelInfo.level}
            </strong>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#fff', opacity: 0.9 }}>
              {levelInfo.progressPct}%
            </span>
          </ProgressRing>
        </div>
      </section>

      <GoldenCard cards={wordCards} scopeLabel="Từ vựng" />

      <LevelChart cards={wordCards} title="Cấp độ nhớ từ vựng" />

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>Chủ đề từ vựng</h2>
        <span className="small muted">{situations.length} chủ đề</span>
      </div>

      <section className="mv-topic-grid" aria-label="Danh sách chủ đề từ vựng">
        {situations.map((s, i) => {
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

          return (
            <button
              key={s.id}
              type="button"
              className={`mv-topic-tile tone-${i % 5}`}
              onClick={() => navigate(`/vocab/${s.id}`)}
            >
              {hasCrown && (
                <span className="mv-topic-crown" title="Đã thành thạo toàn bộ từ!" aria-label="Đã thành thạo">
                  👑
                </span>
              )}
              <span className="mv-topic-emoji" aria-hidden>
                {s.emoji}
              </span>
              <div className="stack" style={{ gap: 6, width: '100%' }}>
                <div className="mv-topic-title">{s.titleVi}</div>
                {total > 0 ? (
                  <>
                    <div className="mv-topic-bar">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="small muted" style={{ fontWeight: 700 }}>
                      {learned}/{total} từ
                    </span>
                  </>
                ) : (
                  <span className="small muted">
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
