import { useEffect, useRef, useState, type FormEvent } from 'react'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { mascotLine, mascotSrc } from '../../core/Mascot'
import { startRecording, type Recording } from '../../core/speech'
import { diff, type WordMark } from '../../core/text'
import type { VideoLine } from '../../core/types'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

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
  lineMsg: string
}

function useCountUp(target: number, active: boolean) {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!active || target <= 0 || reduced) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 360)
      setVal(Math.round(target * t))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, active, reduced])
  return !active ? 0 : reduced || target <= 0 ? target : val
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
  const [animKey, setAnimKey] = useState(0)

  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)
  const audioUrlsRef = useRef<string[]>([])

  const totalXp = Object.keys(xpAwarded).length * 2
  const displayXp = useCountUp(totalXp, finished)

  useEffect(() => {
    if (finished) sfx.done()
  }, [finished])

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
    const isPerfect = avg >= 90

    return (
      <div className="stack" style={{ gap: 14 }}>
        <Confetti />
        <div className="mc-finish">
          <div className="mc-finish-inner">
            <img
              className="sticker mc-finish-sticker"
              src={mascotSrc(isPerfect ? 'party' : 'cat-happy')}
              width={112}
              height={112}
              alt=""
              draggable={false}
            />
            <span className="label">HOÀN THÀNH NÓI THEO</span>
            <h2 className="mc-finish-title">
              {isPerfect ? 'Phát âm chuẩn quá!' : 'Hoàn thành lượt nói theo!'}
            </h2>
            <p className="mc-finish-sub">
              Bạn đã nói theo {completedCount}/{lines.length} câu
            </p>
          </div>
        </div>

        <div className="mc-finish-stats">
          <div className="tile tile-mint mc-stat-chip">
            <div className="mc-stat-val">{avg}%</div>
            <div className="mc-stat-lbl">Độ chuẩn</div>
          </div>
          <div className="tile tile-sky mc-stat-chip">
            <div className="mc-stat-val">{completedCount}/{lines.length}</div>
            <div className="mc-stat-lbl">Câu đã nói</div>
          </div>
          <div className="tile tile-gold mc-stat-chip">
            <div className="mc-stat-val">+{displayXp}</div>
            <div className="mc-stat-lbl">XP</div>
          </div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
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
          <button type="button" className="btn sun block" onClick={onBackToList}>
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
      const lineMsg = mascotLine(check.understood ? 'correct' : 'wrong')
      if (check.understood) sfx.correct()
      else sfx.wrong()
      setAnimKey(k => k + 1)
      setResults(prev => ({ ...prev, [activeIndex]: { check, marks, audioUrl, lineMsg } }))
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
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="listen-mode-chip shadow">Nói theo</span>
        <span className="tag">{completedCount}/{lines.length} xong</span>
      </div>

      <div className="row">
        <span className="small muted" style={{ fontWeight: 800 }}>
          Câu {activeIndex + 1}/{lines.length}
        </span>
        <div className="listen-progress grow"><i style={{ width: `${pct}%` }} /></div>
      </div>

      <div className="listen-card">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="caption">Nghe rồi nói theo câu này</div>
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
          className="btn sun block"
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
            className={`btn primary speak-mic-btn mic-big${recording ? ' recording' : ''}${promptReady && !recording ? ' prompt' : ''}`}
            disabled={checking}
            aria-label={recording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm nói theo'}
            onClick={() => void toggleMic()}
          >
            {recording ? (
              '⏹'
            ) : (
              <img src={iconSrc('mic')} width={32} height={32} alt="" draggable={false} />
            )}
          </button>
          <div className="small" style={{ textAlign: 'center', fontWeight: promptReady ? 800 : 600 }}>
            {checking
              ? 'Đang chấm giọng nói…'
              : recording
                ? 'Đang nghe… bấm lại để dừng và chấm'
                : promptReady
                  ? 'Đến lượt bạn! Bấm micro để nói theo'
                  : 'Bấm micro để ghi âm nói theo'}
          </div>

          <button
            type="button"
            className="btn ghost small"
            style={{ minHeight: 44 }}
            onClick={() => setShowType(v => !v)}
          >
            {showType ? 'Ẩn ô gõ phím' : 'Gõ phím thay'}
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
        <div
          key={animKey}
          className={`listen-result-card ${currentResult.check.understood ? 'good' : 'bad'}`}
        >
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="listen-mascot-row grow">
              <img
                src={mascotSrc(currentResult.check.understood ? 'cat-happy' : 'cat-weary')}
                width={50}
                height={50}
                alt=""
                draggable={false}
              />
              <div className="mascot-bubble">{currentResult.lineMsg}</div>
            </div>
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
          {currentResult.check.tip && <div className="small">💡 {currentResult.check.tip}</div>}

          {currentResult.audioUrl && (
            <audio controls src={currentResult.audioUrl} style={{ width: '100%' }} />
          )}

          <div className="row">
            <button type="button" className="btn" onClick={() => onPlayLine(activeIndex)}>
              Nghe &amp; nói lại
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
