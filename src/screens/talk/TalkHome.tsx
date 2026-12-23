import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../core/db'
import Icon from '../../ui/Icon'
import { learnedSentences } from '../home/homeHelpers'
import SituationList from '../learn/SituationList'
import { partnerArt } from './partner'
import { getTopicOfTheDay } from './topics'

export default function TalkHome() {
  const topic = getTopicOfTheDay()
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const learned = useMemo(() => learnedSentences(cards ?? []), [cards])
  return (
    <main className="page">
      <h1 className="page-title">Nói chuyện</h1>
      <Link to="/talk/free" className="talk-free">
        <span className="grow">
          <span className="nd-sub">Tán gẫu hôm nay</span>
          <strong>{topic.vi}</strong>
          <span className="btn primary"><Icon name="mic" /> Nói thử</span>
        </span>
        <img src={partnerArt('free')} width={150} height={150} alt="" draggable={false} />
      </Link>
      <h2 className="page-sub">Nhập vai tình huống</h2>
      <SituationList to={s => `/talk/${s.id}`} progress={s => ({ done: 0, note: learned.get(s.id) ? `Bạn đã học ${learned.get(s.id)} câu cho cảnh này` : s.title })} />
    </main>
  )
}
