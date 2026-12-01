import { useEffect, useRef, useState, type FormEvent } from 'react'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump } from '../../core/db'
import { startRecording, type Recording } from '../../core/speech'
import { diff, type WordMark } from '../../core/text'
import type { VideoLine } from '../../core/types'

interface Props {
  lines: VideoLine[]
  activeIndex: number
  lineEndedTick: number
  savedIds: Record<number, boolean>
  onPlayLine: (index: number) => void
  onSaveLine: (index: number) => void
  onBackToList: () => void
}

interface ShadowResult {
  check: SpeakCheck
  marks: WordMark[]
  audioUrl?: string
}

export default function ShadowingMode({
  lines,
  activeIndex,
  lineEndedTick,
  savedIds,
  onPlayLine,
  onSaveLine,
  onBackToList,
}: Props) {
  const [recording, setRecording] = useState(false)
  const [checking, setChecking] = useState(false)
  const [dismissedTick, setDismissedTick] = useState(lineEndedTick)
  const [showType, setShowType] = useState(false)
  const [typedByLine, setTypedByLine] = useState<Record<number, string>>({})
  const [micError, setMicError] = useState('')
  const [results, setResults] = useState<Record<number, ShadowResult>>({})
  const [xpAwarded, setXpAwarded] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)

  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)
  const audioUrlsRef = useRef<string[]>([])

  const line = lines[activeIndex]
  const currentResult = results[activeIndex]
  const typed = typedByLine[activeIndex] ?? ''
  const promptReady = lineEndedTick > dismissedTick
  const completedCount = Object.keys(results).length

  useEffect(() => {
    const urls = audioUrlsRef.current
    return () => {
      if (recorderRef.current) {
        void recorderRef.current.stop()
        recorderRef.current = null
      }
      urls.forEach(u => URL.revokeObjectURL(u))
    }
  }, [])

  if (!line) return null

  if (finished) {
    const done = Object.values(results)
    const avg = done.length
      ? Math.round((done.reduce((acc, r) => acc + r.check.score, 0) / done.length) * 100)
      : 0

    return (
      <div className="card stack" style={{ textAlign: 'center', padding: '24px 16px' }}>
        <div className="muted small">Hoàn thành luyện nói theo</div>
        <div className="score-ring">{avg}%</div>
        <p className="muted">
          Bạn đã nói theo {completedCount}/{lines.length} câu (+{Object.keys(xpAwarded).length * 2} XP)
        </p>
        <div className="stack">
          <button
            type="button"
            className="btn primary block"
            onClick={() => {
              setResults({})
              setTypedByLine({})
              setFinished(false)
              setDismissedTick(lineEndedTick)
              onPlayLine(0)
            }}
          >
            Luyện lại từ đầu
          </button>
          <button type="button" className="btn block" onClick={onBackToList}>
            Quay lại danh sách video
          </button>
        </div>
      </div>
    )
  }

  async function evaluate(said: { audio: Blob } | { text: string }, audioUrl?: string) {
    setChecking(true)
    setMicError('')
    try {
      const check = await checkSpeech(line.text, said, 'repeat')
      const marks = diff(line.text, check.heard).marks
      setResults(prev => ({ ...prev, [activeIndex]: { check, marks, audioUrl } }))
      setDismissedTick(lineEndedTick)
      if (!xpAwarded[activeIndex]) {
        setXpAwarded(prev => ({ ...prev, [activeIndex]: true }))
        void bump({ xp: 2 })
      }
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Không kiểm tra được giọng nói. Hãy thử lại hoặc gõ phím thay.')
    } finally {
      setChecking(false)
    }
  }

  async function toggleMic() {
    setMicError('')
    if (recording) {
      const rec = recorderRef.current
      recorderRef.current = null
      setRecording(false)
      if (!rec) return
      const out = await rec.stop()
      audioUrlsRef.current.push(out.url)
      await evaluate({ audio: out.blob }, out.url)
      return
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ ghi âm.')
      }
      recorderRef.current = await startRecording()
      setRecording(true)
      setDismissedTick(lineEndedTick)
    } catch {
      setMicError('Không mở được micro (có thể bạn đã chặn quyền). Dùng nút "Gõ phím thay" bên dưới nhé.')
      setShowType(true)
    }
  }

  async function handleTypeSubmit(e: FormEvent) {
    e.preventDefault()
    if (!typed.trim()) return
    await evaluate({ text: typed.trim() })
  }

  const pct = Math.round(((activeIndex + 1) / lines.length) * 100)
  const isSaved = !!savedIds[activeIndex]

  return (
    <div className="stack">
      <div className="row">
        <span className="small muted">Câu {activeIndex + 1} / {lines.length}</span>
        <div className="progress grow"><i style={{ width: `${pct}%` }} /></div>
        <span className="tag">{completedCount}/{lines.length} xong</span>
      </div>

      <div className="card stack">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="muted small">Nghe rồi nói theo câu này</div>
            <div className="big" style={{ marginTop: 4 }}>{line.text}</div>
          </div>
          <button
            type="button"
            className={`line-save-btn${isSaved ? ' saved' : ''}`}
            aria-label={isSaved ? 'Đã lưu câu vào Sổ tay' : 'Lưu câu vào Sổ tay'}
            onClick={() => onSaveLine(activeIndex)}
          >
            {isSaved ? '✓' : '+'}
          </button>
        </div>

        <button
          type="button"
          className="btn block"
          onClick={() => {
            setDismissedTick(lineEndedTick)
            onPlayLine(activeIndex)
          }}
        >
          🔊 Nghe mẫu câu {activeIndex + 1}
        </button>

        <div className="stack" style={{ alignItems: 'center', paddingTop: 6 }}>
          <button
            type="button"
            className={`mic-big${recording ? ' rec' : ''}${promptReady && !recording ? ' prompt' : ''}`}
            disabled={checking}
            aria-label={recording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm nói theo'}
            onClick={() => void toggleMic()}
          >
            {recording ? '⏹' : '🎙️'}
          </button>
          <div className="small" style={{ textAlign: 'center', fontWeight: promptReady ? 700 : 400 }}>
            {checking
              ? 'Đang chấm giọng nói…'
              : recording
                ? 'Đang nghe… bấm lại để dừng và chấm'
                : promptReady
                  ? 'Đến lượt bạn! Bấm 🎙️ để nói theo'
                  : 'Bấm 🎙️ để ghi âm nói theo'}
          </div>

          <button
            type="button"
            className="btn ghost small"
            style={{ minHeight: 44 }}
            onClick={() => setShowType(v => !v)}
          >
            ⌨️ {showType ? 'Ẩn ô gõ phím' : 'Gõ phím thay'}
          </button>
        </div>

        {micError && <div className="small no">{micError}</div>}

        {showType && (
          <form className="row" onSubmit={e => void handleTypeSubmit(e)}>
            <input
              type="text"
              className="input grow"
              value={typed}
              onChange={e => setTypedByLine(prev => ({ ...prev, [activeIndex]: e.target.value }))}
              placeholder="Gõ lại câu bạn muốn nói…"
              aria-label="Gõ câu thay cho micro"
            />
            <button type="submit" className="btn primary" disabled={!typed.trim() || checking}>
              Chấm
            </button>
          </form>
        )}
      </div>

      {currentResult && (
        <div className="card stack">
          <div className="row">
            <strong>{currentResult.check.understood ? 'Nghe rõ rồi!' : 'Thử nói rõ hơn chút nhé'}</strong>
            <span className={`tag ${currentResult.check.score >= 0.7 ? 'ok' : 'no'}`}>
              {Math.round(currentResult.check.score * 100)}%
            </span>
          </div>

          <div className="marks-box" aria-label="Từ đúng và từ sai">
            {currentResult.marks.map((m, i) => (
              <span key={`${m.word}-${i}`} className={`mark-word ${m.ok ? 'ok' : 'no'}`}>
                {m.word}
              </span>
            ))}
          </div>

          <div className="small muted">
            Nghe được: <span style={{ color: 'var(--text)' }}>{currentResult.check.heard}</span>
          </div>
          {currentResult.check.tip && <div className="small">{currentResult.check.tip}</div>}

          {currentResult.audioUrl && (
            <audio controls src={currentResult.audioUrl} style={{ width: '100%' }} />
          )}

          <div className="row">
            <button type="button" className="btn" onClick={() => onPlayLine(activeIndex)}>
              Nghe & nói lại
            </button>
            <button
              type="button"
              className="btn good grow"
              onClick={() => {
                if (activeIndex + 1 < lines.length) {
                  setDismissedTick(lineEndedTick)
                  onPlayLine(activeIndex + 1)
                } else {
                  setFinished(true)
                }
              }}
            >
              {activeIndex + 1 < lines.length ? 'Câu tiếp theo →' : 'Hoàn thành'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
