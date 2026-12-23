import { useState } from 'react'
import { bump, db, deleteCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { MAX_LEVEL, isDue, isSpeakable, markKnown, markSpoken, unmarkKnown, untilText } from '../../core/srs'
import { today } from '../../core/text'
import type { Card } from '../../core/types'
import Icon from '../../ui/Icon'
import { SoundButtons, SpeakerButton } from '../../ui/Session'
import Sheet from '../../ui/Sheet'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'
import { LevelDots } from '../vocab/VocabWidgets'

/** One saved sentence or word: listen, practise saying it, note, delete. */
export default function CardSheet({ card, onClose }: { card: Card; onClose: () => void }) {
  const [note, setNote] = useState(card.note ?? '')
  const [talking, setTalking] = useState(false)
  const [result, setResult] = useState<DrillResult | null>(null)
  const [sure, setSure] = useState(false)
  const word = card.kind === 'word'

  async function saveNote() {
    const v = note.trim()
    if (v !== (card.note ?? '')) await db.cards.update(card.id, { note: v || undefined, updatedAt: Date.now() })
  }
  async function done(r: DrillResult) {
    setResult(r)
    if (r.ok) sfx.correct(); else sfx.wrong()
    if (!r.ok || !r.viaVoice) return
    if (!word) await db.cards.put(markSpoken((await db.cards.get(card.id)) ?? card, today()))
    await bump({ spoken: 1, xp: 5 })
  }
  if (talking) return (
    <Sheet title="Nói câu này" onClose={() => setTalking(false)}>
      <p className="nd-prompt">{card.vi}</p>
      {result ? <>
        <SpeakResult target={card.en} result={result} />
        <p className="fb-example" lang="en">{card.en}</p>
        <div className="row"><button type="button" className="btn grow" onClick={() => setResult(null)}>Nói lại</button><button type="button" className="btn primary grow" onClick={() => { setTalking(false); setResult(null) }}>Xong</button></div>
      </> : <SpeakDrill target={card.en} mode="translate" onResult={r => void done(r)} />}
    </Sheet>
  )
  return (
    <Sheet title={word ? card.en : 'Câu đã lưu'} onClose={() => { void saveNote(); onClose() }}>
      {word ? (card.ipa && <p className="nd-sub">{card.ipa}</p>) : <p className="nd-phrase-en" lang="en">{card.en}</p>}
      <p className="nd-vi" style={{ margin: 0 }}>{card.vi}</p>
      <SoundButtons text={card.en} />
      {word && card.example && <div className="fb-answer"><div className="grow"><strong lang="en">{card.example}</strong><span>{card.exampleVi}</span></div><SpeakerButton text={card.example} /></div>}
      <p className="nd-sub">
        {card.level ? <><LevelDots level={card.level} said={isSpeakable(card)} /> Cấp {card.level}/{MAX_LEVEL}, {card.known ? 'bạn đã đánh dấu là thuộc' : isDue(card) ? 'đang chờ ôn' : `ôn lại sau ${untilText(card.due)}`}</> : 'Chưa học, thẻ mới chỉ được lưu lại'}
        {!word && card.spokenDays.length > 0 && `. Đã tự nói đúng ${card.spokenDays.length} ngày`}
      </p>
      <button type="button" className="btn primary block" onClick={() => setTalking(true)}><Icon name="mic" /> Tập nói</button>
      {card.level === 0 && <button type="button" className="btn block" onClick={() => void db.cards.update(card.id, { level: 1, due: Date.now(), updatedAt: Date.now() }).then(() => sfx.flip())}>Đưa vào lịch ôn</button>}
      <label className="field">Ghi chú<textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} onBlur={() => void saveNote()} placeholder="Mẹo nhớ, dùng khi nào" /></label>
      {sure
        ? <div className="row"><button type="button" className="btn grow" onClick={() => setSure(false)}>Giữ lại</button><button type="button" className="btn primary grow" onClick={() => void deleteCard(card.id).then(onClose)}>Xóa thẻ</button></div>
        : <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="link-btn" onClick={() => void db.cards.put(card.known ? unmarkKnown(card) : markKnown(card))}>{card.known ? 'Học lại từ đầu' : 'Đã thuộc, khỏi ôn'}</button>
          <button type="button" className="link-btn" onClick={() => setSure(true)}>Xóa</button>
        </div>}
    </Sheet>
  )
}
