import type { Settings } from '../../core/types'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel } from '../learn/categories'
import { PACES } from './helpers'

export default function StudyCard({ prefs, onSave }: { prefs: Settings; onSave: (patch: Partial<Settings>) => Promise<void> }) {
  const toggle = (c: string) => {
    const has = prefs.categories.includes(c)
    if (has && prefs.categories.length === 1) return // at least one topic, or the path has nothing to put first
    void onSave({ categories: has ? prefs.categories.filter(x => x !== c) : [...prefs.categories, c] })
  }
  return (
    <section className="st-card">
      <h2>Việc học</h2>
      <div className="ob-paces" role="radiogroup" aria-label="Nhịp học">
        {PACES.map(p => <button key={p.value} type="button" role="radio" aria-checked={prefs.newPerDay === p.value} className={`ob-pace${prefs.newPerDay === p.value ? ' on' : ''}`} onClick={() => void onSave({ newPerDay: p.value })}><strong>{p.name}</strong><span>{p.value} câu mới</span></button>)}
      </div>
      <p className="nd-sub">Chủ đề ưu tiên trong lộ trình</p>
      <div className="nd-chip-wrap">{CATEGORY_ORDER.map(c => <button key={c} type="button" className={`chip${prefs.categories.includes(c) ? ' on' : ''}`} aria-pressed={prefs.categories.includes(c)} onClick={() => toggle(c)}><span aria-hidden="true">{CATEGORY_EMOJI[c]}</span> {categoryLabel(c)}</button>)}</div>
    </section>
  )
}
