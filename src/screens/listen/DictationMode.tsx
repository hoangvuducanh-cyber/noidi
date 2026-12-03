import { useEffect, useState, type FormEvent } from 'react'
import { bump } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { mascotLine, mascotSrc } from '../../core/Mascot'
import { diff, type WordMark } from '../../core/text'
import type { VideoLine } from '../../core/types'

interface Props {
  lines: VideoLine[]
  activeIndex: number
  savedIds: Record<number, boolean>
  onPlayLine: (index: number) => void
  onSelectLine: (index: number) => void
  onSaveLine: (index: number) => void
  onBackToList: () => void
}

interface LineResult {
  marks: WordMark[]
  score: number
  typed: string
  lineMsg: string
}

function firstLetterHint(text: string): string {
  return text
    .split(/\s+/)
    .map(token => {
      const m = token.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9])([a-zA-Z0-9']*)([^a-zA-Z0-9]*)$/)
      if (!m) return token
      const [, pre, first, rest, post] = m
      return `${pre}${first}${'_'.repeat(Math.min(rest.length, 5))}${post}`
    })
    .join(' ')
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

export default function DictationMode({
  lines,
  activeIndex,
  savedIds,
  onPlayLine,
  onSelectLine,
  onSaveLine,
  onBackToList,
}: Props) {
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [hintFor, setHintFor] = useState<number | null>(null)
  const [results, setResults] = useState<Record<number, LineResult>>({})
  const [xpAwarded, setXpAwarded] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)
  const [animKey, setAnimKey] = useState(0)

  const totalXp = Object.keys(xpAwarded).length * 2
  const displayXp = useCountUp(totalXp, finished)

  useEffect(() => {
    if (finished) sfx.done()
  }, [finished])

  const line = lines[activeIndex]
  const currentResult = results[activeIndex]
  const input = drafts[activeIndex] ?? currentResult?.typed ?? ''
  const showHint = hintFor === activeIndex
  const completedCount = Object.keys(results).length

  if (!line) return null

  if (finished) {
    const doneScores = Object.values(results).map(r => r.score)
    const avg = doneScores.length
      ? Math.round((doneScores.reduce((a, b) => a + b, 0) / doneScores.length) * 100)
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
            <span className="label">HOÀN THÀNH CHÉP CHÍNH TẢ</span>
            <h2 className="mc-finish-title">
              {isPerfect ? 'Tai nghe cực bén!' : 'Xong lượt chép chính tả!'}
            </h2>
            <p className="mc-finish-sub">
              Điểm trung bình qua {completedCount}/{lines.length} câu
            </p>
          </div>
        </div>

        <div className="mc-finish-stats">
          <div className="tile tile-mint mc-stat-chip">
            <div className="mc-stat-val">{avg}%</div>
            <div className="mc-stat-lbl">Chính xác</div>
          </div>
          <div className="tile tile-sky mc-stat-chip">
            <div className="mc-stat-val">{completedCount}/{lines.length}</div>
            <div className="mc-stat-lbl">Số câu</div>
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
              setDrafts({})
              setFinished(false)
              setHintFor(null)
              onPlayLine(0)
            }}
          >
            Chép lại từ đầu
          </button>
          <button type="button" className="btn sun block" onClick={onBackToList}>
            Quay lại danh sách video
          </button>
        </div>
      </div>
    )
  }

  function handleCheck(e: FormEvent) {
    e.preventDefault()
    if (!input.trim()) return
    const res = diff(line.text, input)
    const good = res.score >= 0.8
    const lineMsg = mascotLine(good ? 'correct' : 'wrong')
    if (good) sfx.correct()
    else sfx.wrong()
    setAnimKey(k => k + 1)
    setResults(prev => ({ ...prev, [activeIndex]: { ...res, typed: input.trim(), lineMsg } }))
    if (!xpAwarded[activeIndex]) {
      setXpAwarded(prev => ({ ...prev, [activeIndex]: true }))
      void bump({ xp: 2 })
    }
  }

  function handleNext() {
    if (activeIndex + 1 < lines.length) {
      onPlayLine(activeIndex + 1)
    } else {
      setFinished(true)
    }
  }

  const pct = Math.round(((activeIndex + 1) / lines.length) * 100)
  const isSaved = !!savedIds[activeIndex]

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="listen-mode-chip dictation">Chép chính tả</span>
        <span className="tag">{completedCount}/{lines.length} xong</span>
      </div>

      <div className="row">
        <span className="small muted" style={{ fontWeight: 800 }}>
          Câu {activeIndex + 1}/{lines.length}
        </span>
        <div className="listen-progress grow"><i style={{ width: `${pct}%` }} /></div>
      </div>

      <div className="listen-card">
        <div className="row">
          <button
            type="button"
            className="btn sun grow"
            onClick={() => onPlayLine(activeIndex)}
          >
            🔊 Nghe câu {activeIndex + 1}
          </button>
          <button
            type="button"
            className={`line-save-btn${isSaved ? ' saved' : ''}`}
            aria-label={isSaved ? 'Đã lưu câu vào Sổ tay' : 'Lưu câu vào Sổ tay'}
            onClick={() => onSaveLine(activeIndex)}
          >
            {isSaved ? '✓' : '+'}
          </button>
        </div>

        {showHint && !currentResult && (
          <div className="hint-preview" aria-label="Gợi ý chữ cái đầu">
            {firstLetterHint(line.text)}
          </div>
        )}

        <form className="stack" onSubmit={handleCheck}>
          <textarea
            className="input"
            rows={2}
            value={input}
            onChange={e => setDrafts(prev => ({ ...prev, [activeIndex]: e.target.value }))}
            placeholder="Nghe rồi gõ lại câu tiếng Anh bạn nghe được…"
            aria-label="Nhập câu chép chính tả"
          />
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                sfx.flip()
                setHintFor(h => (h === activeIndex ? null : activeIndex))
              }}
            >
              {showHint ? 'Ẩn gợi ý' : 'Gợi ý'}
            </button>
            <button
              type="submit"
              className="btn primary grow"
              disabled={!input.trim()}
            >
              Kiểm tra
            </button>
          </div>
        </form>
      </div>

      {currentResult && (
        <div
          key={animKey}
          className={`listen-result-card ${currentResult.score >= 0.8 ? 'good' : 'bad'}`}
        >
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="listen-mascot-row grow">
              <img
                src={mascotSrc(currentResult.score >= 0.8 ? 'cat-happy' : 'cat-weary')}
                width={50}
                height={50}
                alt=""
                draggable={false}
              />
              <div className="mascot-bubble">{currentResult.lineMsg}</div>
            </div>
            <span className={`tag ${currentResult.score >= 0.8 ? 'ok' : 'no'}`}>
              {Math.round(currentResult.score * 100)}%
            </span>
          </div>

          <div className="marks-box" aria-label="So sánh từng từ">
            {currentResult.marks.map((m, i) => (
              <span key={`${m.word}-${i}`} className={`mark-word ${m.ok ? 'ok' : 'no'}`}>
                {m.word}
              </span>
            ))}
          </div>

          <div className="small muted">
            Câu gốc: <strong style={{ color: 'var(--text)' }}>{line.text}</strong>
          </div>

          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setResults(prev => {
                  const next = { ...prev }
                  delete next[activeIndex]
                  return next
                })
                setDrafts(prev => ({ ...prev, [activeIndex]: '' }))
                onPlayLine(activeIndex)
              }}
            >
              Thử lại
            </button>
            <button type="button" className="btn good grow" onClick={handleNext}>
              {activeIndex + 1 < lines.length ? 'Câu tiếp theo →' : 'Xem tổng điểm'}
            </button>
          </div>
        </div>
      )}

      {completedCount > 0 && activeIndex + 1 < lines.length && (
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setFinished(true)}
        >
          Kết thúc sớm và xem điểm ({completedCount}/{lines.length} câu)
        </button>
      )}

      {activeIndex > 0 && !currentResult && (
        <button
          type="button"
          className="btn ghost small"
          onClick={() => onSelectLine(activeIndex - 1)}
        >
          ← Quay lại câu trước
        </button>
      )}
    </div>
  )
}
