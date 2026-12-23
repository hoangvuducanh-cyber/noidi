import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadSituation } from '../../core/content'
import { bump, db, getSettings, saveCard } from '../../core/db'
import { mascotSrc } from '../../core/Mascot'
import { prefetchSpeech, speak } from '../../core/speech'
import { grade, markKnown, markSpoken, newCard } from '../../core/srs'
import { today } from '../../core/text'
import type { Phrase, Situation } from '../../core/types'
import { BuildExercise, FillExercise } from '../../ui/Exercises'
import { FeedbackSheet, FinishCard, SessionShell, SoundButtons, SpeakerButton, useOnce } from '../../ui/Session'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'
import PhraseText from './PhraseText'
import SwapDrill from './SwapDrill'
import { askAgain, buildLessonSteps, checkBlank, dropPhrase, makeBlankExercise, type LessonStep, type LessonStepKind } from './lessonHelpers'

const TITLE: Record<LessonStepKind, string> = {
  listen: 'Nghe và hiểu', shadow: 'Nói theo', build: 'Ráp lại câu', fill: 'Nghe rồi điền', recall: 'Tự nói câu này',
}
type Answer = { ok: boolean; drill?: DrillResult }

export default function LessonSession() {
  const { id = '' } = useParams()
  return <Lesson key={id} id={id} />
}

function Lesson({ id }: { id: string }) {
  const navigate = useNavigate()
  const once = useOnce()
  const [sit, setSit] = useState<Situation | null>(null)
  const [error, setError] = useState('')
  const [phrases, setPhrases] = useState<Phrase[]>([])
  const [steps, setSteps] = useState<LessonStep[]>([])
  const [at, setAt] = useState(0)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [swap, setSwap] = useState(false)
  const [combo, setCombo] = useState(0)
  const [practice, setPractice] = useState(false)
  const [xp, setXp] = useState(0)
  const [spoken, setSpoken] = useState<Set<string>>(new Set())
  const [left, setLeft] = useState(0)
  const heard = useRef('')

  const start = useCallback((list: Phrase[], isPractice: boolean) => {
    setPhrases(list); setPractice(isPractice); setSteps(buildLessonSteps(list.length, isPractice))
    setAt(0); setAnswer(null); setCombo(0); setXp(0); setSpoken(new Set())
    prefetchSpeech(list.slice(0, 3).map(p => p.en))
  }, [])

  const load = useCallback(async () => {
    try {
      const [s, settings, cards] = await Promise.all([loadSituation(id), getSettings(), db.cards.where('situationId').equals(id).toArray()])
      const known = new Set(cards.filter(c => c.level > 0).map(c => c.id))
      const fresh = s.phrases.filter(p => !known.has(p.id))
      const batch = fresh.slice(0, Math.max(1, settings.newPerDay || 5))
      setSit(s); setLeft(fresh.length - batch.length); start(batch, false)
    } catch { setError('Không tải được bài học. Kiểm tra mạng rồi thử lại nhé.') }
  }, [id, start])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  const step = steps[at]
  const phrase = step ? phrases[step.phrase] : undefined
  const isDone = phrases.length > 0 && at >= steps.length

  // Play the sentence when a listening step opens, and have the next ones ready.
  useEffect(() => {
    if (!phrase || !step || (step.kind !== 'listen' && step.kind !== 'fill')) return
    const key = `${at}`
    if (heard.current === key) return
    heard.current = key
    void speak(phrase.en)
    const next = phrases[step.phrase + 1]
    if (next) prefetchSpeech([next.en])
  }, [at, step, phrase, phrases])

  if (error) return (
    <SessionShell onClose={() => navigate('/learn')} foot={<button type="button" className="btn primary block" onClick={() => { setError(''); void load() }}>Thử lại</button>}>
      <div className="nd-step-card"><p style={{ margin: 0 }}>{error}</p></div>
    </SessionShell>
  )
  if (!sit) return <SessionShell onClose={() => navigate('/learn')}><p className="muted" style={{ textAlign: 'center' }}>Đang mở bài…</p></SessionShell>

  if (!phrases.length) return (
    <SessionShell onClose={() => navigate('/learn')} foot={<>
      <button type="button" className="btn primary block" onClick={() => navigate(`/talk/${id}`)}>Nhập vai với AI</button>
      <button type="button" className="btn block" onClick={() => start(sit.phrases, true)}>Nói lại {sit.phrases.length} câu</button>
    </>}>
      <FinishCard art="trophy" celebrate={false} title="Bạn đã học hết bài này" sub={`Đem ${sit.phrases.length} câu của "${sit.titleVi}" ra dùng thử với AI nhé.`} />
    </SessionShell>
  )

  if (isDone) return (
    <SessionShell onClose={() => navigate('/learn')} foot={<>
      <button type="button" className="btn primary block" onClick={() => navigate(`/talk/${id}`)}>Dùng ngay với AI</button>
      <div className="row">
        {left > 0 && !practice && <button type="button" className="btn grow" onClick={() => void load()}>Học tiếp {left} câu</button>}
        <button type="button" className="btn grow" onClick={() => navigate('/')}>Về trang chủ</button>
      </div>
    </>}>
      <FinishCard art={spoken.size === phrases.length ? 'party' : 'cat-love'} title={practice ? 'Luyện xong rồi!' : 'Xong bài!'} sub={sit.titleVi}
        stats={[{ value: phrases.length, label: practice ? 'câu đã luyện' : 'câu mới' }, { value: `${spoken.size}/${phrases.length}`, label: 'tự nói được' }, { value: `+${xp}`, label: 'XP' }]} />
      <ul className="fin-list">
        {phrases.map(p => (
          <li key={p.id}>
            <div className="grow"><strong lang="en">{p.en}</strong><span>{p.vi}</span></div>
            <SpeakerButton text={p.en} />
          </li>
        ))}
      </ul>
    </SessionShell>
  )
  if (!step || !phrase) return null

  const go = () => { setAnswer(null); setSwap(false); setAttempt(0); setAt(i => i + 1) }
  const gain = (n: number) => setXp(x => x + n)
  const answered = (a: Answer) => {
    if (answer) return
    setAnswer(a)
    setCombo(c => (a.ok ? c + 1 : 0))
    if (a.ok && (step.kind === 'build' || step.kind === 'fill')) void speak(phrase.en)
  }

  async function storedCard(p: Phrase) {
    const base = newCard({ id: p.id, en: p.en, vi: p.vi, source: 'lesson', situationId: id })
    await saveCard(base)
    return (await db.cards.get(p.id)) ?? base
  }

  /** Leave the current step; what was learned is stored here, so quitting midway keeps finished sentences. */
  const next = () => once(async () => {
    if (!step || !phrase) return
    if (!practice && (step.kind === 'build' || step.kind === 'fill')) {
      const card = await storedCard(phrase)
      if (card.level === 0) {
        await db.cards.put(grade(card, true))
        await bump({ learned: 1, xp: 10 }); gain(10)
      }
    }
    if (step.kind === 'recall' && answer) {
      if (answer.ok) {
        const card = await storedCard(phrase)
        if (answer.drill?.viaVoice) {
          await db.cards.put(markSpoken(card, today()))
          await bump({ spoken: 1, xp: 5 })
        } else await bump({ xp: 5 })
        gain(5)
        setSpoken(s => new Set(s).add(phrase.id))
      } else setSteps(s => askAgain(s, at))
    }
    go()
  })

  const skip = () => once(async () => {
    await db.cards.put(markKnown(await storedCard(phrase)))
    const rest = dropPhrase(steps, at)
    setSpoken(s => new Set(s).add(phrase.id))
    setSteps(rest); setAnswer(null); setAttempt(0)
    heard.current = ''
  })

  const blank = step.kind === 'fill' ? makeBlankExercise(phrase) : null
  const drill = answer?.drill
  const slot = phrase.slots?.[0]

  return (
    <SessionShell progress={at / steps.length} combo={combo} dirty={at > 0} onClose={() => navigate('/learn')} label={TITLE[step.kind]}
      counter={step.kind === 'recall' ? 'Ôn cuối bài' : `Câu ${step.phrase + 1}/${phrases.length}`}
      foot={!answer && step.kind === 'listen' ? <>
        <button type="button" className="btn primary block" onClick={() => void next()}>Nói theo</button>
        <button type="button" className="link-btn" onClick={() => void skip()}>Câu này mình nói được rồi, bỏ qua</button>
      </> : undefined}>

      {step.kind === 'listen' && (
        <div className="nd-step-card" key={at}>
          <PhraseText phrase={phrase} tap />
          <p className="nd-vi">{phrase.vi}</p>
          <SoundButtons text={phrase.en} label="Nghe lại" />
          {!!phrase.alt?.length && (
            <details className="nd-alts">
              <summary>Cách nói khác</summary>
              {phrase.alt.map(a => <div key={a} className="row"><span className="grow" lang="en">{a}</span><SpeakerButton text={a} /></div>)}
            </details>
          )}
        </div>
      )}

      {step.kind === 'shadow' && (
        <div className="nd-step-card" key={`${at}-${attempt}`}>
          <PhraseText phrase={phrase} />
          <p className="nd-vi">{phrase.vi}</p>
          <SoundButtons text={phrase.en} label="Nghe mẫu" />
          {!answer && <SpeakDrill target={phrase.en} mode="repeat" placeholder="Gõ lại câu trên…" onResult={d => answered({ ok: d.ok, drill: d })} />}
          {!answer && <button type="button" className="link-btn" onClick={go}>Để sau, sang bước tiếp</button>}
        </div>
      )}

      {step.kind === 'build' && (
        <BuildExercise key={`${at}-${attempt}`} target={phrase.en} locked={!!answer} onResult={ok => answered({ ok })} prompt={<p className="nd-prompt">{phrase.vi}</p>} />
      )}

      {blank && (
        <FillExercise key={`${at}-${attempt}`} {...blank} locked={!!answer} check={t => checkBlank(t, blank.blank)} onResult={ok => answered({ ok })}
          prompt={<SoundButtons text={phrase.en} label="Nghe câu" />} hint={phrase.vi} />
      )}

      {step.kind === 'recall' && (
        <div className="nd-step-card" key={`${at}-${attempt}`}>
          <img className="nd-coach" src={mascotSrc('van-study')} width={96} height={96} alt="" draggable={false} />
          <p className="nd-prompt" style={{ textAlign: 'center' }}>{phrase.vi}</p>
          {!answer && <SpeakDrill target={phrase.en} mode="translate" onResult={d => answered({ ok: d.ok, drill: d })} />}
          {!answer && <button type="button" className="link-btn" onClick={() => answered({ ok: false })}>Quên mất rồi, cho xem đáp án</button>}
        </div>
      )}

      {answer && !swap && (
        <FeedbackSheet key={`fb-${at}-${attempt}`} ok={answer.ok} onNext={() => void next()}
          onRetry={drill || (!answer.ok && step.kind !== 'recall') ? () => { setAnswer(null); setAttempt(n => n + 1) } : undefined}
          retryLabel={drill ? 'Nói lại' : 'Làm lại'}>
          {drill && <SpeakResult target={phrase.en} result={drill} />}
          {(!drill || step.kind === 'recall') && (
            <div className="fb-answer"><div className="grow"><strong lang="en">{phrase.en}</strong><span>{phrase.vi}</span></div><SpeakerButton text={phrase.en} /></div>
          )}
          {step.kind === 'recall' && answer.ok && slot && (
            <button type="button" className="link-btn" onClick={() => setSwap(true)}>Thử thay từ để thành câu của mình</button>
          )}
        </FeedbackSheet>
      )}
      {swap && slot && <SwapDrill slot={slot} onClose={() => void next()} />}
    </SessionShell>
  )
}
