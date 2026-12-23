import { useState, type FormEvent } from 'react'
import { bump } from '../../core/db'
import { sfx } from '../../core/fx'
import { diff } from '../../core/text'
import type { VideoLine } from '../../core/types'
import Icon from '../../ui/Icon'
import { FeedbackSheet, FinishCard, SpeakerButton } from '../../ui/Session'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'

/** First letters only: "I'd l___ a c_____". */
const firstLetters = (text: string) => text.replace(/([a-zA-Z0-9])([a-zA-Z0-9']+)/g, (_, a: string, rest: string) => a + '_'.repeat(Math.min(rest.length, 5)))

interface Props {
  mode: 'dictation' | 'shadow'
  lines: VideoLine[]
  at: number
  onPlay: (index: number) => void
  onExit: () => void
}
/** Work through a video line by line: type what you hear, or say it after the speaker. */
export default function LineDrill({ mode, lines, at, onPlay, onExit }: Props) {
  const [typed, setTyped] = useState('')
  const [hint, setHint] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<DrillResult | null>(null)
  const [scores, setScores] = useState<Record<number, number>>({})
  const [finished, setFinished] = useState(false)
  const line = lines[at]
  const done = Object.values(scores)

  if (finished) {
    const avg = Math.round((done.reduce((a, b) => a + b, 0) / Math.max(1, done.length)) * 100)
    return (
      <div className="stack">
        <FinishCard art={avg >= 90 ? 'party' : 'cat-happy'} title={avg >= 90 ? 'Tai thính quá!' : 'Xong một lượt!'}
          stats={[{ value: `${avg}%`, label: 'chính xác' }, { value: done.length, label: 'câu' }, { value: `+${done.length * 2}`, label: 'XP' }]} />
        <button type="button" className="btn primary block" onClick={onExit}>Chọn video khác</button>
        <button type="button" className="btn block" onClick={() => { setScores({}); setFinished(false); onPlay(0) }}>Làm lại từ đầu</button>
      </div>
    )
  }

  function finish(r: DrillResult) {
    setResult(r)
    if (scores[at] == null) void bump({ xp: 2 })
    setScores(s => ({ ...s, [at]: r.check?.score ?? (r.ok ? 0.8 : 0.4) }))
  }
  function check(e: FormEvent) {
    e.preventDefault()
    if (!typed.trim()) return
    const d = diff(line.text, typed)
    finish({ ok: d.score >= 0.8, viaVoice: false, check: { heard: typed.trim(), score: d.score, understood: d.score >= 0.8, wrongWords: [] } })
  }
  const reset = () => { setResult(null); setTyped(''); setHint(false); setAttempt(n => n + 1) }
  const next = () => {
    reset()
    if (at + 1 < lines.length) onPlay(at + 1)
    else setFinished(true)
  }
  return (
    <div className="stack">
      <div className="nd-session-meta"><h2 className="nd-step-title">{mode === 'dictation' ? 'Nghe rồi gõ lại' : 'Nói theo câu này'}</h2><span className="nd-counter">{at + 1}/{lines.length}</span></div>
      <div className="nd-step-card" key={`${mode}-${at}-${attempt}`}>
        <button type="button" className="btn sun block" onClick={() => onPlay(at)}><Icon name="speaker" /> Nghe câu này</button>
        {mode === 'shadow' ? <>
          <p className="nd-phrase-en" lang="en">{line.text}</p>
          {!result && <SpeakDrill target={line.text} mode="repeat" placeholder="Gõ lại câu trên…" onResult={finish} />}
        </> : (
          <form className="stack" onSubmit={check}>
            {hint && <p className="nd-blank-sentence" lang="en">{firstLetters(line.text)}</p>}
            <textarea className="input" rows={3} value={typed} onChange={e => setTyped(e.target.value)} placeholder="Gõ câu bạn nghe được" aria-label="Câu nghe được" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={!!result} />
            <div className="row">
              <button type="button" className="btn" disabled={hint} onClick={() => { sfx.flip(); setHint(true) }}><Icon name="bulb" /> Gợi ý</button>
              <button type="submit" className="btn primary grow" disabled={!typed.trim() || !!result}>Kiểm tra</button>
            </div>
          </form>
        )}
        <button type="button" className="link-btn" onClick={next}>Bỏ qua câu này</button>
      </div>
      {done.length > 0 && <button type="button" className="link-btn" onClick={() => setFinished(true)}>Dừng và xem điểm</button>}
      {result && (
        <FeedbackSheet key={`${at}-${attempt}`} ok={result.ok} onNext={next} nextLabel={at + 1 < lines.length ? 'Câu tiếp theo' : 'Xem điểm'} onRetry={reset} retryLabel="Làm lại">
          <SpeakResult target={line.text} result={result} />
          {mode === 'dictation' && <div className="fb-answer"><div className="grow"><strong lang="en">{line.text}</strong></div><SpeakerButton text={line.text} /></div>}
        </FeedbackSheet>
      )}
    </div>
  )
}
