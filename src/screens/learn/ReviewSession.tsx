import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump, db } from '../../core/db'
import { speak } from '../../core/speech'
import { grade, isDue, isSpeakable, markSpoken } from '../../core/srs'
import { sameSentence, today } from '../../core/text'
import type { Card } from '../../core/types'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'
import WordMarks from './WordMarks'
import { buildChoices } from './lessonHelpers'

interface Outcome {
  ok: boolean
  speakResult?: SpeakCheck
  pickedText?: string
  becameSpeakable?: boolean
}

export default function ReviewSession() {
  const navigate = useNavigate()

  const [queue, setQueue] = useState<Card[]>([])
  const [allCards, setAllCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)

  const [idx, setIdx] = useState(0)
  const [quiet, setQuiet] = useState(false)
  const [quietTyping, setQuietTyping] = useState(false)
  const [typedAnswer, setTypedAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)

  const [reviewedCount, setReviewedCount] = useState(0)
  const [goodCount, setGoodCount] = useState(0)
  const [newSpeakable, setNewSpeakable] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    let active = true
    db.cards
      .toArray()
      .then(cards => {
        if (!active) return
        setAllCards(cards)
        const due = cards.filter(c => isDue(c)).sort((a, b) => a.due - b.due)
        setQueue(due)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const card = queue[idx]
  const isListeningCard = (idx + 1) % 3 === 0

  const choices = useMemo(() => {
    if (!card) return []
    return buildChoices(card, allCards, isListeningCard ? 'vi' : 'en')
  }, [card, allCards, isListeningCard])

  async function recordResult(ok: boolean, viaVoice: boolean, extra?: Partial<Outcome>) {
    if (!card || outcome) return
    const wasSpeakable = isSpeakable(card)
    let updated = grade(card, ok)
    const spokeRight = ok && viaVoice
    if (spokeRight) {
      updated = markSpoken(updated, today())
    }
    const becameSpeakable = !wasSpeakable && isSpeakable(updated)
    await db.cards.put(updated)
    await bump({ reviewed: 1, xp: 5, ...(spokeRight ? { spoken: 1 } : {}) })

    setReviewedCount(n => n + 1)
    if (ok) setGoodCount(n => n + 1)
    if (becameSpeakable) setNewSpeakable(n => n + 1)
    setOutcome({ ok, becameSpeakable, ...extra })
  }

  async function handleSpeakSubmit(sub: SpeakSubmission) {
    if (!card) return
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(card.en, said, 'translate')
      await recordResult(res.understood, sub.kind === 'audio', { speakResult: res })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kiểm tra được lúc này. Bạn thử lại nhé.')
    } finally {
      if (sub.kind === 'audio') URL.revokeObjectURL(sub.url)
      setBusy(false)
    }
  }

  function handleQuietTypedSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!card || !typedAnswer.trim() || outcome) return
    const ok = sameSentence(typedAnswer, card.en)
    void recordResult(ok, false, { pickedText: typedAnswer.trim() })
  }

  function handleChoicePick(choice: { text: string; correct: boolean }) {
    if (outcome) return
    void recordResult(choice.correct, false, { pickedText: choice.text })
  }

  function nextCard() {
    if (idx + 1 < queue.length) {
      const nextIdx = idx + 1
      const next = queue[nextIdx]
      setIdx(nextIdx)
      setOutcome(null)
      setError(null)
      setTypedAnswer('')
      setQuietTyping(false)
      if ((nextIdx + 1) % 3 === 0 && !quiet) {
        void speak(next.en, 1)
      }
    } else {
      setDone(true)
    }
  }

  if (loading) {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <p className="muted" style={{ textAlign: 'center' }}>Đang chuẩn bị câu cần ôn…</p>
        </div>
      </main>
    )
  }

  if (queue.length === 0) {
    return (
      <main className="nd-session">
        <div className="nd-session-top">
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={() => navigate('/')}>
            ✕
          </button>
          <strong className="grow">Ôn thời điểm vàng</strong>
        </div>

        <div className="nd-session-body">
          <div className="card stack" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48 }}>✨</div>
            <h2>Chưa có câu nào đến lúc ôn!</h2>
            <p className="muted">
              Học thêm vài câu mới rồi quay lại sau để trí nhớ bền lâu nhé.
            </p>
          </div>
        </div>

        <div className="nd-session-foot">
          <button type="button" className="btn primary block" onClick={() => navigate('/learn')}>
            Học câu mới
          </button>
          <button type="button" className="btn block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
        </div>
      </main>
    )
  }

  if (done) {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <div className="stack" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 54 }}>🌟</div>
            <h1>Ôn xong rồi!</h1>
            <p className="muted">Nhớ đúng thời điểm vàng là cách giữ câu lâu nhất.</p>
          </div>

          <div className="nd-summary-grid">
            <div className="nd-summary-box">
              <div className="nd-summary-val">{reviewedCount}</div>
              <div className="small muted">Câu đã ôn</div>
            </div>
            <div className="nd-summary-box">
              <div className="nd-summary-val">{goodCount}</div>
              <div className="small muted">Nhớ tốt</div>
            </div>
            <div className="nd-summary-box">
              <div className="nd-summary-val">+{reviewedCount * 5}</div>
              <div className="small muted">XP</div>
            </div>
          </div>

          {newSpeakable > 0 && (
            <div className="nd-feedback good" style={{ textAlign: 'center' }}>
              <strong>🎉 +{newSpeakable} câu mới đạt mốc “Câu nói được”!</strong>
            </div>
          )}
        </div>

        <div className="nd-session-foot">
          <button type="button" className="btn primary block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
          <button type="button" className="btn block" onClick={() => navigate('/learn')}>
            Học thêm câu mới
          </button>
        </div>
      </main>
    )
  }

  const pct = Math.round(((idx + (outcome ? 1 : 0)) / queue.length) * 100)

  return (
    <main className="nd-session">
      <div className="nd-session-top">
        <button
          type="button"
          className="icon-btn"
          aria-label="Đóng ôn tập"
          onClick={() => {
            if (idx > 0 || outcome) setConfirmClose(true)
            else navigate('/')
          }}
        >
          ✕
        </button>
        <div className="progress grow">
          <i style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        <button
          type="button"
          className={`chip ${quiet ? 'on' : ''}`}
          style={{ minHeight: 44, padding: '6px 12px', fontSize: '0.85rem' }}
          aria-pressed={quiet}
          onClick={() => setQuiet(q => !q)}
        >
          🤫 Chỗ đông người
        </button>
      </div>

      <div className="nd-session-body">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="nd-step-label">
            {isListeningCard
              ? 'Nghe & chọn nghĩa'
              : quiet
                ? 'Chế độ yên lặng'
                : 'Nói câu tiếng Anh'}
          </span>
          <span className="small muted">
            {idx + 1}/{queue.length}
          </span>
        </div>

        {isListeningCard ? (
          <>
            <div className="card stack">
              <span className="small muted">Nghe câu và chọn nghĩa đúng:</span>
              <div className="row">
                <button
                  type="button"
                  className="btn primary grow"
                  onClick={() => void speak(card.en, 1)}
                >
                  🔊 Nghe câu
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void speak(card.en, 0.7)}
                  aria-label="Nghe chậm"
                >
                  🐢 Chậm
                </button>
              </div>
            </div>

            <div className="stack">
              {choices.map((ch, i) => {
                const picked = outcome?.pickedText === ch.text
                let cls = 'nd-choice'
                if (outcome) {
                  if (ch.correct) cls += ' correct'
                  else if (picked) cls += ' wrong'
                }
                return (
                  <button
                    key={i}
                    type="button"
                    className={cls}
                    disabled={!!outcome}
                    onClick={() => handleChoicePick(ch)}
                  >
                    <span>{ch.text}</span>
                    {outcome && ch.correct && <span>✓</span>}
                    {outcome && picked && !ch.correct && <span>✕</span>}
                  </button>
                )
              })}
            </div>
          </>
        ) : quiet ? (
          <>
            <div className="card stack">
              <span className="small muted">Chọn hoặc gõ câu tiếng Anh tương ứng:</span>
              <div className="nd-phrase-en">{card.vi}</div>
            </div>

            {!quietTyping ? (
              <div className="stack">
                {choices.map((ch, i) => {
                  const picked = outcome?.pickedText === ch.text
                  let cls = 'nd-choice'
                  if (outcome) {
                    if (ch.correct) cls += ' correct'
                    else if (picked) cls += ' wrong'
                  }
                  return (
                    <button
                      key={i}
                      type="button"
                      className={cls}
                      disabled={!!outcome}
                      onClick={() => handleChoicePick(ch)}
                    >
                      <span>{ch.text}</span>
                      {outcome && ch.correct && <span>✓</span>}
                      {outcome && picked && !ch.correct && <span>✕</span>}
                    </button>
                  )
                })}
                {!outcome && (
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setQuietTyping(true)}
                  >
                    ⌨️ Hoặc tự gõ câu tiếng Anh
                  </button>
                )}
              </div>
            ) : (
              <form className="stack" onSubmit={handleQuietTypedSubmit}>
                <input
                  className="input"
                  type="text"
                  value={typedAnswer}
                  onChange={e => setTypedAnswer(e.target.value)}
                  placeholder="Gõ câu tiếng Anh…"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={!!outcome}
                />
                {!outcome && (
                  <div className="row">
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => setQuietTyping(false)}
                    >
                      Chọn đáp án
                    </button>
                    <button
                      type="submit"
                      className="btn primary grow"
                      disabled={!typedAnswer.trim()}
                    >
                      Kiểm tra
                    </button>
                  </div>
                )}
              </form>
            )}
          </>
        ) : (
          <>
            <div className="card stack">
              <span className="small muted">Nói câu này bằng tiếng Anh:</span>
              <div className="nd-phrase-en">{card.vi}</div>
            </div>

            {error && <div className="nd-feedback bad small">{error}</div>}

            {!outcome && (
              <SpeakInput key={card.id} busy={busy} onSubmit={handleSpeakSubmit} />
            )}
          </>
        )}

        {outcome && (
          <div className={`nd-feedback ${outcome.ok ? 'good' : 'bad'}`}>
            <strong>
              {outcome.ok ? 'Chuẩn rồi! Nhớ chắc lắm 👍' : 'Ôn lại câu này sau nhé'}
            </strong>
            {outcome.becameSpeakable && (
              <span className="small">🌟 Câu này đã vào danh sách “Câu nói được”!</span>
            )}
            {outcome.speakResult && (
              <WordMarks target={card.en} result={outcome.speakResult} />
            )}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{card.en}</div>
                <div className="small muted">{card.vi}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Nghe đáp án"
                onClick={() => void speak(card.en, 1)}
              >
                🔊
              </button>
            </div>
          </div>
        )}
      </div>

      {outcome && (
        <div className="nd-session-foot">
          <button
            type="button"
            className={`btn ${outcome.ok ? 'good' : 'primary'} block`}
            onClick={nextCard}
          >
            {idx + 1 < queue.length ? 'Câu tiếp theo →' : 'Xem kết quả'}
          </button>
        </div>
      )}

      {confirmClose && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận thoát ôn tập">
          <div className="nd-dialog">
            <h3>Dừng ôn tập?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Các câu bạn đã ôn xong đã được lưu lại rồi.
            </p>
            <div className="row">
              <button type="button" className="btn grow" onClick={() => setConfirmClose(false)}>
                Ôn tiếp
              </button>
              <button type="button" className="btn primary grow" onClick={() => navigate('/')}>
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
