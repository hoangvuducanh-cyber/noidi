import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { Mascot } from '../../core/Mascot'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { db } from '../../core/db'
import { speak } from '../../core/speech'
import type { Card, SituationMeta, VocabSet, Word } from '../../core/types'
import { markKnown, unmarkKnown } from '../../core/srs'
import { sfx } from '../../core/fx'
import { LevelDots } from './VocabWidgets'
import { isWordCard, wordCard } from './vocabHelpers'

export default function VocabTopic() {
  const { situationId = '' } = useParams()
  const navigate = useNavigate()
  const cards = useLiveQuery(() => db.cards.toArray(), [])

  const [meta, setMeta] = useState<SituationMeta | null>(null)
  const [loaded, setLoaded] = useState<{ id: string; vocab: VocabSet | null } | null>(null)

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(idx => {
        if (!active) return
        setMeta(idx.situations.find(s => s.id === situationId) ?? null)
      })
      .catch(() => {})

    loadVocab(situationId)
      .then(set => {
        if (!active) return
        const valid = set && Array.isArray(set.words) && set.words.length > 0 ? set : null
        setLoaded({ id: situationId, vocab: valid })
      })
      .catch(() => {
        if (!active) return
        setLoaded({ id: situationId, vocab: null })
      })

    return () => {
      active = false
    }
  }, [situationId])

  const status = !loaded || loaded.id !== situationId ? 'loading' : loaded.vocab ? 'ready' : 'missing'
  const words = useMemo(() => (loaded?.id === situationId ? loaded.vocab?.words ?? [] : []), [loaded, situationId])

  const cardById = useMemo(() => {
    const m = new Map<string, Card>()
    for (const c of (cards ?? []).filter(isWordCard)) m.set(c.id, c)
    return m
  }, [cards])
  const learnedCount = useMemo(
    () => words.filter(w => (cardById.get(w.id)?.level ?? 0) > 0).length,
    [words, cardById],
  )
  const newCount = words.length - learnedCount

  async function toggleKnown(w: Word, card?: Card) {
    const base = card ?? (await wordCard(w, situationId))
    await db.cards.put(card?.known ? unmarkKnown(base) : markKnown(base))
    sfx.flip()
  }

  return (
    <main className="page full stack" style={{ gap: 14 }}>
      <header className="row" style={{ gap: 12 }}>
        <button
          type="button"
          className="icon-btn"
          aria-label="Quay lại danh sách từ vựng"
          onClick={() => navigate('/vocab')}
        >
          ←
        </button>
        <div className="grow">
          <h1 style={{ margin: 0, fontSize: '1.3rem' }}>
            {meta ? `${meta.emoji} ${meta.titleVi}` : 'Từ vựng'}
          </h1>
          {status === 'ready' && (
            <span className="small muted">
              Đã thuộc {learnedCount}/{words.length} từ
            </span>
          )}
        </div>
      </header>

      {status === 'loading' && (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <p className="muted" style={{ margin: 0 }}>
            Đang tải bộ từ vựng…
          </p>
        </div>
      )}

      {status === 'missing' && (
        <div className="card stack" style={{ gap: 16, padding: 22 }}>
          <Mascot
            mood="empty"
            size={78}
            line="Đang cập nhật từ vựng cho chủ đề này, quay lại sau xíu nha! 🐾"
          />
          <div className="stack" style={{ gap: 6 }}>
            <h2 style={{ margin: 0 }}>Đang cập nhật từ vựng</h2>
            <p className="muted" style={{ margin: 0 }}>
              Chủ đề này chưa có danh sách từ mới. Bạn có thể học câu giao tiếp trước nhé!
            </p>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            {meta && (
              <button
                type="button"
                className="btn sun block"
                onClick={() => navigate(`/learn/${situationId}`)}
              >
                💬 Học câu chủ đề này
              </button>
            )}
            <button
              type="button"
              className="btn block"
              onClick={() => navigate('/vocab')}
            >
              ← Quay lại Từ vựng
            </button>
          </div>
        </div>
      )}

      {status === 'ready' && (
        <>
          <div className="stack" style={{ gap: 10, paddingBottom: 8 }}>
            {words.map(w => {
              const card = cardById.get(w.id)
              const lv = card?.level ?? 0
              return (
                <article key={w.id} className="mv-word-row">
                  <span className="mv-word-emoji" aria-hidden>
                    {w.emoji}
                  </span>
                  <div className="grow stack" style={{ gap: 3 }}>
                    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <strong className="display" style={{ fontSize: '1.12rem' }}>
                        {w.word}
                      </strong>
                      <span className="tag">{w.pos}</span>
                    </div>
                    <div className="mv-word-ipa">{w.ipa}</div>
                    <div style={{ fontWeight: 600 }}>{w.vi}</div>
                    <div className="row" style={{ marginTop: 2, gap: 8 }}>
                      <LevelDots level={lv} />
                      {card?.known && <span className="tag">✅ Đã thuộc</span>}
                    </div>
                  </div>
                  {(lv === 0 || card?.known) && (
                    <button
                      type="button"
                      className={`chip ${card?.known ? 'on' : ''}`}
                      aria-pressed={!!card?.known}
                      aria-label={card?.known ? `Bỏ đánh dấu đã thuộc ${w.word}` : `Đánh dấu đã thuộc ${w.word}`}
                      onClick={() => void toggleKnown(w, card)}
                    >
                      {card?.known ? '↩︎' : '✓ Thuộc'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Nghe phát âm ${w.word}`}
                    onClick={() => void speak(w.word, 1)}
                  >
                    🔊
                  </button>
                </article>
              )
            })}
          </div>

          <div className="sticky-bottom">
            <button
              type="button"
              className="btn sun block"
              onClick={() => navigate(`/vocab/${situationId}/learn`)}
            >
              {newCount > 0 ? `✨ Học từ mới (${newCount} từ)` : '🔁 Luyện lại bộ từ này'}
            </button>
          </div>
        </>
      )}
    </main>
  )
}
