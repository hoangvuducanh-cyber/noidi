/** Tiny feedback effects: synthesized sounds (no audio files) and CSS confetti. */
import { onFirstGesture } from './audio-unlock'

let ctx: AudioContext | undefined
onFirstGesture(async () => {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') await ctx.resume()
  return ctx.state === 'running'
})
const muted = () => localStorage.getItem('sfx') === 'off'
export const setMuted = (off: boolean) => localStorage.setItem('sfx', off ? 'off' : 'on')

function tone(freqs: number[], dur = 0.09, type: OscillatorType = 'sine', gain = 0.12) {
  if (muted()) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume() // iOS suspends it after a call or a trip to the background
    const t0 = ctx.currentTime
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = type; o.frequency.value = f
      const t = t0 + i * dur
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.8)
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + dur * 2)
    })
  } catch { /* audio unavailable: effects are optional */ }
}

export const sfx = {
  correct: () => tone([660, 880], 0.08, 'triangle'),
  wrong: () => tone([220, 180], 0.12, 'square', 0.05),
  flip: () => tone([520], 0.05, 'sine', 0.06),
  levelUp: () => tone([523, 659, 784, 1047], 0.09, 'triangle'),
  done: () => tone([523, 659, 784, 659, 1047], 0.1, 'triangle'),
}

const COLORS = ['var(--accent)', 'var(--sun)', 'var(--orange)', 'var(--purple)', 'var(--good)', 'var(--bad)']

/** Drop <Confetti/> into a finish screen; it plays once and stays out of the way. */
export function Confetti({ pieces = 40 }: { pieces?: number }) {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => (
        <i key={i} style={{
          left: `${Math.random() * 100}%`, background: COLORS[i % COLORS.length],
          animationDelay: `${Math.random() * 0.6}s`, animationDuration: `${1.6 + Math.random() * 1.4}s`,
          transform: `rotate(${Math.random() * 360}deg)`,
        }} />
      ))}
    </div>
  )
}
