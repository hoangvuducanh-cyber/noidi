/** Shared frame of every focused session (lesson, review, vocab): top bar, body, answer sheet, finish card. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useBlocker } from './useBlocker'
import { Confetti, sfx } from '../core/fx'
import { mascotLine, mascotSrc } from '../core/Mascot'
import { speak } from '../core/speech'
import Icon from './Icon'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.webp`

interface ShellProps {
  /** 0..1 */
  progress?: number
  label?: string
  counter?: string
  combo?: number
  /** Ask before leaving when something would be lost. */
  dirty?: boolean
  leaveNote?: string
  onClose: () => void
  tools?: ReactNode
  foot?: ReactNode
  children: ReactNode
}

export function SessionShell({ progress, label, counter, combo = 0, dirty = false, leaveNote = 'Phần đã làm xong vẫn được lưu.', onClose, tools, foot, children }: ShellProps) {
  const [confirm, setConfirm] = useState(false)
  useBlocker(dirty && !confirm, () => setConfirm(true))
  return (
    <main className="nd-session">
      <div className="nd-session-top">
        <button type="button" className="icon-btn" aria-label="Đóng" onClick={() => (dirty ? setConfirm(true) : onClose())}><Icon name="close" /></button>
        {progress != null && (
          <div className="nd-session-progress grow" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ">
            <i style={{ transform: `scaleX(${Math.max(0.03, Math.min(1, progress))})` }} />
          </div>
        )}
        {combo >= 2 && (
          <span key={combo} className="nd-combo-pill" aria-label={`Đúng ${combo} lần liên tiếp`}>
            <img src={iconSrc('flame')} width={18} height={18} alt="" draggable={false} />{combo}
          </span>
        )}
        {tools}
      </div>
      {(label || counter) && (
        <div className="nd-session-meta">
          {label && <h1 className="nd-step-title">{label}</h1>}
          {counter && <span className="nd-counter">{counter}</span>}
        </div>
      )}
      <div className="nd-session-body">{children}</div>
      {foot && <div className="nd-session-foot">{foot}</div>}
      {confirm && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Dừng giữa chừng?">
          <div className="nd-dialog">
            <h2 style={{ margin: 0 }}>Dừng ở đây?</h2>
            <p className="muted" style={{ margin: 0 }}>{leaveNote}</p>
            <div className="row">
              <button type="button" className="btn grow" onClick={onClose}>Thoát</button>
              <button type="button" className="btn primary grow" onClick={() => setConfirm(false)}>Học tiếp</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

/** Listen + slow, side by side. */
export function SoundButtons({ text, label = 'Nghe' }: { text: string; label?: string }) {
  return (
    <div className="row">
      <button type="button" className="btn sun grow" onClick={() => void speak(text)}><Icon name="speaker" /> {label}</button>
      <button type="button" className="btn" onClick={() => void speak(text, 0.75)}><Icon name="slow" /> Chậm</button>
    </div>
  )
}

export function SpeakerButton({ text, label }: { text: string; label?: string }) {
  return (
    <button type="button" className="icon-btn" aria-label={label ?? `Nghe: ${text}`} onClick={e => { e.stopPropagation(); void speak(text) }}><Icon name="speaker" /></button>
  )
}

const GOOD = ['Chuẩn rồi!', 'Đúng rồi!', 'Ngon lành!', 'Quá mượt!']
const BAD = ['Chưa đúng', 'Trượt xíu thôi', 'Gần được rồi']
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

interface FeedbackProps {
  ok: boolean
  children?: ReactNode
  onNext: () => void
  nextLabel?: string
  /** Offered next to the main button, e.g. "Nói lại". */
  onRetry?: () => void
  retryLabel?: string
}
/** Slides up over the bottom of the screen after an answer; the way forward is always in the same place. */
export function FeedbackSheet({ ok, children, onNext, nextLabel = 'Tiếp tục', onRetry, retryLabel = 'Nói lại' }: FeedbackProps) {
  const [title] = useState(() => pick(ok ? GOOD : BAD))
  const [art] = useState(() => pick(ok ? ['cat-happy', 'van-sword'] : ['cat-weary', 'monocle']))
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (ok) sfx.correct(); else sfx.wrong() }, [ok])
  useEffect(() => { btn.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className={`fb-sheet ${ok ? 'good' : 'bad'}`} role="status">
      <div className="fb-inner">
        <div className="fb-head">
          <img src={mascotSrc(art)} width={72} height={72} alt="" draggable={false} />
          <strong>{title}</strong>
        </div>
        {children}
        <div className="row">
          {onRetry && <button type="button" className="btn grow" onClick={onRetry}>{retryLabel}</button>}
          <button ref={btn} type="button" className={`btn ${ok ? 'good' : 'primary'} grow`} onClick={onNext}>{nextLabel}</button>
        </div>
      </div>
    </div>
  )
}

export interface FinishStat { value: string | number; label: string }
/** One celebration screen for all sessions. */
export function FinishCard({ art = 'party', title, sub, stats, celebrate = true }: { art?: string; title: string; sub?: ReactNode; stats?: FinishStat[]; celebrate?: boolean }) {
  const [line] = useState(() => mascotLine('done'))
  useEffect(() => { if (celebrate) sfx.done() }, [celebrate])
  return (
    <>
      {celebrate && <Confetti />}
      <section className="fin">
        <img className="sticker fin-art" src={mascotSrc(art)} width={168} height={168} alt="" draggable={false} />
        <h1 className="fin-title">{title}</h1>
        {sub && <p className="fin-sub">{sub}</p>}
        {stats && (
          <dl className="fin-stats">
            {stats.map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
        )}
        {celebrate && <p className="fin-line">{line}</p>}
      </section>
    </>
  )
}

/** Run an async step once even if the button is tapped twice. */
export function useOnce() {
  const busy = useRef(false)
  return async (fn: () => Promise<void> | void) => {
    if (busy.current) return
    busy.current = true
    try { await fn() } finally { busy.current = false }
  }
}
