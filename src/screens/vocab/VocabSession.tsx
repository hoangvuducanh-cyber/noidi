import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { bump, db, getSettings } from '../../core/db'
import { sfx } from '../../core/fx'
import { prefetchSpeech, speak } from '../../core/speech'
import { grade, markKnown } from '../../core/srs'
import type { Card, SituationMeta, Word } from '../../core/types'
import { ChoiceExercise, FillExercise } from '../../ui/Exercises'
import { FeedbackSheet, FinishCard, SessionShell, SoundButtons, SpeakerButton, useOnce } from '../../ui/Session'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'
import { HighlightedSentence } from './VocabWidgets'
import { POS_LABEL, buildWordChoices, buildWordSteps, checkWordBlank, dropWord, isWordCard, makeWordBlank, repeatWord, wordCard, type WordStep, type WordStepKind } from './vocabHelpers'

const TITLE: Record<WordStepKind, string> = {
  card: 'Từ mới', listen: 'Nghe và chọn nghĩa', meaning: 'Chọn từ đúng', fill: 'Điền vào câu', say: 'Nói cả câu',
}
type Answer = { ok: boolean; drill?: DrillResult }

export default function VocabSession() {
  const { situationId = '' } = useParams()
  return <Words key={situationId} situationId={situationId} />
}

/** Picture and word in front, meaning and example behind. The hidden side is really hidden (iOS ignores backface-visibility here). */
function FlashCard({ word, flipped, onFlip }: { word: Word; flipped: boolean; onFlip: () => void }) {
  return (
    <div className={`flash${flipped ? ' flipped' : ''}`}>
      <div className="flash-inner">
        <button type="button" className="flash-face front" onClick={onFlip} aria-hidden={flipped} tabIndex={flipped ? -1 : 0} aria-label={`${word.word}. Lật thẻ xem nghĩa`}>
          <span className="wd-emoji xl" aria-hidden="true">{word.emoji}</span>
          <span className="flash-word" lang="en">{word.word}</span>
          <span className="flash-ipa">{word.ipa}</span>
          <span className="nd-sub">{POS_LABEL[word.pos] ?? word.pos}</span>
        </button>
        <div className="flash-face back" aria-hidden={!flipped} onClick={onFlip}>
          <div className="row">
            <span className="wd-emoji" aria-hidden="true">{word.emoji}</span>
            <div className="grow"><strong className="flash-vi">{word.vi}</strong><span className="nd-sub" lang="en">{word.word} {word.ipa}</span></div>
          </div>
          <div className="flash-example">
            <p lang="en"><HighlightedSentence sentence={word.example} word={word.word} /></p>
            <p className="nd-sub">{word.exampleVi}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Words({ situationId }: { situationId: string }) {
  const navigate = useNavigate()
  const once = useOnce()
  const back = () => navigate(`/vocab/${situationId}`)
  const [meta, setMeta] = useState<SituationMeta | null>(null)
  const [bank, setBank] = useState<Word[] | null>(null)
  const [missing, setMissing] = useState(false)
  const [words, setWords] = useState<Word[]>([])
  const [steps, setSteps] = useState<WordStep[]>([])
  const [practice, setPractice] = useState(false)
  const [at, setAt] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [combo, setCombo] = useState(0)
  const [xp, setXp] = useState(0)
  const [missed, setMissed] = useState<Set<string>>(new Set())
  const [known, setKnown] = useState<Set<string>>(new Set())
  const [left, setLeft] = useState(0)
  const heard = useRef('')

  const load = useCallback(async (weakest = false) => {
    try {
      const [set, settings, cards, idx] = await Promise.all([loadVocab(situationId), getSettings(), db.cards.toArray(), loadDeckIndex().catch(() => null)])
      if (!set?.words?.length) return setMissing(true)
      const level = new Map<string, number>(cards.filter(isWordCard).map((c: Card) => [c.id, c.level]))
      const size = Math.max(3, settings.newPerDay || 5) * 2
      const fresh = set.words.filter(w => !level.get(w.id))
      const list = weakest ? [...set.words].sort((a, b) => (level.get(a.id) ?? 0) - (level.get(b.id) ?? 0)).slice(0, size) : fresh.slice(0, size)
      setMeta(idx?.situations.find(s => s.id === situationId) ?? null)
      setBank(set.words); setWords(list); setPractice(weakest); setLeft(fresh.length - list.length)
      setSteps(buildWordSteps(list.length)); setAt(0); setFlipped(false); setAnswer(null); setCombo(0); setXp(0); setMissed(new Set()); setKnown(new Set())
      heard.current = ''
      prefetchSpeech(list.slice(0, 5).map(w => w.word))
    } catch { setMissing(true) }
  }, [situationId])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const step = steps[at]
  const word = step ? words[step.word] : undefined

  useEffect(() => {
    if (!step || !word) return
    const key = `${at}-${word.id}`
    if (heard.current === key) return
    heard.current = key
    if (step.kind === 'card' || step.kind === 'listen') void speak(word.word)
    if (step.kind === 'say') void speak(word.example)
    if (step.kind === 'card') prefetchSpeech([word.example, words[step.word + 1]?.word ?? ''].filter(Boolean))
  }, [at, step, word, words])

  const choices = useMemo(() => {
    if (!word || !bank || !step) return []
    return step.kind === 'listen' ? buildWordChoices(word, bank, 'vi', 4) : step.kind === 'meaning' ? buildWordChoices(word, bank, 'word', 4) : []
  }, [word, bank, step])
  const blank = useMemo(() => (word && step?.kind === 'fill' ? makeWordBlank(word.example, word.word) : null), [word, step])

  if (missing) return (
    <SessionShell onClose={back} foot={<button type="button" className="btn primary block" onClick={() => navigate('/vocab')}>Chọn chủ đề khác</button>}>
      <FinishCard art="cat-pout" celebrate={false} title="Chưa mở được bộ từ" sub="Kiểm tra mạng rồi quay lại, hoặc chọn chủ đề khác nhé." />
    </SessionShell>
  )
  if (!bank) return <SessionShell onClose={back}><p className="muted" style={{ textAlign: 'center' }}>Đang mở bộ từ…</p></SessionShell>
  if (!words.length) return (
    <SessionShell onClose={back} foot={<>
      <button type="button" className="btn primary block" onClick={() => navigate(`/learn/${situationId}`)}>Học câu của chủ đề này</button>
      <button type="button" className="btn block" onClick={() => void load(true)}>Luyện lại từ còn yếu</button>
    </>}>
      <FinishCard art="trophy" celebrate={false} title="Hết từ mới rồi" sub={`Bạn đã học đủ ${bank.length} từ của "${meta?.titleVi ?? 'chủ đề này'}".`} />
    </SessionShell>
  )
  if (at >= steps.length) {
    const learned = words.filter(w => !known.has(w.id))
    return (
      <SessionShell onClose={back} foot={<>
        <button type="button" className="btn primary block" onClick={() => navigate(`/learn/${situationId}`)}>Ghép vào câu nói</button>
        <div className="row">
          {left > 0 && !practice && <button type="button" className="btn grow" onClick={() => void load()}>Học tiếp {left} từ</button>}
          <button type="button" className="btn grow" onClick={() => navigate('/')}>Về trang chủ</button>
        </div>
      </>}>
        <FinishCard art={missed.size ? 'cat-happy' : 'party'} title={missed.size ? 'Xong bộ từ!' : 'Không sai từ nào!'} sub={meta?.titleVi}
          stats={[{ value: learned.length, label: practice ? 'từ đã luyện' : 'từ mới' }, { value: learned.length - missed.size, label: 'đúng ngay' }, { value: `+${xp}`, label: 'XP' }]} />
        <ul className="fin-list">
          {learned.map(w => (
            <li key={w.id}>
              <span className="wd-emoji sm" aria-hidden="true">{w.emoji}</span>
              <div className="grow"><strong lang="en">{w.word}</strong><span>{w.vi}</span></div>
              <SpeakerButton text={w.word} />
            </li>
          ))}
        </ul>
      </SessionShell>
    )
  }
  if (!step || !word) return null

  const go = () => { setAnswer(null); setAttempt(0); setFlipped(false); setAt(i => i + 1) }
  const flip = () => { sfx.flip(); if (!flipped) void speak(word.example); setFlipped(f => !f) }
  const answered = (ok: boolean, drill?: DrillResult) => {
    if (answer) return
    setAnswer({ ok, drill }); setCombo(c => (ok ? c + 1 : 0))
    if (step.kind === 'meaning') void speak(word.word)
    if (step.kind === 'fill') void speak(word.example)
  }

  const next = () => once(async () => {
    if (answer && !answer.ok && step.kind !== 'say') setSteps(s => repeatWord(s, at))
    if (step.kind === 'fill' && answer && !step.again) {
      if (!answer.ok) setMissed(m => new Set(m).add(word.id))
      const card = await wordCard(word, situationId)
      // Practising words that are not due yet must not push their schedule around.
      if (!practice) { await db.cards.put(grade(card, answer.ok)); await bump({ learned: 1, xp: 5 }); setXp(x => x + 5) }
      else { await bump({ xp: 2 }); setXp(x => x + 2) }
    }
    if (step.kind === 'say' && answer?.ok) { await bump({ xp: 3 }); setXp(x => x + 3) }
    go()
  })

  const skip = () => once(async () => {
    await db.cards.put(markKnown(await wordCard(word, situationId)))
    sfx.flip()
    setKnown(k => new Set(k).add(word.id)); setSteps(dropWord(steps, at)); setAnswer(null); setFlipped(false)
  })

  const key = `${at}-${attempt}-${word.id}`
  return (
    <SessionShell progress={at / steps.length} combo={combo} dirty={at > 0} leaveNote="Từ đã điền xong vẫn được lưu và lên lịch ôn." onClose={back}
      label={TITLE[step.kind]} counter={step.again ? 'Hỏi lại' : `Từ ${step.word + 1}/${words.length}`}
      foot={step.kind === 'card' ? <>
        {flipped
          ? <button type="button" className="btn primary block" onClick={() => void next()}>Nhớ rồi, luyện thử</button>
          : <button type="button" className="btn primary block" onClick={flip}>Lật xem nghĩa</button>}
        <button type="button" className="link-btn" onClick={() => void skip()}>Từ này mình biết rồi, bỏ qua</button>
      </> : undefined}>

      {step.kind === 'card' && <>
        <FlashCard key={key} word={word} flipped={flipped} onFlip={flip} />
        <SoundButtons text={flipped ? word.example : word.word} label={flipped ? 'Nghe câu' : 'Nghe từ'} />
      </>}
      {step.kind === 'listen' && <ChoiceExercise key={key} choices={choices} locked={!!answer} onResult={ok => answered(ok)} prompt={<SoundButtons text={word.word} label="Nghe lại" />} />}
      {step.kind === 'meaning' && (
        <ChoiceExercise key={key} choices={choices} locked={!!answer} onResult={ok => answered(ok)}
          prompt={<div className="wd-prompt"><span className="wd-emoji" aria-hidden="true">{word.emoji}</span><p className="nd-prompt">{word.vi}</p></div>} />
      )}
      {blank && (
        <FillExercise key={key} {...blank} locked={!!answer} check={t => checkWordBlank(t, word.word, blank.blank)} onResult={ok => answered(ok)} hint={word.exampleVi}
          prompt={<div className="wd-prompt"><span className="wd-emoji" aria-hidden="true">{word.emoji}</span><p className="nd-prompt">{word.vi}</p></div>} />
      )}
      {step.kind === 'say' && (
        <div className="nd-step-card" key={key}>
          <p className="nd-phrase-en" lang="en"><HighlightedSentence sentence={word.example} word={word.word} /></p>
          <p className="nd-vi">{word.exampleVi}</p>
          <SoundButtons text={word.example} label="Nghe mẫu" />
          {!answer && <SpeakDrill target={word.example} mode="repeat" placeholder="Gõ lại câu trên…" onResult={d => answered(d.ok, d)} />}
          {!answer && <button type="button" className="link-btn" onClick={go}>Để sau</button>}
        </div>
      )}

      {answer && (
        <FeedbackSheet key={`fb-${key}`} ok={answer.ok} onNext={() => void next()} onRetry={answer.drill ? () => { setAnswer(null); setAttempt(n => n + 1) } : undefined}>
          {answer.drill ? <SpeakResult target={word.example} result={answer.drill} /> : (
            <div className="fb-answer">
              <span className="wd-emoji sm" aria-hidden="true">{word.emoji}</span>
              <div className="grow"><strong lang="en">{word.word}</strong><em>{word.ipa}</em><span>{word.vi}</span></div>
              <SpeakerButton text={word.word} />
            </div>
          )}
        </FeedbackSheet>
      )}
    </SessionShell>
  )
}
