import { useCallback, useEffect, useRef, useState } from 'react'
import { AiError, checkSpeech, type SpeakCheck } from '../core/ai'
import { speak } from '../core/speech'
import { diff, markWords } from '../core/text'
import Icon from './Icon'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'

export interface DrillResult {
  ok: boolean
  /** Missing when the AI was unreachable and the learner judged themselves. */
  check?: SpeakCheck
  /** The learner's own recording, playable until the drill is unmounted or retried. */
  mineUrl?: string
  viaVoice: boolean
}

interface Props {
  target: string
  mode: 'repeat' | 'translate'
  placeholder?: string
  onResult: (r: DrillResult) => void
}

/**
 * Say a sentence and get it checked. When the AI cannot answer (offline, daily quota) the learner is never stuck:
 * they compare their own recording with the model clip and judge themselves.
 */
export default function SpeakDrill({ target, mode, placeholder, onResult }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mine, setMine] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const urls = useRef<string[]>([])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const list = urls.current
    return () => { alive.current = false; list.forEach(u => URL.revokeObjectURL(u)) }
  }, [])

  const submit = useCallback(async (sub: SpeakSubmission) => {
    setBusy(true); setError(null)
    const viaVoice = sub.kind === 'audio'
    const url = viaVoice ? sub.url : undefined
    if (url) { urls.current.push(url); setMine(url) }
    try {
      const check = await checkSpeech(target, viaVoice ? { audio: sub.audio } : { text: sub.text }, mode)
      if (alive.current) onResult({ ok: check.understood, check, mineUrl: url, viaVoice })
    } catch (err) {
      if (!alive.current) return
      if (sub.kind === 'text') {
        // Typed answers can be compared on the device.
        const d = diff(target, sub.text)
        return onResult({ ok: d.score >= 0.7, viaVoice: false, check: { heard: sub.text, score: d.score, understood: d.score >= 0.7, wrongWords: d.marks.filter(m => !m.ok).map(m => m.word) } })
      }
      setError(err instanceof AiError ? err.message : 'AI chưa chấm được lần này.')
    } finally { if (alive.current) setBusy(false) }
  }, [target, mode, onResult])

  if (error && mine) {
    return (
      <div className="sp-self">
        <p className="sp-error" role="alert">{error} Bạn tự so với câu mẫu nhé.</p>
        <div className="row">
          <button type="button" className="btn grow" onClick={() => void playMine(mine)}><Icon name="user" /> Giọng mình</button>
          <button type="button" className="btn sun grow" onClick={() => void speak(target)}><Icon name="speaker" /> Câu mẫu</button>
        </div>
        <div className="row">
          <button type="button" className="btn grow" onClick={() => onResult({ ok: false, mineUrl: mine, viaVoice: true })}>Chưa giống</button>
          <button type="button" className="btn good grow" onClick={() => onResult({ ok: true, mineUrl: mine, viaVoice: true })}>Khá giống</button>
        </div>
        <button type="button" className="link-btn" onClick={() => { setError(null); setMine(null); setRound(r => r + 1) }}>Nói lại</button>
      </div>
    )
  }
  return <SpeakInput key={round} busy={busy} placeholder={placeholder} onSubmit={s => void submit(s)} />
}

let mineAudio: HTMLAudioElement | undefined
/** Play the learner's own recording. */
export async function playMine(url: string) {
  mineAudio ??= new Audio()
  mineAudio.src = url
  await mineAudio.play().catch(() => {})
}

/** Word-by-word marks, one tip, and "my voice vs the model" buttons. */
export function SpeakResult({ target, result }: { target: string; result: DrillResult }) {
  const { check, mineUrl } = result
  const marks = check?.heard ? markWords(target, check.heard) : []
  return (
    <div className="sp-result">
      {marks.length > 0 && (
        <p className="sp-marks" aria-label="Kết quả từng từ">
          {marks.map((m, i) => <span key={i} className={m.ok ? 'ok' : 'no'}>{m.word}</span>)}
        </p>
      )}
      {check && !check.heard && <p className="small" style={{ margin: 0 }}>AI không nghe rõ câu nào. Nói gần micro hơn một chút nhé.</p>}
      {check?.tip && <p className="sp-tip"><Icon name="bulb" size={18} /><span>{check.tip}</span></p>}
      <div className="row">
        {mineUrl && <button type="button" className="chip" onClick={() => void playMine(mineUrl)}><Icon name="user" size={18} /> Giọng mình</button>}
        <button type="button" className="chip" onClick={() => void speak(target)}><Icon name="speaker" size={18} /> Câu mẫu</button>
      </div>
    </div>
  )
}
