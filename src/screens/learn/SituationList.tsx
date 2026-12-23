import { useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { getSettings } from '../../core/db'
import type { SituationMeta } from '../../core/types'
import Icon from '../../ui/Icon'
import { CATEGORY_EMOJI, categoryLabel, categoryTile } from './categories'
import { useSituations } from './useSituations'

const NONE: string[] = []
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

interface Props {
  to: (s: SituationMeta) => string
  /** 0..1 plus the words under the title. */
  progress?: (s: SituationMeta) => { done: number; note: string }
  children?: ReactNode
}
/** Situations by topic with search; shared by sentences, words and conversations. */
export default function SituationList({ to, progress, children }: Props) {
  const settings = useLiveQuery(() => getSettings(), [])
  const { groups, situations, failed, reload } = useSituations(settings?.categories ?? NONE)
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = plain(query.trim())
    return q ? groups.map(g => ({ ...g, items: g.items.filter(s => plain(`${s.titleVi} ${s.title} ${categoryLabel(s.category)}`).includes(q)) })).filter(g => g.items.length) : groups
  }, [groups, query])

  if (failed) return <div className="card stack"><p style={{ margin: 0 }}>Không tải được danh sách. Kiểm tra mạng rồi thử lại nhé.</p><button type="button" className="btn" onClick={reload}>Thử lại</button></div>
  if (!situations) return <div className="skeletons" aria-label="Đang tải"><i /><i /><i /></div>
  return (
    <>
      {children}
      <label className="search"><Icon name="search" /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tình huống" aria-label="Tìm tình huống" enterKeyHint="search" /></label>
      {!shown.length && <p className="empty-note">Không có tình huống nào khớp "{query}".</p>}
      {shown.map(g => (
        <section key={g.category} className="shelf">
          <h2><span aria-hidden="true">{CATEGORY_EMOJI[g.category]}</span> {categoryLabel(g.category)}</h2>
          <ul className="sit-list">
            {g.items.map(s => {
              const p = progress?.(s)
              return (
                <li key={s.id}>
                  <Link to={to(s)} className={p && p.done >= 1 ? 'done' : ''}>
                    <span className={`sit-emoji tile-${categoryTile(s.category)}`} aria-hidden="true">{s.emoji}</span>
                    <span className="grow">
                      <strong>{s.titleVi}</strong>
                      <span className="sit-note">{p ? p.note : s.title}</span>
                      {p && p.done > 0 && p.done < 1 && <i className="bar"><b style={{ transform: `scaleX(${p.done})` }} /></i>}
                    </span>
                    {p && p.done >= 1 ? <span className="tick"><Icon name="check" size={18} /></span> : <span className="lvl">{s.level}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}
