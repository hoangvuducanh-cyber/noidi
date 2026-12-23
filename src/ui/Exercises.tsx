/** Answerable exercises. Each reports exactly once per attempt; the parent shows the FeedbackSheet. */
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { sfx } from '../core/fx'
import { sameSentence, toTiles } from '../core/text'
import { shuffleDistinct } from '../screens/learn/lessonHelpers'
import Icon from './Icon'

export function BuildExercise({ target, prompt, locked, onResult }: { target: string; prompt: ReactNode; locked: boolean; onResult: (ok: boolean, built: string) => void }) {
  const tiles = useMemo(() => shuffleDistinct(toTiles(target).map((text, id) => ({ id, text }))), [target])
  const [placed, setPlaced] = useState<typeof tiles>([])
  const used = new Set(placed.map(t => t.id))
  const full = placed.length === tiles.length
  const built = placed.map(t => t.text).join(' ')
  return (
    <div className="nd-step-card">
      {prompt}
      <div className="nd-build-zone" aria-label="Câu đang ráp">
        {placed.map(t => (
          <button key={t.id} type="button" className="nd-tile" disabled={locked} onClick={() => { sfx.flip(); setPlaced(p => p.filter(x => x.id !== t.id)) }}>{t.text}</button>
        ))}
      </div>
      <div className="nd-chip-wrap" aria-label="Các mảnh để chọn">
        {tiles.map(t => (
          <button key={t.id} type="button" className={`nd-tile${used.has(t.id) ? ' used' : ''}`} disabled={locked || used.has(t.id)}
            onClick={() => { sfx.flip(); setPlaced(p => [...p, t]) }}>{t.text}</button>
        ))}
      </div>
      <button type="button" className="btn primary block" disabled={!full || locked} onClick={() => onResult(sameSentence(built, target), built)}>Kiểm tra</button>
    </div>
  )
}

export function ChoiceExercise({ choices, prompt, locked, onResult }: { choices: { text: string; correct: boolean }[]; prompt: ReactNode; locked: boolean; onResult: (ok: boolean, picked: string) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const done = useRef(false)
  return (
    <div className="nd-step-card">
      {prompt}
      <div className="stack" style={{ gap: 10 }}>
        {choices.map((c, i) => {
          const cls = picked == null ? '' : c.correct ? ' correct' : i === picked ? ' wrong' : ' faded'
          return (
            <button key={i} type="button" className={`nd-choice${cls}`} disabled={locked || picked != null}
              onClick={() => { if (done.current) return; done.current = true; setPicked(i); onResult(c.correct, c.text) }}>
              <span>{c.text}</span>
              {picked != null && c.correct && <Icon name="check" />}
              {i === picked && !c.correct && <Icon name="close" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface FillProps { before: string; blank: string; after: string; prompt?: ReactNode; hint?: string; locked: boolean; check: (typed: string) => boolean; onResult: (ok: boolean, typed: string) => void }
export function FillExercise({ before, blank, after, prompt, hint, locked, check, onResult }: FillProps) {
  const [typed, setTyped] = useState('')
  const [letters, setLetters] = useState(0)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (typed.trim() && !locked) onResult(check(typed), typed.trim())
  }
  return (
    <form className="nd-step-card" onSubmit={submit}>
      {prompt}
      <p className="nd-blank-sentence">
        {before}<span className={`nd-blank-slot${typed ? ' filled' : ''}`} style={{ minWidth: `${Math.max(3, blank.length) * 0.56}em` }}>{typed || blank.slice(0, letters)}</span>{after}
      </p>
      {hint && <p className="nd-sub">{hint}</p>}
      <input className="input" type="text" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Gõ phần còn thiếu" aria-label="Phần còn thiếu"
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={locked} enterKeyHint="done" />
      <div className="row">
        <button type="button" className="btn" disabled={locked || letters >= blank.length} onClick={() => { setTyped(''); setLetters(n => n + (n ? 2 : 1)) }}><Icon name="bulb" /> Gợi ý</button>
        <button type="submit" className="btn primary grow" disabled={!typed.trim() || locked}>Kiểm tra</button>
      </div>
    </form>
  )
}
