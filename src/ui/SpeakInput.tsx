import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { startRecording, type Recorder } from '../core/speech'
import Icon from './Icon'

export type SpeakSubmission =
  | { kind: 'audio'; audio: Blob; url: string }
  | { kind: 'text'; text: string }

const QUIET = 'quiet' // the learner prefers typing (crowded place); shared by every session
export const isQuiet = () => localStorage.getItem(QUIET) === '1'
export const setQuiet = (on: boolean) => localStorage.setItem(QUIET, on ? '1' : '0')

const MAX_SECONDS = 20
const BARS = 21

/** Live bars that follow the voice; drawn straight to the DOM so React does not re-render 60 times a second. */
export function Meter({ recorder }: { recorder: Recorder }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const history = new Array<number>(BARS).fill(0)
    let last = 0
    const tick = (t: number) => {
      if (t - last > 55) {
        last = t
        history.push(recorder.level()); history.shift()
        const bars = ref.current?.children
        if (bars) for (let i = 0; i < BARS; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.12, history[i])})`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [recorder])
  return <div className="sp-meter" ref={ref} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</div>
}

/** Tap once to record, tap again to send. Stops by itself after MAX_SECONDS and never leaves the mic open. */
export function useMic(onAudio: (audio: Blob, url: string) => void, onUnavailable: () => void) {
  const [recorder, setRecorder] = useState<Recorder | null>(null)
  const [opening, setOpening] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const live = useRef<Recorder | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; live.current?.cancel(); live.current = null }
  }, [])

  const finish = useCallback(async () => {
    const rec = live.current
    if (!rec) return
    live.current = null
    setRecorder(null)
    const out = await rec.stop()
    if (!alive.current) return URL.revokeObjectURL(out.url)
    if (out.blob.size < 1200) {
      URL.revokeObjectURL(out.url)
      return setError('Chưa nghe thấy gì. Chạm micro, nói xong rồi chạm lần nữa nhé.')
    }
    onAudio(out.blob, out.url)
  }, [onAudio])

  useEffect(() => {
    if (!recorder) return
    const id = window.setInterval(() => setSeconds(s => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [recorder])
  useEffect(() => {
    if (!recorder || seconds < MAX_SECONDS) return
    const id = window.setTimeout(() => void finish(), 0)
    return () => window.clearTimeout(id)
  }, [recorder, seconds, finish])

  async function toggle() {
    if (opening) return
    if (live.current) return void finish()
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Trình duyệt này không ghi âm được, bạn gõ phím thay nhé.')
      return onUnavailable()
    }
    setOpening(true)
    try {
      const rec = await startRecording()
      if (!alive.current) return rec.cancel() // left the screen while iOS was asking for permission
      live.current = rec
      setSeconds(0)
      setRecorder(rec)
    } catch (err) {
      if (!alive.current) return
      const denied = err instanceof DOMException && err.name === 'NotAllowedError'
      setError(denied
        ? 'Micro đang bị chặn. Mở Cài đặt iPhone, vào Safari rồi Micro để cho phép, hoặc gõ phím thay.'
        : 'Không mở được micro lúc này, bạn gõ phím thay nhé.')
      onUnavailable()
    } finally { if (alive.current) setOpening(false) }
  }
  return { recorder, seconds, error, clearError: () => setError(null), toggle }
}

interface Props {
  busy?: boolean
  placeholder?: string
  onSubmit: (sub: SpeakSubmission) => void
}

/** Tap to talk, tap to stop. Typing is always available for crowded places or a blocked mic. */
export default function SpeakInput({ busy = false, placeholder = 'Gõ câu tiếng Anh…', onSubmit }: Props) {
  const [typing, setTyping] = useState(isQuiet)
  const [text, setText] = useState('')
  const { recorder, seconds, error: micError, clearError, toggle } = useMic(
    useCallback((audio, url) => onSubmit({ kind: 'audio', audio, url }), [onSubmit]),
    useCallback(() => setTyping(true), []),
  )

  function submitText(e: FormEvent) {
    e.preventDefault()
    const t = text.trim()
    if (t && !busy) onSubmit({ kind: 'text', text: t })
  }

  return (
    <div className="sp-input">
      {micError && <p className="sp-error" role="alert">{micError}</p>}
      {typing ? (
        <form className="stack" onSubmit={submitText}>
          <input className="input" type="text" value={text} onChange={e => setText(e.target.value)} placeholder={placeholder}
            aria-label="Câu tiếng Anh của bạn" autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} enterKeyHint="done" />
          <div className="row">
            <button type="button" className="btn" disabled={busy} onClick={() => { clearError(); setQuiet(false); setTyping(false) }}>
              <Icon name="mic" /> Nói
            </button>
            <button type="submit" className="btn primary grow" disabled={!text.trim() || busy}>{busy ? 'Đang chấm…' : 'Kiểm tra'}</button>
          </div>
        </form>
      ) : (
        <>
          {recorder ? <Meter recorder={recorder} /> : <div className="sp-meter idle" aria-hidden="true" />}
          <button type="button" className={`btn primary speak-mic-btn${recorder ? ' recording' : ''}${busy ? ' busy' : ''}`}
            onClick={() => void toggle()} disabled={busy} aria-label={recorder ? 'Dừng và chấm' : 'Bắt đầu nói'}>
            <Icon name={recorder ? 'stop' : 'mic'} size={34} />
          </button>
          <span className="sp-hint" role="status">
            {busy ? 'Đang nghe lại câu của bạn…' : recorder ? `Nói xong thì chạm để dừng (${seconds}s)` : 'Chạm rồi nói'}
          </span>
          {!recorder && !busy && (
            <button type="button" className="link-btn" onClick={() => { setQuiet(true); setTyping(true) }}>Không tiện nói? Gõ phím</button>
          )}
        </>
      )}
    </div>
  )
}
