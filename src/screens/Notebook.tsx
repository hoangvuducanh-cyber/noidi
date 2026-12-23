import { useDeferredValue, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../core/db'
import { isSpeakable } from '../core/srs'
import { today } from '../core/text'
import type { Card } from '../core/types'
import Icon from '../ui/Icon'
import { FinishCard, SpeakerButton } from '../ui/Session'
import AddCardSheet from './notebook/AddCardSheet'
import CardSheet from './notebook/CardSheet'
import { cardsToCsv } from './learn/lessonHelpers'
import { downloadFile } from './settings/helpers'
import { LevelDots } from './vocab/VocabWidgets'
import { cardFallbackEmoji } from './review/reviewHelpers'

const FILTERS: { id: string; label: string; test: (c: Card) => boolean }[] = [
  { id: 'all', label: 'Tất cả', test: () => true },
  { id: 'sentence', label: 'Câu', test: c => c.kind !== 'word' },
  { id: 'word', label: 'Từ', test: c => c.kind === 'word' },
  { id: 'said', label: 'Nói được', test: isSpeakable },
  { id: 'hard', label: 'Hay sai', test: c => c.wrong >= 2 },
  { id: 'mine', label: 'Tự lưu', test: c => c.source === 'manual' || c.source === 'ai' || c.source === 'video' || c.source === 'reading' },
]
const PAGE = 60
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export default function Notebook() {
  const cards = useLiveQuery(() => db.cards.orderBy('updatedAt').reverse().toArray(), [])
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const q = plain(useDeferredValue(query).trim())
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(f => [f.id, (cards ?? []).filter(f.test).length])), [cards])
  const list = useMemo(() => {
    const test = FILTERS.find(f => f.id === filter)!.test
    return (cards ?? []).filter(c => test(c) && (!q || plain(`${c.en} ${c.vi} ${c.note ?? ''}`).includes(q)))
  }, [cards, filter, q])
  const open = openId ? cards?.find(c => c.id === openId) : undefined
  if (!cards) return null
  return (
    <main className="page">
      <div className="bar-head">
        <h1 className="page-title grow" style={{ margin: 0 }}>Sổ tay</h1>
        {cards.length > 0 && <button type="button" className="icon-btn" aria-label="Xuất ra file CSV cho Anki" onClick={() => downloadFile(cardsToCsv(cards), `noi-di-so-tay-${today()}.csv`, 'text/csv;charset=utf-8')}><Icon name="down" /></button>}
        <button type="button" className="icon-btn send" aria-label="Thêm câu của bạn" onClick={() => setAdding(true)}><Icon name="plus" /></button>
      </div>
      {!cards.length ? <>
        <FinishCard art="cat-pout" celebrate={false} title="Sổ còn trống" sub="Câu và từ bạn học, hoặc tự thêm, sẽ nằm ở đây." />
        <button type="button" className="btn primary block" onClick={() => setAdding(true)}>Thêm câu đầu tiên</button>
      </> : <>
        <label className="search"><Icon name="search" /><input type="search" value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE) }} placeholder="Tìm câu, từ hoặc nghĩa" aria-label="Tìm trong sổ tay" enterKeyHint="search" /></label>
        <div className="scroll-chips" role="group" aria-label="Lọc">
          {FILTERS.filter(f => f.id === 'all' || counts[f.id] > 0).map(f => <button key={f.id} type="button" className={`chip${filter === f.id ? ' on' : ''}`} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setLimit(PAGE) }}>{f.label} {counts[f.id]}</button>)}
        </div>
        {!list.length && <p className="empty-note">Không có thẻ nào khớp.</p>}
        {list.length > 0 && (
          <ul className="word-list">
            {list.slice(0, limit).map(c => (
              <li key={c.id}>
                <button type="button" className="word-main" onClick={() => setOpenId(c.id)}>
                  {c.kind === 'word' && <span className="wd-emoji sm" aria-hidden="true">{cardFallbackEmoji(c)}</span>}
                  <span className="grow"><strong lang="en">{c.en}</strong><span>{c.vi}</span>{c.level > 0 && <LevelDots level={c.level} said={isSpeakable(c)} />}</span>
                </button>
                <SpeakerButton text={c.en} />
              </li>
            ))}
          </ul>
        )}
        {list.length > limit && <button type="button" className="btn block" onClick={() => setLimit(n => n + PAGE)}>Xem thêm {Math.min(PAGE, list.length - limit)} thẻ</button>}
      </>}
      {open && <CardSheet key={open.id} card={open} onClose={() => setOpenId(null)} />}
      {adding && <AddCardSheet onClose={() => setAdding(false)} />}
    </main>
  )
}
