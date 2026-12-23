import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../core/db'
import { untilText } from '../../core/srs'
import type { Card } from '../../core/types'
import { SpeakerButton } from '../../ui/Session'
import MemoryCard from '../golden/MemoryCard'
import { CafeArt, HarborArt } from '../games/Covers'
import { getUpcomingCards } from './reviewHelpers'

export default function ReviewHub() {
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const { soon, hard } = useMemo(() => {
    const list = cards ?? []
    return { soon: getUpcomingCards(list, undefined, 5), hard: list.filter(c => c.wrong >= 2 && c.level < 4).sort((a, b) => b.wrong - a.wrong).slice(0, 5) }
  }, [cards])
  if (!cards) return null
  const row = (c: Card, note: string) => (
    <li key={c.id}><div className="grow"><strong lang="en">{c.en}</strong><span>{c.vi}</span></div><span className="when">{note}</span><SpeakerButton text={c.en} /></li>
  )
  return (
    <main className="page">
      <h1 className="page-title">Ôn vàng</h1>
      <MemoryCard cards={cards} />
      <section aria-label="Trò chơi ôn từ">
        <h2 className="page-sub">Chơi để nhớ</h2>
        <div className="game-row">
          <Link to="/review/game/cafe" className="tile tile-peach"><CafeArt /><strong>Quán cà phê</strong><span>Bắt đúng từ trước khi khách tới quầy</span></Link>
          <Link to="/review/game/harbor" className="tile tile-sky"><HarborArt /><strong>Bến cảng</strong><span>Nghe câu, câu đúng chai từ</span></Link>
        </div>
      </section>
      {hard.length > 0 && <section><h2 className="page-sub">Hay sai</h2><ul className="fin-list">{hard.map(c => row(c, `sai ${c.wrong} lần`))}</ul></section>}
      {soon.length > 0 && <section><h2 className="page-sub">Sắp đến hạn</h2><ul className="fin-list">{soon.map(c => row(c, untilText(c.due)))}</ul></section>}
    </main>
  )
}
