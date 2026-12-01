import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mascot, mascotLine, type Mood } from '../../core/Mascot'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump, db } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { grade, isDue, isSpeakable, markSpoken } from '../../core/srs'
import { sameSentence, today } from '../../core/text'
import type { Card } from '../../core/types'
import '../vocab/vocab.css'
import { ComboBadge, HighlightedSentence, XpCountUp } from '../vocab/VocabWidgets'
import {
  POS_LABEL,
  buildReviewWordChoices,
  checkWordBlank,
  computeLevelBuckets,
  isWordCard,
  makeWordBlank,
  pickWordReviewMode,
} from '../vocab/vocabHelpers'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'
import WordMarks from './WordMarks'
import { buildChoices } from './lessonHelpers'

interface Outcome {
  ok: boolean
  speakResult?: SpeakCheck
  pickedText?: string
  becameSpeakable?: boolean
  newLevel: number
  mood: Mood
  line: string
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

  const [combo, setCombo] = useState(0)
  const [reviewedCount, setReviewedCount] = useState(0)
  const [goodCount, setGoodCount] = useState(0)
  const [newSpeakable, setNewSpeakable] = useState(0)
  const [reviewedLevels, setReviewedLevels] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const [finishLine, setFinishLine] = useState('')
  const doneSoundPlayed = useRef(false)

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
  const cardIsWord = card ? isWordCard(card) : false

  // Count how many word cards appeared before this index so word formats cycle cleanly 0, 1, 2.
  const wordOrdinal = useMemo(() => {
    let count = 0
    for (let i = 0; i < idx && i < queue.length; i++) {
      if (isWordCard(queue[i])) count++
    }
    return count
  }, [queue, idx])

  const wordMode = useMemo(() => {
    if (!card || !cardIsWord) return null
    return pickWordReviewMode(wordOrdinal, card)
  }, [card, cardIsWord, wordOrdinal])

  const isListeningSentence = !cardIsWord && (idx + 1) % 3 === 0

  const choices = useMemo(() => {
    if (!card) return []
    if (cardIsWord) {
      if (wordMode === 'listen-pick') return buildReviewWordChoices(card, allCards, 'vi', 3)
      if (wordMode === 'type-or-pick') return buildReviewWordChoices(card, allCards, 'en', 3)
      return []
    }
    return buildChoices(card, allCards, isListeningSentence ? 'vi' : 'en')
  }, [card, cardIsWord, wordMode, allCards, isListeningSentence])

  const wordBlank = useMemo(() => {
    if (!card || !cardIsWord || wordMode !== 'example-blank' || !card.example) return null
    return makeWordBlank(card.example, card.en)
  }, [card, cardIsWord, wordMode])

  useEffect(() => {
    if (loading || done || !card || quiet) return
    if ((cardIsWord && wordMode === 'listen-pick') || isListeningSentence) {
      void speak(card.en, 1)
    }
  }, [loading, done, card, cardIsWord, wordMode, isListeningSentence, quiet])

  useEffect(() => {
    if (done && !doneSoundPlayed.current) {
      doneSoundPlayed.current = true
      sfx.done()
    }
  }, [done])

  async function recordResult(
    ok: boolean,
    viaVoice: boolean,
    extra?: { speakResult?: SpeakCheck; pickedText?: string },
  ) {
    if (!card || outcome) return
    const wasSpeakable = isSpeakable(card)
    let updated = grade(card, ok)
    const spokeRight = ok && viaVoice && !isWordCard(card)
    if (spokeRight) {
      updated = markSpoken(updated, today())
    }
    const becameSpeakable = !isWordCard(card) && !wasSpeakable && isSpeakable(updated)
    await db.cards.put(updated)
    await bump({ reviewed: 1, xp: 5, ...(spokeRight ? { spoken: 1 } : {}) })

    let mood: Mood
    if (ok) {
      sfx.correct()
      const nextCombo = combo + 1
      setCombo(nextCombo)
      mood = nextCombo >= 3 ? 'streak' : 'correct'
    } else {
      sfx.wrong()
      setCombo(0)
      mood = 'wrong'
    }

    setReviewedCount(n => n + 1)
    if (ok) setGoodCount(n => n + 1)
    if (becameSpeakable) setNewSpeakable(n => n + 1)
    setReviewedLevels(prev => [...prev, updated.level])
    setOutcome({
      ok,
      becameSpeakable,
      newLevel: updated.level,
      mood,
      line: mascotLine(mood),
      ...extra,
    })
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

  function handleWordTypedSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!card || !typedAnswer.trim() || outcome) return
    const ok = checkWordBlank(typedAnswer, card.en, wordBlank?.blank)
    void recordResult(ok, false, { pickedText: typedAnswer.trim() })
  }

  function handleChoicePick(choice: { text: string; correct: boolean }) {
    if (outcome) return
    void recordResult(choice.correct, false, { pickedText: choice.text })
  }

  function nextCard() {
    if (idx + 1 < queue.length) {
      setIdx(i => i + 1)
      setOutcome(null)
      setError(null)
      setTypedAnswer('')
      setQuietTyping(false)
    } else {
      setFinishLine(mascotLine(reviewedCount > 0 && goodCount === reviewedCount ? 'perfect' : 'done'))
      setDone(true)
    }
  }

  if (loading) {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <p className="muted" style={{ textAlign: 'center' }}>
            Đang chuẩn bị thẻ cần ôn…
          </p>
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
          <strong className="grow">Ôn tập thời điểm vàng ⏰</strong>
        </div>

        <div className="nd-session-body">
          <div className="card stack" style={{ textAlign: 'center', gap: 14 }}>
            <Mascot mood="empty" size={82} line="Chưa có thẻ nào đến giờ ôn! Đi học thêm từ mới đi nha 👀" />
            <h2 style={{ margin: 0 }}>Chưa có thẻ nào đến lúc ôn!</h2>
            <p className="muted" style={{ margin: 0 }}>
              Học thêm vài từ hoặc câu mới rồi quay lại đúng thời điểm vàng để nhớ siêu lâu nhé.
            </p>
          </div>
        </div>

        <div className="nd-session-foot">
          <button type="button" className="btn sun block" onClick={() => navigate('/vocab')}>
            🧠 Học từ vựng mới
          </button>
          <button type="button" className="btn primary block" onClick={() => navigate('/learn')}>
            💬 Học câu mới
          </button>
          <button type="button" className="btn block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
        </div>
      </main>
    )
  }

  if (done) {
    const levelBuckets = computeLevelBuckets(reviewedLevels)
    const maxBucket = Math.max(1, ...levelBuckets)
    const finishMood: Mood = reviewedCount > 0 && goodCount === reviewedCount ? 'perfect' : 'done'

    return (
      <main className="nd-session">
        <Confetti />
        <div className="nd-session-body" style={{ justifyContent: 'flex-start', paddingTop: 10 }}>
          <div className="stack" style={{ alignItems: 'center', textAlign: 'center', gap: 10 }}>
            <Mascot mood={finishMood} size={90} line={finishLine} />
            <h1 style={{ margin: 0 }}>Ôn xong rồi! ⏰</h1>
            <p className="muted" style={{ margin: 0 }}>
              Ôn tập thời điểm vàng giúp não chốt đơn trí nhớ dài hạn.
            </p>
          </div>

          <div className="nd-summary-grid">
            <div className="nd-summary-box" style={{ background: 'var(--accent-soft)' }}>
              <div className="nd-summary-val">{reviewedCount}</div>
              <div className="small muted">Thẻ đã ôn</div>
            </div>
            <div className="nd-summary-box" style={{ background: 'var(--good-soft)' }}>
              <div className="nd-summary-val" style={{ color: 'var(--good)' }}>
                {goodCount}
              </div>
              <div className="small muted">Nhớ tốt</div>
            </div>
            <div className="nd-summary-box" style={{ background: 'var(--sun-soft)' }}>
              <div className="nd-summary-val" style={{ color: 'var(--text)' }}>
                <XpCountUp target={reviewedCount * 5} suffix="" />
              </div>
              <div className="small muted">XP</div>
            </div>
          </div>

          <section className="mv-level-chart" aria-label="Cấp độ ghi nhớ sau buổi ôn">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>Cấp độ ghi nhớ (1–5)</h3>
              <span className="small muted">Sau buổi ôn này</span>
            </div>
            <div className="mv-bars">
              {levelBuckets.map((count, i) => {
                const lv = i + 1
                const pctHeight = count === 0 ? 6 : Math.max(18, Math.round((count / maxBucket) * 100))
                return (
                  <div key={lv} className="mv-bar-col">
                    <span className="mv-bar-count">{count}</span>
                    <div className="mv-bar-track">
                      <div
                        className={`mv-bar-fill lv-${lv}`}
                        style={{ height: `${pctHeight}%`, opacity: count === 0 ? 0.25 : 1 }}
                      />
                    </div>
                    <span className="mv-bar-label">Cấp {lv}</span>
                  </div>
                )
              })}
            </div>
          </section>

          {newSpeakable > 0 && (
            <div className="nd-feedback good" style={{ textAlign: 'center' }}>
              <strong>🎉 +{newSpeakable} câu mới đạt mốc “Câu nói được”!</strong>
            </div>
          )}
        </div>

        <div className="nd-session-foot">
          <button type="button" className="btn sun block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
          <button type="button" className="btn block" onClick={() => navigate('/vocab')}>
            Học thêm từ mới
          </button>
        </div>
      </main>
    )
  }

  const pct = Math.round(((idx + (outcome ? 1 : 0)) / queue.length) * 100)

  const stepLabel = cardIsWord
    ? wordMode === 'listen-pick'
      ? 'Từ vựng · Nghe chọn nghĩa'
      : wordMode === 'example-blank'
        ? 'Từ vựng · Điền từ vào câu'
        : 'Từ vựng · Nhìn nghĩa nhớ từ'
    : isListeningSentence
      ? 'Nghe & chọn nghĩa'
      : quiet
        ? 'Chế độ yên lặng'
        : 'Nói câu tiếng Anh'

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
        <ComboBadge combo={combo} />
        <button
          type="button"
          className={`chip ${quiet ? 'on' : ''}`}
          style={{ minHeight: 44, padding: '6px 10px', fontSize: '0.82rem' }}
          aria-pressed={quiet}
          aria-label="Chế độ chỗ đông người"
          onClick={() => setQuiet(q => !q)}
        >
          🤫
        </button>
      </div>

      <div className="nd-session-body">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <strong className="small" style={{ color: 'var(--muted)' }}>
            Ôn tập thời điểm vàng ⏰
          </strong>
          <span className="small muted" style={{ fontWeight: 700 }}>
            {idx + 1}/{queue.length}
          </span>
        </div>

        <span className="nd-step-label">{stepLabel}</span>

        {/* === WORD CARD FORMATS === */}
        {cardIsWord && wordMode === 'type-or-pick' && (
          <>
            <div className="mv-prompt-card sun">
              {card.emoji && (
                <span style={{ fontSize: 52, lineHeight: 1 }} aria-hidden>
                  {card.emoji}
                </span>
              )}
              <div className="big">{card.vi}</div>
              {card.pos && <span className="tag">{POS_LABEL[card.pos] ?? card.pos}</span>}
            </div>

            {!quietTyping ? (
              <div className="mv-choice-grid">
                {choices.map((ch, i) => {
                  const picked = outcome?.pickedText === ch.text
                  let cls = 'mv-choice-btn'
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
                      <span className="display" style={{ fontSize: '1.1rem' }}>
                        {ch.text}
                      </span>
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
                    ⌨️ Tự gõ từ tiếng Anh
                  </button>
                )}
              </div>
            ) : (
              <form className="stack" onSubmit={handleWordTypedSubmit}>
                <input
                  className="input"
                  type="text"
                  value={typedAnswer}
                  onChange={e => setTypedAnswer(e.target.value)}
                  placeholder="Gõ từ tiếng Anh…"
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
        )}

        {cardIsWord && wordMode === 'listen-pick' && (
          <>
            <div className="mv-prompt-card sky">
              <span className="small muted" style={{ fontWeight: 700 }}>
                Nghe từ và chọn nghĩa đúng
              </span>
              <div className="row" style={{ width: '100%' }}>
                <button
                  type="button"
                  className="btn primary grow"
                  onClick={() => void speak(card.en, 1)}
                >
                  🔊 Nghe từ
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

            <div className="mv-choice-grid">
              {choices.map((ch, i) => {
                const picked = outcome?.pickedText === ch.text
                let cls = 'mv-choice-btn'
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
        )}

        {cardIsWord && wordMode === 'example-blank' && wordBlank && (
          <>
            <div className="mv-prompt-card purple">
              {card.emoji && (
                <span style={{ fontSize: 40, lineHeight: 1 }} aria-hidden>
                  {card.emoji}
                </span>
              )}
              <div className="nd-blank-sentence">
                {wordBlank.before}
                <span className="mv-blank-chip">
                  {outcome ? wordBlank.blank : typedAnswer.trim() || wordBlank.letterHint}
                </span>
                {wordBlank.after}
              </div>
              <div className="mv-letter-hint">{wordBlank.letterHint}</div>
              {card.exampleVi && <div className="small muted">{card.exampleVi}</div>}
            </div>

            {!outcome && (
              <form className="stack" onSubmit={handleWordTypedSubmit}>
                <input
                  className="input"
                  type="text"
                  value={typedAnswer}
                  onChange={e => setTypedAnswer(e.target.value)}
                  placeholder="Điền từ còn thiếu…"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button type="submit" className="btn primary block" disabled={!typedAnswer.trim()}>
                  Kiểm tra
                </button>
              </form>
            )}
          </>
        )}

        {/* === SENTENCE CARD FORMATS (keep existing behavior) === */}
        {!cardIsWord && isListeningSentence && (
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
                let cls = 'mv-choice-btn'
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
        )}

        {!cardIsWord && !isListeningSentence && quiet && (
          <>
            <div className="card stack">
              <span className="small muted">Chọn hoặc gõ câu tiếng Anh tương ứng:</span>
              <div className="nd-phrase-en">{card.vi}</div>
            </div>

            {!quietTyping ? (
              <div className="stack">
                {choices.map((ch, i) => {
                  const picked = outcome?.pickedText === ch.text
                  let cls = 'mv-choice-btn'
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
        )}

        {!cardIsWord && !isListeningSentence && !quiet && (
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
          <div
            className={`nd-feedback ${outcome.ok ? 'good mv-flash-good' : 'bad mv-shake'}`}
            role="status"
          >
            <Mascot mood={outcome.mood} size={52} line={outcome.line} />
            {outcome.becameSpeakable && (
              <span className="small" style={{ fontWeight: 700 }}>
                🌟 Câu này đã vào danh sách “Câu nói được”!
              </span>
            )}
            {outcome.speakResult && <WordMarks target={card.en} result={outcome.speakResult} />}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <div className="grow stack" style={{ gap: 2 }}>
                <div>
                  <span className={cardIsWord ? 'hl display' : ''} style={{ fontWeight: 700 }}>
                    {card.en}
                  </span>{' '}
                  {card.ipa && <span className="small muted">{card.ipa}</span>}
                </div>
                <div className="small muted">{card.vi}</div>
                {cardIsWord && card.example && (
                  <div className="small" style={{ marginTop: 2 }}>
                    <HighlightedSentence sentence={card.example} word={card.en} />
                  </div>
                )}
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
            {idx + 1 < queue.length ? 'Thẻ tiếp theo →' : 'Xem kết quả 🎉'}
          </button>
        </div>
      )}

      {confirmClose && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận thoát ôn tập">
          <div className="nd-dialog">
            <h3>Dừng ôn tập?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Các thẻ bạn đã ôn xong đã được lưu lại rồi.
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
