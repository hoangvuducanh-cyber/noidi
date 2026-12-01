import { useEffect, useState, type ReactNode } from 'react'
import { highlightWordInSentence } from './vocabHelpers'

export function ProgressRing({
  value,
  max,
  size = 76,
  stroke = 8,
  color = 'var(--sun)',
  trackColor = 'var(--surface-2)',
  children,
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  color?: string
  trackColor?: string
  children?: ReactNode
}) {
  const radius = (size - stroke) / 2
  const circ = 2 * Math.PI * radius
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  const offset = circ * (1 - ratio)

  return (
    <div className="mv-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.4s ease' }}
        />
      </svg>
      <div className="mv-ring-inner">{children}</div>
    </div>
  )
}

export function XpCountUp({ target, prefix = '+', suffix = ' XP' }: { target: number; prefix?: string; suffix?: string }) {
  const reduced =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [val, setVal] = useState(() => (reduced || target <= 0 ? Math.max(0, target) : 0))

  useEffect(() => {
    if (target <= 0 || reduced) return
    let raf = 0
    const start = performance.now()
    const dur = 500
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setVal(Math.round(target * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, reduced])

  const shown = target <= 0 || reduced ? Math.max(0, target) : val

  return (
    <span className="mv-xp-num">
      {prefix}
      {shown}
      {suffix}
    </span>
  )
}

export function ComboBadge({ combo }: { combo: number }) {
  if (combo < 2) return null
  return (
    <span
      key={combo}
      className={`mv-combo ${combo >= 3 ? 'hot' : ''}`}
      aria-label={`Chuỗi đúng ${combo} liên tiếp`}
    >
      🔥 x{combo}
    </span>
  )
}

export function LevelDots({ level, max = 5 }: { level: number; max?: number }) {
  return (
    <span className="mv-dots" aria-label={`Cấp độ ${level} trên ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < level ? 'on' : ''} />
      ))}
    </span>
  )
}

export function HighlightedSentence({ sentence, word }: { sentence: string; word: string }) {
  const segs = highlightWordInSentence(sentence, word)
  return (
    <>
      {segs.map((seg, i) =>
        seg.highlight ? (
          <span key={i} className="hl">
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  )
}
