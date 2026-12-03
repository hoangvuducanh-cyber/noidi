import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mascot, mascotLine, mascotSrc, type Mood } from '../../core/Mascot'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { bump, db } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { MAX_LEVEL, dueQueue, grade, isSpeakable, markSpoken, nextGolden } from '../../core/srs'
import { sameSentence, today } from '../../core/text'
import type { Card } from '../../core/types'
import '../golden/golden.css'
import GoldenCard from '../golden/GoldenCard'
import LevelChart from '../golden/LevelChart'
import {
  formatLevelChange,
  formatNextGoldenLine,
  sliceReviewQueue,
} from '../golden/goldenHelpers'
import '../vocab/vocab.css'
import { ComboBadge, HighlightedSentence, XpCountUp } from '../vocab/VocabWidgets'
import {
  POS_LABEL,
  buildReviewWordChoices,
  checkWordBlank,
  isWordCard,
  makeWordBlank,
  pickWordReviewMode,
} from '../vocab/vocabHelpers'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'
import WordMarks from './WordMarks'
import { buildChoices } from './lessonHelpers'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

interface Outcome {
  ok: boolean
  speakResult?: SpeakCheck
  pickedText?: string
  becameSpeakable?: boolean
  prevLevel: number
  newLevel: number
  nextDue: number
  gradedAt: number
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
  const [beforeCards, setBeforeCards] = useState<Card[]>([])
  const [afterCards, setAfterCards] = useState<Card[]>([])
  const [done, setDone] = useState(false)
  const [finishLine, setFinishLine] = useState('')
  const [endNow, setEndNow] = useState(() => Date.now())
  const doneSoundPlayed = useRef(false)

  const applyBatch = useCallback((cards: Card[]) => {
    setAllCards(cards)
    const { batch } = sliceReviewQueue(cards)
    setQueue(batch)
    setIdx(0)
    setOutcome(null)
    setError(null)
    setTypedAnswer('')
    setQuietTyping(false)
    setCombo(0)
    setReviewedCount(0)
    setGoodCount(0)
    setNewSpeakable(0)
    setBeforeCards([])
    setAfterCards([])
    setDone(false)
    doneSoundPlayed.current = false
  }, [])

  const loadNextBatch = useCallback(async () => {
    setLoading(true)
    try {
      const cards = await db.cards.toArray()
      applyBatch(cards)
    } finally {
      setLoading(false)
    }
  }, [applyBatch])

  useEffect(() => {
    let active = true
    db.cards
      .toArray()
      .then(cards => {
        if (active) applyBatch(cards)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [applyBatch])

  useEffect(() => {
    if (!done) return
    const id = window.setInterval(() => setEndNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [done])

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
    const now = Date.now()
    const prevLevel = card.level
    const wasSpeakable = isSpeakable(card)
    let updated = grade(card, ok, now)
    const spokeRight = ok && viaVoice && !isWordCard(card)
    if (spokeRight) {
      updated = markSpoken(updated, today())
    }
    const becameSpeakable = !isWordCard(card) && !wasSpeakable && isSpeakable(updated)
    await db.cards.put(updated)
    await bump({ reviewed: 1, xp: 5, ...(spokeRight ? { spoken: 1 } : {}) })

    let mood: Mood
    if (ok) {
      if (updated.level === MAX_LEVEL && prevLevel < MAX_LEVEL) sfx.levelUp()
      else sfx.correct()
      const nextCombo = combo + 1
      setCombo(nextCombo)
      mood = nextCombo >= 3 ? 'streak' : 'correct'
    } else {
      sfx.wrong()
      setCombo(0)
      mood = 'wrong'
    }

    setAllCards(prev => prev.map(c => (c.id === updated.id ? updated : c)))
    setReviewedCount(n => n + 1)
    if (ok) setGoodCount(n => n + 1)
    if (becameSpeakable) setNewSpeakable(n => n + 1)
    setBeforeCards(prev => [...prev, card])
    setAfterCards(prev => [...prev, updated])
    setOutcome({
      ok,
      becameSpeakable,
      prevLevel,
      newLevel: updated.level,
      nextDue: updated.due,
      gradedAt: now,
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
      setEndNow(Date.now())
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
    const hasUpcoming = nextGolden(allCards) !== null
    return (
      <main className="nd-session">
        <div className="nd-session-top">
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={() => navigate('/')}>
            ✕
          </button>
          <strong className="grow">Ôn tập thời điểm vàng</strong>
        </div>

        <div className="nd-session-body">
          <div className="card stack" style={{ gap: 14 }}>
            <Mascot
              mood={hasUpcoming ? 'done' : 'empty'}
              size={82}
              line={
                hasUpcoming
                  ? 'Giỏi lắm! Chưa có thẻ nào cần ôn lúc này, nghỉ ngơi chờ giờ vàng tiếp theo nha!'
                  : 'Chưa có thẻ nào đến giờ ôn! Đi học thêm từ mới đi nha!'
              }
            />
          </div>

          <GoldenCard cards={allCards} hideAction />
        </div>

        <div className="nd-session-foot">
          <button type="button" className="btn sun block" onClick={() => navigate('/vocab')}>
            Học từ mới
          </button>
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
    const perfect = reviewedCount > 0 && goodCount === reviewedCount
    const remainingDue = dueQueue(allCards, endNow).length
    const upcoming = nextGolden(allCards, endNow)

    return (
      <main className="nd-session">
        <Confetti />
        <div className="nd-session-body" style={{ justifyContent: 'flex-start' }}>
          <div className="mc-finish">
            <div className="mc-finish-inner">
              <img
                className="sticker mc-finish-sticker"
                src={mascotSrc(perfect ? 'party' : 'cat-happy')}
                width={112}
                height={112}
                alt=""
                draggable={false}
              />
              <span className="label">THỜI ĐIỂM VÀNG</span>
              <h1 className="mc-finish-title">Ôn xong rồi!</h1>
              <p className="mc-finish-sub">
                Ôn tập thời điểm vàng giúp não chốt đơn trí nhớ dài hạn.
              </p>
              <div className="mascot-bubble">{finishLine}</div>
            </div>
          </div>

          <div className="mc-finish-stats">
            <div className="tile tile-sky mc-stat-chip">
              <div className="mc-stat-val">{reviewedCount}</div>
              <div className="mc-stat-lbl">Thẻ đã ôn</div>
            </div>
            <div className="tile tile-mint mc-stat-chip">
              <div className="mc-stat-val">{goodCount}</div>
              <div className="mc-stat-lbl">Nhớ tốt</div>
            </div>
            <div className="tile tile-gold mc-stat-chip">
              <div className="mc-stat-val">
                <XpCountUp target={reviewedCount * 5} suffix="" />
              </div>
              <div className="mc-stat-lbl">XP</div>
            </div>
          </div>

          <LevelChart
            cards={afterCards}
            previousCards={beforeCards}
            title="Cấp độ ghi nhớ (Trước → Sau)"
          />

          <div className="gn-next-banner" role="status">
            <img src={iconSrc('clock')} width={28} height={28} alt="" draggable={false} />
            <div className="grow stack" style={{ gap: 2 }}>
              <strong className="display" style={{ fontSize: '0.98rem' }}>
                {upcoming
                  ? formatNextGoldenLine(upcoming.at, upcoming.count, endNow)
                  : 'Thời điểm vàng tiếp theo: học thêm thẻ để lên lịch nhé!'}
              </strong>
              {remainingDue > 0 && (
                <span className="small muted">
                  Vẫn còn {remainingDue} thẻ đang chờ ôn ngay lúc này.
                </span>
              )}
            </div>
          </div>

          {newSpeakable > 0 && (
            <div className="nd-feedback good" style={{ textAlign: 'center' }}>
              <strong>+{newSpeakable} câu mới đạt mốc “Câu nói được”!</strong>
            </div>
          )}
        </div>

        <div className="nd-session-foot">
          {remainingDue > 0 && (
            <button type="button" className="btn sun block" onClick={() => void loadNextBatch()}>
              Ôn tiếp {remainingDue} thẻ
            </button>
          )}
          <button type="button" className="btn primary block" onClick={() => navigate('/')}>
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

  const stepMeta = cardIsWord
    ? wordMode === 'listen-pick'
      ? { label: 'Nghe chọn nghĩa', cls: 'step-listen' }
      : wordMode === 'example-blank'
        ? { label: 'Điền từ', cls: 'step-fill' }
        : { label: 'Nhớ từ', cls: 'step-build' }
    : isListeningSentence
      ? { label: 'Nghe chọn nghĩa', cls: 'step-listen' }
      : quiet
        ? { label: 'Yên lặng', cls: 'step-substitute' }
        : { label: 'Nói câu', cls: 'step-shadow' }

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
        <div className="nd-session-progress grow">
          <i style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        <ComboBadge combo={combo} />
        <button
          type="button"
          className={`chip ${quiet ? 'on' : ''}`}
          style={{ minHeight: 44, padding: '6px 12px', fontSize: 13 }}
          aria-pressed={quiet}
          aria-label="Chế độ chỗ đông người"
          onClick={() => setQuiet(q => !q)}
        >
          🤫
        </button>
      </div>

      <div className="nd-session-meta">
        <span className={`nd-step-label ${stepMeta.cls}`}>{stepMeta.label}</span>
        <span className="caption" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {idx + 1}/{queue.length}
        </span>
      </div>

      <div className="nd-session-body">
        {/* === WORD CARD FORMATS === */}
        {cardIsWord && wordMode === 'type-or-pick' && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              {card.emoji && (
                <span className="mv-emoji-circle tile-gold" aria-hidden>
                  {card.emoji}
                </span>
              )}
              <div className="nd-phrase-en">{card.vi}</div>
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
                      <span style={{ fontSize: 16, fontWeight: 800 }}>{ch.text}</span>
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
                    Tự gõ từ tiếng Anh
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
          </div>
        )}

        {cardIsWord && wordMode === 'listen-pick' && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              <span className="caption">Nghe từ và chọn nghĩa đúng</span>
              <div className="row" style={{ width: '100%' }}>
                <button
                  type="button"
                  className="btn sun grow"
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
          </div>
        )}

        {cardIsWord && wordMode === 'example-blank' && wordBlank && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              {card.emoji && (
                <span className="mv-emoji-circle sm tile-lav" aria-hidden>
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
          </div>
        )}

        {/* === SENTENCE CARD FORMATS === */}
        {!cardIsWord && isListeningSentence && (
          <div className="nd-step-card">
            <span className="caption">Nghe câu và chọn nghĩa đúng</span>
            <div className="row">
              <button
                type="button"
                className="btn sun grow"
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
          </div>
        )}

        {!cardIsWord && !isListeningSentence && quiet && (
          <div className="nd-step-card">
            <div className="stack" style={{ gap: 6 }}>
              <span className="caption">Chọn hoặc gõ câu tiếng Anh tương ứng</span>
              <div className="nd-phrase-en">{card.vi}</div>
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
                    Hoặc tự gõ câu tiếng Anh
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
          </div>
        )}

        {!cardIsWord && !isListeningSentence && !quiet && (
          <div className="nd-step-card">
            <div className="stack" style={{ gap: 6 }}>
              <span className="caption">Nói câu này bằng tiếng Anh</span>
              <div className="nd-phrase-en">{card.vi}</div>
            </div>

            {error && <div className="nd-feedback bad small">{error}</div>}

            {!outcome && (
              <SpeakInput key={card.id} busy={busy} onSubmit={handleSpeakSubmit} />
            )}
          </div>
        )}

        {outcome && (
          <div
            className={`nd-feedback ${outcome.ok ? 'good mv-flash-good' : 'bad mv-shake'}`}
            role="status"
          >
            <span className={`gn-level-pill ${outcome.ok ? 'up' : 'down'}`}>
              <span aria-hidden>{outcome.ok ? '⬆' : '⬇'}</span>
              {formatLevelChange(
                outcome.prevLevel,
                outcome.newLevel,
                outcome.nextDue,
                outcome.gradedAt,
              )}
            </span>
            <Mascot mood={outcome.mood} size={56} line={outcome.line} />
            {outcome.becameSpeakable && (
              <span className="small" style={{ fontWeight: 800 }}>
                Câu này đã vào danh sách “Câu nói được”!
              </span>
            )}
            {outcome.speakResult && <WordMarks target={card.en} result={outcome.speakResult} />}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <div className="grow stack" style={{ gap: 2 }}>
                <div>
                  <span className={cardIsWord ? 'hl display' : ''} style={{ fontWeight: 800 }}>
                    {card.en}
                  </span>{' '}
                  {card.ipa && <span className="small muted">{card.ipa}</span>}
                </div>
                <div className="small muted">{card.vi}</div>
                {cardIsWord && card.example && (
                  <div className="small" style={{ marginTop: 4 }}>
                    <HighlightedSentence sentence={card.example} word={card.en} />
                  </div>
                )}
              </div>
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
        )}
      </div>

      {outcome && (
        <div className="nd-session-foot">
          <button
            type="button"
            className={`btn ${outcome.ok ? 'good' : 'primary'} block`}
            onClick={nextCard}
          >
            {idx + 1 < queue.length ? 'Thẻ tiếp theo →' : 'Xem kết quả'}
          </button>
        </div>
      )}

      {confirmClose && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận thoát ôn tập">
          <div className="nd-dialog">
            <h3>Dừng phiên ôn?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Các thẻ bạn đã ôn xong đã được lưu kết quả rồi.
            </p>
            <div className="row">
              <button
                type="button"
                className="btn grow"
                onClick={() => setConfirmClose(false)}
              >
                Ôn tiếp
              </button>
              <button
                type="button"
                className="btn primary grow"
                onClick={() => navigate('/')}
              >
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
