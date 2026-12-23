import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { dueQueue, levelCounts, nextGolden, untilText } from '../../core/srs'
import type { Card } from '../../core/types'
import Icon from '../../ui/Icon'
import LevelInfoSheet from './LevelInfoSheet'

/** "Thời điểm vàng": five memory levels as rising pillars, and when to review next. */
export default function MemoryCard({ cards, action = true }: { cards: Card[]; action?: boolean }) {
  const navigate = useNavigate()
  const [now, setNow] = useState(() => Date.now())
  const [info, setInfo] = useState(false)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  const counts = levelCounts(cards)
  const max = Math.max(1, ...counts)
  const due = dueQueue(cards, now).length
  const next = nextGolden(cards, now)
  const total = counts.reduce((a, b) => a + b, 0)
  return (
    <section className="mem" aria-label="Trí nhớ của bạn">
      <div className="mem-head">
        <h2>{!action && total ? `Bạn đang nhớ ${total} thẻ` : due ? `${due} thẻ đang chờ ôn` : next ? `Ôn tiếp sau ${untilText(next.at, now)}` : 'Chưa có thẻ nào'}</h2>
        <button type="button" className="icon-btn sm" aria-label="Giải thích 5 cấp độ nhớ" onClick={() => setInfo(true)}><span aria-hidden="true">?</span></button>
      </div>
      <p className="nd-sub">{total ? (action ? `${total} thẻ đang nhớ, cột càng về phải càng nhớ lâu` : `Cột càng về phải càng nhớ lâu${!due && next ? `. Ôn tiếp sau ${untilText(next.at, now)}` : ''}`) : 'Học vài câu, app sẽ tự hẹn giờ ôn đúng lúc bạn sắp quên.'}</p>
      <div className="mem-bars" role="img" aria-label={counts.map((n, i) => `cấp ${i + 1}: ${n} thẻ`).join(', ')}>
        {counts.map((n, i) => (
          <div key={i} className={`mem-col l${i + 1}${n ? '' : ' zero'}`}>
            <b>{n}</b>
            <i style={{ height: `${n ? 24 + (n / max) * 76 : 8}%` }} />
            <span>{i + 1}</span>
          </div>
        ))}
      </div>
      {action && due > 0 && <button type="button" className="btn primary block" onClick={() => navigate('/learn/review')}><Icon name="repeat" /> Ôn ngay</button>}
      {info && <LevelInfoSheet counts={counts} onClose={() => setInfo(false)} />}
    </section>
  )
}
