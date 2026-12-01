import { useState } from 'react'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump, db } from '../../core/db'
import { speak } from '../../core/speech'
import { isSpeakable, MAX_LEVEL, markSpoken } from '../../core/srs'
import { today } from '../../core/text'
import type { Card, Source } from '../../core/types'
import SpeakInput, { type SpeakSubmission } from '../learn/SpeakInput'
import WordMarks from '../learn/WordMarks'

const SOURCE_LABELS: Record<Source, string> = {
  lesson: 'Bài học',
  video: 'Video',
  ai: 'Hội thoại AI',
  manual: 'Tự thêm',
  vocab: 'Từ vựng',
}

interface Props {
  card: Card
  onClose: () => void
}

export default function CardSheet({ card, onClose }: Props) {
  const [note, setNote] = useState(card.note ?? '')
  const [savedNote, setSavedNote] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [practicing, setPracticing] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpeakCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attemptKey, setAttemptKey] = useState(0)

  async function saveNote() {
    await db.cards.update(card.id, {
      note: note.trim() || undefined,
      updatedAt: Date.now(),
    })
    setSavedNote(true)
    setTimeout(() => setSavedNote(false), 1800)
  }

  async function removeCard() {
    await db.cards.delete(card.id)
    onClose()
  }

  async function handlePracticeSubmit(sub: SpeakSubmission) {
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(card.en, said, 'translate')
      setResult(res)
      if (res.understood && sub.kind === 'audio') {
        const latest = (await db.cards.get(card.id)) ?? card
        await db.cards.put({ ...markSpoken(latest, today()), updatedAt: Date.now() })
        await bump({ spoken: 1, xp: 5 })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kiểm tra được lúc này.')
    } finally {
      if (sub.kind === 'audio') URL.revokeObjectURL(sub.url)
      setBusy(false)
    }
  }

  return (
    <div
      className="nb-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết câu"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="nb-sheet">
        <div className="nb-sheet-head">
          <strong className="small muted">
            {practicing ? 'Luyện nói câu này' : SOURCE_LABELS[card.source]}
          </strong>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </div>

        {!practicing ? (
          <>
            <div className="stack" style={{ gap: 6 }}>
              <div className="row" style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div className="big grow">{card.en}</div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Nghe câu"
                  onClick={() => void speak(card.en, 1)}
                >
                  🔊
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Nghe chậm"
                  onClick={() => void speak(card.en, 0.7)}
                >
                  🐢
                </button>
              </div>
              <p className="muted" style={{ margin: 0 }}>{card.vi}</p>

              <div className="row small muted" style={{ gap: 12, marginTop: 4 }}>
                <span className="nb-dots" aria-label={`Cấp độ ${card.level} trên ${MAX_LEVEL}`}>
                  {Array.from({ length: MAX_LEVEL }, (_, i) => (
                    <span
                      key={i}
                      className={`nb-dot ${i < card.level ? (isSpeakable(card) ? 'speakable' : 'on') : ''}`}
                    />
                  ))}
                </span>
                <span>Cấp {card.level}/{MAX_LEVEL}</span>
                <span>·</span>
                <span>Nói đúng {card.spokenDays.length}/3 ngày</span>
              </div>
            </div>

            <button
              type="button"
              className="btn primary block"
              onClick={() => {
                setPracticing(true)
                setResult(null)
                setError(null)
                setShowHint(false)
              }}
            >
              🎙️ Luyện nói câu này
            </button>

            <div className="stack" style={{ gap: 8 }}>
              <label htmlFor="card-note" className="small muted" style={{ fontWeight: 700 }}>
                Ghi chú cá nhân
              </label>
              <textarea
                id="card-note"
                className="input"
                rows={3}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Thêm ngữ cảnh, mẹo nhớ hoặc cách đọc…"
              />
              <button type="button" className="btn block" onClick={() => void saveNote()}>
                {savedNote ? 'Đã lưu ghi chú ✓' : 'Lưu ghi chú'}
              </button>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                className="btn ghost block"
                style={{ color: 'var(--bad)' }}
                onClick={() => setConfirmDelete(true)}
              >
                Xóa câu này
              </button>
            ) : (
              <div className="card stack" style={{ gap: 10 }}>
                <span className="small" style={{ fontWeight: 700 }}>
                  Chắc chắn xóa câu này khỏi sổ tay?
                </span>
                <div className="row">
                  <button
                    type="button"
                    className="btn grow"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    className="btn nb-danger grow"
                    onClick={() => void removeCard()}
                  >
                    Xóa luôn
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="stack">
            <div className="card stack">
              <span className="small muted">Nói câu này bằng tiếng Anh:</span>
              <div className="big">{card.vi}</div>
              {showHint ? (
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 650 }}>{card.en}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Nghe gợi ý"
                    onClick={() => void speak(card.en, 1)}
                  >
                    🔊
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn ghost small"
                  style={{ alignSelf: 'flex-start', padding: '0 4px', minHeight: 44 }}
                  onClick={() => setShowHint(true)}
                >
                  👀 Hiện câu gợi ý
                </button>
              )}
            </div>

            {error && <div className="nd-feedback bad small">{error}</div>}

            {!result ? (
              <SpeakInput key={attemptKey} busy={busy} onSubmit={handlePracticeSubmit} />
            ) : (
              <div className="stack">
                <div className={`nd-feedback ${result.understood ? 'good' : 'bad'}`}>
                  <strong>
                    {result.understood ? 'Chuẩn lắm! Nghe rất tự nhiên 🎉' : 'Thử lại thêm một lần nhé'}
                  </strong>
                  <WordMarks target={card.en} result={result} />
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                    <strong className="grow">{card.en}</strong>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Nghe câu mẫu"
                      onClick={() => void speak(card.en, 1)}
                    >
                      🔊
                    </button>
                  </div>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn grow"
                    onClick={() => {
                      setResult(null)
                      setError(null)
                      setAttemptKey(k => k + 1)
                    }}
                  >
                    Thử lại
                  </button>
                  <button
                    type="button"
                    className="btn primary grow"
                    onClick={() => setPracticing(false)}
                  >
                    Xong
                  </button>
                </div>
              </div>
            )}

            {!result && (
              <button
                type="button"
                className="btn ghost block"
                onClick={() => setPracticing(false)}
              >
                ← Quay lại chi tiết câu
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
