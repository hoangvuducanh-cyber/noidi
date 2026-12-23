import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { db } from '../../core/db'
import MemoryCard from '../golden/MemoryCard'
import SituationList from '../learn/SituationList'
import { isWordCard } from './vocabHelpers'

export default function VocabHome() {
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [sets, setSets] = useState<Map<string, string[]>>(new Map())
  useEffect(() => {
    let active = true
    void loadDeckIndex().then(async d => {
      const all = await Promise.all(d.situations.map(s => loadVocab(s.id).then(v => [s.id, v.words.map(w => w.id)] as const, () => null)))
      if (active) setSets(new Map(all.filter(x => x !== null)))
    }, () => {})
    return () => { active = false }
  }, [])
  const words = useMemo(() => (cards ?? []).filter(isWordCard), [cards])
  const known = useMemo(() => new Set(words.filter(c => c.level > 0).map(c => c.id)), [words])
  return (
    <SituationList to={s => `/vocab/${s.id}`} progress={s => {
      const ids = sets.get(s.id)
      if (!ids) return { done: 0, note: 'Đang tải' }
      const n = ids.filter(id => known.has(id)).length
      return { done: ids.length ? n / ids.length : 0, note: n >= ids.length ? 'Đã học hết' : n ? `Đã học ${n}/${ids.length} từ` : `${ids.length} từ` }
    }}>
      {known.size > 0 && <MemoryCard cards={words} action={false} />}
    </SituationList>
  )
}
