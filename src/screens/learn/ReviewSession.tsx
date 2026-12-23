import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { bump, db } from '../../core/db'
import { sfx } from '../../core/fx'
import { prefetchSpeech, speak } from '../../core/speech'
import { MAX_LEVEL, dueQueue, grade, isSpeakable, markSpoken, nextGolden, untilText } from '../../core/srs'
import { today } from '../../core/text'
import type { Card } from '../../core/types'
import { BuildExercise, ChoiceExercise, FillExercise } from '../../ui/Exercises'
import Icon from '../../ui/Icon'
import { FeedbackSheet, FinishCard, SessionShell, SoundButtons, SpeakerButton, useOnce } from '../../ui/Session'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'
import { isQuiet, setQuiet } from '../../ui/SpeakInput'
import { formatLevelChange, sliceReviewQueue } from '../golden/goldenHelpers'
import { POS_LABEL, buildReviewWordChoices, checkWordBlank, isWordCard, makeWordBlank } from '../vocab/vocabHelpers'
import { buildChoices } from './lessonHelpers'
import { planReview, requiet, type ReviewItem, type ReviewMode } from './reviewQueue'

const TITLE: Record<ReviewMode, string> = {
  speak: 'Nói câu này', build: 'Ráp lại câu', listen: 'Nghe và chọn nghĩa',
  'recall-word': 'Từ này là gì?', 'listen-word': 'Nghe và chọn nghĩa', 'fill-word': 'Điền từ còn thiếu',
}
type Answer = { ok: boolean; drill?: DrillResult; graded: Card }

function TypeWord({ card, locked, onResult }: { card: Card; locked: boolean; onResult: (ok: boolean) => void }) {
  const [typed, setTyped] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); if (typed.trim() && !locked) onResult(checkWordBlank(typed, card.en)) }
  return (
    <form className="nd-step-card" onSubmit={submit}>
      <div className="wd-prompt">
        {card.emoji && <span className="wd-emoji" aria-hidden="true">{card.emoji}</span>}
        <p className="nd-prompt">{card.vi}</p>
        <span className="nd-sub">{[card.pos && (POS_LABEL[card.pos] ?? card.pos), card.en.includes(' ') ? `${card.en.split(' ').length} từ` : `${card.en.length} chữ cái`].filter(Boolean).join(', ')}</span>
      </div>
      <input className="input" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Gõ từ tiếng Anh" aria-label="Từ tiếng Anh" disabled={locked}
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
      <button type="submit" className="btn primary block" disabled={!typed.trim() || locked}>Kiểm tra</button>
      {!locked && <button type="button" className="link-btn" onClick={() => onResult(false)}>Quên mất rồi</button>}
    </form>
  )
}

export default function ReviewSession() {
  const navigate = useNavigate()
  const once = useOnce()
  const [all, setAll] = useState<Card[] | null>(null)
  const [items, setItems] = useState<ReviewItem[]>([])
  const [at, setAt] = useState(0)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [combo, setCombo] = useState(0)
  const [quiet, setQuietState] = useState(isQuiet)
  const [good, setGood] = useState(0)
  const [count, setCount] = useState(0)
  const [fresh, setFresh] = useState<string[]>([])
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    const cards = await db.cards.toArray()
    const { batch } = sliceReviewQueue(cards)
    setAll(cards); setItems(planReview(batch, isQuiet())); setCount(batch.length)
    setAt(0); setAnswer(null); setCombo(0); setGood(0); setFresh([]); setNow(Date.now())
    prefetchSpeech(batch.slice(0, 4).map(c => c.en))
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const item = items[at]
  const card = item?.card
  useEffect(() => {
    if (!item) return
    if (item.mode === 'listen' || item.mode === 'listen-word') void speak(item.card.en)
    prefetchSpeech(items.slice(at + 1, at + 3).map(i => i.card.en))
  }, [item, items, at])

  const choices = useMemo(() => {
    if (!item || !all) return []
    if (item.mode === 'listen') return buildChoices(item.card, all.filter(c => !isWordCard(c)), 'vi')
    if (item.mode === 'listen-word') return buildReviewWordChoices(item.card, all, 'vi', 4)
    return []
  }, [item, all])
  const blank = useMemo(() => (item?.mode === 'fill-word' ? makeWordBlank(item.card.example ?? '', item.card.en) : null), [item])

  if (!all) return <SessionShell onClose={() => navigate('/review')}><p className="muted" style={{ textAlign: 'center' }}>Đang lấy thẻ đến hạn…</p></SessionShell>

  if (!items.length) {
    const next = nextGolden(all, now)
    return (
      <SessionShell onClose={() => navigate('/review')} foot={<button type="button" className="btn primary block" onClick={() => navigate('/library')}>Học thêm câu mới</button>}>
        <FinishCard art={next ? 'sleep' : 'cat-pout'} celebrate={false} title={next ? 'Chưa đến giờ ôn' : 'Chưa có gì để ôn'}
          sub={next ? `${next.count} thẻ tiếp theo đến hạn sau ${untilText(next.at, now)}.` : 'Học vài câu trước, app sẽ hẹn đúng lúc để ôn lại.'} />
      </SessionShell>
    )
  }

  if (!item || !card) {
    const waiting = dueQueue(all, now).length
    const next = nextGolden(all, now)
    return (
      <SessionShell onClose={() => navigate('/review')} foot={<>
        {waiting > 0 && <button type="button" className="btn primary block" onClick={() => void load()}>Ôn tiếp {Math.min(waiting, 30)} thẻ</button>}
        <button type="button" className={`btn block${waiting ? '' : ' primary'}`} onClick={() => navigate('/')}>Về trang chủ</button>
      </>}>
        <FinishCard art={good === count ? 'party' : 'cat-happy'} title={good === count ? 'Nhớ hết luôn!' : 'Ôn xong rồi!'}
          sub={next ? `Lần ôn tới: ${untilText(next.at, now)} nữa.` : undefined}
          stats={[{ value: count, label: 'thẻ đã ôn' }, { value: good, label: 'nhớ ngay' }, { value: `+${count * 5}`, label: 'XP' }]} />
        {fresh.length > 0 && (
          <section className="fin-note"><strong>{fresh.length} câu bạn đã nói được thật</strong>{fresh.map(en => <span key={en} lang="en">{en}</span>)}</section>
        )}
      </SessionShell>
    )
  }

  const answered = (ok: boolean, drill?: DrillResult) => {
    if (answer) return
    const t = Date.now()
    let graded = grade(card, ok, t)
    if (ok && drill?.viaVoice && !isWordCard(card)) graded = markSpoken(graded, today())
    setAnswer({ ok, drill, graded })
    setCombo(c => (ok ? c + 1 : 0))
    if (item.mode !== 'speak' && item.mode !== 'listen' && item.mode !== 'listen-word') void speak(card.en)
  }

  /** The grade is stored when moving on, so a misheard sentence can be said again first. Repeats never change it. */
  const next = () => once(async () => {
    if (!answer) return
    if (!item.again) {
      const spoke = answer.ok && !!answer.drill?.viaVoice && !isWordCard(card)
      await db.cards.put(answer.graded)
      await bump({ reviewed: 1, xp: 5, ...(spoke ? { spoken: 1 } : {}) })
      setAll(list => (list ?? []).map(c => (c.id === card.id ? answer.graded : c)))
      if (answer.ok) setGood(n => n + 1)
      if (answer.graded.level === MAX_LEVEL && card.level < MAX_LEVEL) sfx.levelUp()
      if (!isSpeakable(card) && isSpeakable(answer.graded)) setFresh(f => [...f, card.en])
      if (!answer.ok) setItems(list => [...list, { ...item, card: answer.graded, again: true }])
    }
    setNow(Date.now())
    setAnswer(null); setAttempt(0); setAt(i => i + 1)
  })

  const toggleQuiet = () => {
    const q = !quiet
    setQuiet(q); setQuietState(q)
    if (!answer) setItems(list => requiet(list, at, q))
    else setItems(list => requiet(list, at + 1, q))
  }

  const key = `${at}-${attempt}-${item.mode}`
  const word = isWordCard(card)
  return (
    <SessionShell progress={at / items.length} combo={combo} dirty={at > 0} leaveNote="Thẻ đã ôn vẫn được tính, phần còn lại chờ bạn quay lại." onClose={() => navigate('/review')}
      label={TITLE[item.mode]} counter={item.again ? 'Hỏi lại' : `${at + 1}/${count}`}
      tools={<button type="button" className={`icon-btn${quiet ? ' on' : ''}`} aria-pressed={quiet} aria-label="Đang ở chỗ đông, không nói được" onClick={toggleQuiet}><Icon name="quiet" /></button>}>

      {item.mode === 'speak' && (
        <div className="nd-step-card" key={key}>
          <p className="nd-prompt" style={{ textAlign: 'center' }}>{card.vi}</p>
          {!answer && <SpeakDrill target={card.en} mode="translate" onResult={d => answered(d.ok, d)} />}
          {!answer && <button type="button" className="link-btn" onClick={() => answered(false)}>Quên mất rồi, cho xem đáp án</button>}
        </div>
      )}
      {item.mode === 'build' && <BuildExercise key={key} target={card.en} locked={!!answer} onResult={ok => answered(ok)} prompt={<p className="nd-prompt">{card.vi}</p>} />}
      {(item.mode === 'listen' || item.mode === 'listen-word') && (
        <ChoiceExercise key={key} choices={choices} locked={!!answer} onResult={ok => answered(ok)} prompt={<SoundButtons text={card.en} label="Nghe lại" />} />
      )}
      {item.mode === 'recall-word' && <TypeWord key={key} card={card} locked={!!answer} onResult={ok => answered(ok)} />}
      {blank && (
        <FillExercise key={key} {...blank} locked={!!answer} hint={card.exampleVi} check={t => checkWordBlank(t, card.en, blank.blank)} onResult={ok => answered(ok)}
          prompt={<p className="nd-sub">{card.vi}</p>} />
      )}

      {answer && (
        <FeedbackSheet key={`fb-${key}`} ok={answer.ok} onNext={() => void next()} onRetry={answer.drill ? () => { setAnswer(null); setAttempt(n => n + 1) } : undefined}>
          {answer.drill && <SpeakResult target={card.en} result={answer.drill} />}
          <div className="fb-answer">
            <div className="grow"><strong lang="en">{card.en}</strong>{word && card.ipa && <em>{card.ipa}</em>}<span>{card.vi}</span></div>
            <SpeakerButton text={card.en} />
          </div>
          {word && card.example && <p className="fb-example"><span lang="en">{card.example}</span></p>}
          <p className="fb-level">{item.again ? 'Lượt hỏi lại, không đổi cấp nhớ' : formatLevelChange(card.level, answer.graded.level, answer.graded.due)}</p>
        </FeedbackSheet>
      )}
    </SessionShell>
  )
}
