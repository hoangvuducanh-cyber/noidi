import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../../core/content'
import { db } from '../../core/db'
import type { SituationMeta } from '../../core/types'
import { CATEGORY_ORDER, categoryLabel } from './categories'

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
    <main className="page stack">
      <div>
        <h1>Học câu</h1>
        <p className="muted small" style={{ margin: 0 }}>
          Chọn một tình huống thực tế để tập nghe và nói ngay.
        </p>
      </div>

      {loading && <p className="muted">Đang tải tình huống…</p>}

      {error && (
        <div className="nd-feedback bad small" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && grouped.length === 0 && (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Chưa có tình huống nào.</p>
        </div>
      )}

      {grouped.map(group => (
        <section key={group.category} className="stack" style={{ gap: 10 }}>
          <h2 className="nd-cat-title">{categoryLabel(group.category)}</h2>
          {group.items.map(item => {
            const done = Math.min(learnedBySituation.get(item.id) ?? 0, item.count)
            const pct = item.count > 0 ? Math.round((done / item.count) * 100) : 0
            return (
              <button
                key={item.id}
                type="button"
                className="nd-deck-item"
                onClick={() => navigate(`/learn/${item.id}`)}
              >
                <span className="nd-deck-emoji" aria-hidden>
                  {item.emoji}
                </span>
                <div className="grow stack" style={{ gap: 4 }}>
                  <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: '1.02rem' }}>{item.titleVi}</strong>
                    <span className="tag">{item.level}</span>
                  </div>
                  <span className="small muted">{item.title}</span>
                  <div className="row" style={{ gap: 8, marginTop: 2 }}>
                    <div className="progress grow">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="small muted" style={{ whiteSpace: 'nowrap' }}>
                      {done}/{item.count} câu
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </section>
      ))}
    </main>
  )
}
