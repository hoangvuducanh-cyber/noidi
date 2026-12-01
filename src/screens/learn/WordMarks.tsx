import type { SpeakCheck } from '../../core/ai'
import { diff } from '../../core/text'

interface Props {
  target: string
  result: SpeakCheck
  showScore?: boolean
}

export default function WordMarks({ target, result, showScore = true }: Props) {
  const { marks } = diff(target, result.heard)
  const pct = Math.round(result.score * 100)

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">Nghe được: “{result.heard || '…'}”</span>
        {showScore && (
          <strong className={result.understood ? 'ok' : 'no'}>{pct}%</strong>
        )}
      </div>

      {marks.length > 0 && (
        <div className="nd-marks" aria-label="Kết quả từng từ">
          {marks.map((m, i) => (
            <span key={`${m.word}-${i}`} className={`nd-word-mark ${m.ok ? 'ok' : 'no'}`}>
              {m.word}
            </span>
          ))}
        </div>
      )}

      {result.tip && <p className="small" style={{ margin: 0 }}>💡 {result.tip}</p>}
    </div>
  )
}
