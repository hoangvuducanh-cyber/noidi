import { useState } from 'react'
import { bump } from '../../core/db'
import type { Slot } from '../../core/types'
import { FeedbackSheet, SoundButtons } from '../../ui/Session'
import SpeakDrill, { SpeakResult, type DrillResult } from '../../ui/SpeakDrill'

/** Optional extra: swap one part of the sentence and say the new one, checked like any other sentence. */
export default function SwapDrill({ slot, onClose }: { slot: Slot; onClose: () => void }) {
  const [option, setOption] = useState(slot.options[0])
  const [result, setResult] = useState<DrillResult | null>(null)
  const [round, setRound] = useState(0)
  const [before, after = ''] = slot.pattern.split('___')
  const target = slot.pattern.replace('___', option)
  return (
    <div className="nd-overlay solid" role="dialog" aria-modal="true" aria-label="Thay từ trong câu">
      <div className="nd-dialog">
        <h2 style={{ margin: 0 }}>Đổi thành câu của bạn</h2>
        <p className="nd-phrase-en" lang="en">{before}<span className="hl">{option}</span>{after}</p>
        <div className="nd-chip-wrap">
          {slot.options.map(o => (
            <button key={o} type="button" className={`chip${o === option ? ' on' : ''}`} aria-pressed={o === option} disabled={!!result}
              onClick={() => { setOption(o); setRound(r => r + 1) }}>{o}</button>
          ))}
        </div>
        <SoundButtons text={target} label="Nghe câu mới" />
        {!result && <SpeakDrill key={round} target={target} mode="repeat" placeholder={target} onResult={r => { setResult(r); if (r.ok) void bump({ xp: 3 }) }} />}
        {!result && <button type="button" className="link-btn" onClick={onClose}>Thôi, sang câu tiếp</button>}
      </div>
      {result && (
        <FeedbackSheet ok={result.ok} onNext={onClose} onRetry={() => { setResult(null); setRound(r => r + 1) }}>
          <SpeakResult target={target} result={result} />
        </FeedbackSheet>
      )}
    </div>
  )
}
