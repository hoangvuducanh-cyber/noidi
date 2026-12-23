import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { learnedSentences } from '../home/homeHelpers'
import SituationList from './SituationList'

export default function DeckList() {
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const learned = useMemo(() => learnedSentences(cards ?? []), [cards])
  return (
    <SituationList to={s => `/learn/${s.id}`} progress={s => {
      const n = Math.min(learned.get(s.id) ?? 0, s.count)
      return { done: s.count ? n / s.count : 0, note: n >= s.count ? 'Đã học hết' : n ? `Đã học ${n}/${s.count} câu` : `${s.count} câu` }
    }} />
  )
}
