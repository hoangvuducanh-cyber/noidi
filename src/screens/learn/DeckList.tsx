import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
import { db } from '../../core/db'
import { Mascot, mascotSrc } from '../../core/Mascot'
import type { SituationMeta } from '../../core/types'
import HeroScene from '../home/HeroScene'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel, categoryTile } from './categories'

export default function DeckList() {
  const navigate = useNavigate()
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cards = useLiveQuery(() => db.cards.toArray(), [])

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(idx => {
        if (active) setSituations(idx.situations)
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Không tải được danh sách tình huống.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const learnedBySituation = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of cards ?? []) {
      if (c.situationId && c.level > 0) {
        map.set(c.situationId, (map.get(c.situationId) ?? 0) + 1)
      }
    }
    return map
  }, [cards])

  const finishedSituations = useMemo(
    () => situations.filter(s => s.count > 0 && (learnedBySituation.get(s.id) ?? 0) >= s.count).length,
    [situations, learnedBySituation],
  )

  const grouped = useMemo(() => {
    const map = new Map<string, SituationMeta[]>()
    for (const s of situations) {
      const list = map.get(s.category) ?? []
      list.push(s)
      map.set(s.category, list)
    }
    const orderedKeys = [
      ...CATEGORY_ORDER.filter(k => map.has(k)),
      ...[...map.keys()].filter(k => !(CATEGORY_ORDER as readonly string[]).includes(k)),
    ]
    return orderedKeys.map(cat => ({ category: cat, items: map.get(cat) ?? [] }))
  }, [situations])

  return (
    <main className="page stack" style={{ gap: 16 }}>
      <section className="dusk-banner">
        <HeroScene variant="cafe" />
        <div className="dusk-banner-content">
          <div className="dusk-banner-top">
            <div className="grow">
              <h1 className="dusk-banner-title">Học câu</h1>
              <p className="dusk-banner-sub">
                Chọn một tình huống để tập nghe và nói trọn câu ngay.
              </p>
            </div>
            {situations.length > 0 && (
              <span
                className="dusk-glass-pill"
                aria-label={`Đã xong ${finishedSituations} trên ${situations.length} tình huống`}
              >
                👑 {finishedSituations}/{situations.length}
              </span>
            )}
          </div>
          <div className="dusk-tip-row">
            <span className="dusk-muop-avatar">
              <img src={mascotSrc(finishedSituations > 0 ? 'cat-happy' : 'cat')} alt="" draggable={false} />
            </span>
            <span className="dusk-glass-bubble">
              {finishedSituations > 0
                ? `Đỉnh quá! Đã đội vương miện ${finishedSituations} tình huống rồi 👑`
                : 'Chọn 1 tình huống hay gặp rồi luyện nói vài câu nha!'}
            </span>
          </div>
        </div>
      </section>

      {loading && <p className="muted">Đang tải tình huống…</p>}

      {error && (
        <div className="nd-feedback bad small" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && grouped.length === 0 && (
        <div className="card stack" style={{ alignItems: 'center', padding: 24 }}>
          <Mascot mood="empty" size={76} />
        </div>
      )}

      {grouped.map(group => {
        const tile = categoryTile(group.category)
        const catDone = group.items.filter(
          item => item.count > 0 && (learnedBySituation.get(item.id) ?? 0) >= item.count,
        ).length
        return (
          <section key={group.category} className="tray nd-cat-tray">
            <div className="nd-cat-head">
              <h2 className="nd-cat-title">
                <span aria-hidden>{CATEGORY_EMOJI[group.category] ?? '💬'}</span>
                {categoryLabel(group.category)}
              </h2>
              <span className="nd-cat-count">
                {catDone}/{group.items.length} xong
              </span>
            </div>

            {group.items.map(item => {
              const done = Math.min(learnedBySituation.get(item.id) ?? 0, item.count)
              const pct = item.count > 0 ? Math.round((done / item.count) * 100) : 0
              const finished = item.count > 0 && done >= item.count
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`tile tile-${tile} nd-deck-item${finished ? ' finished' : ''}`}
                  onClick={() => navigate(`/learn/${item.id}`)}
                >
                  <span className="nd-deck-emoji" aria-hidden>
                    {item.emoji}
                    {finished && <span className="nd-crown" title="Đã hoàn thành">👑</span>}
                  </span>
                  <div className="grow stack" style={{ gap: 4 }}>
                    <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <strong className="nd-deck-title">{item.titleVi}</strong>
                      <span className={`nd-level-badge lvl-${item.level}`}>{item.level}</span>
                    </div>
                    <span className="nd-deck-en">{item.title}</span>
                    <div className="row" style={{ gap: 8, marginTop: 2 }}>
                      <div className="nd-deck-progress grow">
                        <i style={{ width: `${pct}%` }} />
                      </div>
                      <span className="nd-deck-meta">
                        {finished ? '👑 Xong' : `${done}/${item.count} câu`}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </section>
        )
      })}
    </main>
  )
}
