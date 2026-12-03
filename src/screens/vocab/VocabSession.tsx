import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Mascot, mascotLine, mascotSrc, type Mood } from '../../core/Mascot'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { bump, db, getSettings } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { grade, markKnown } from '../../core/srs'
import type { Card, SituationMeta, VocabSet, Word } from '../../core/types'
import SpeakInput, { type SpeakSubmission } from '../learn/SpeakInput'
import WordMarks from '../learn/WordMarks'
import { categoryTile } from '../learn/categories'
import { ComboBadge, HighlightedSentence, XpCountUp } from './VocabWidgets'
import {
  POS_LABEL,
  buildWordChoices,
  checkWordBlank,
  isWordCard,
  makeWordBlank,
  wordCard,
} from './vocabHelpers'

type StepIndex = 0 | 1 | 2 | 3 | 4

interface StepOutcome {
  ok: boolean
  picked?: string
  speakResult?: SpeakCheck
  line: string
  mood: Mood
}

const STEP_CHIPS: Record<StepIndex, { label: string; cls: string }> = {
  0: { label: 'Lật thẻ', cls: 'step-build' },
  1: { label: 'Nghe chọn', cls: 'step-listen' },
  2: { label: 'Nhìn nghĩa', cls: 'step-substitute' },
  3: { label: 'Điền từ', cls: 'step-fill' },
  4: { label: 'Nói từ', cls: 'step-shadow' },
}

export default function VocabSession() {
  const { situationId = '' } = useParams()
  const navigate = useNavigate()

  const [meta, setMeta] = useState<SituationMeta | null>(null)
  const [vocab, setVocab] = useState<VocabSet | null>(null)
  const [queue, setQueue] = useState<Word[]>([])
  const [allLearnedMode, setAllLearnedMode] = useState(false)
  const [loadedState, setLoadedState] = useState<{ id: string; status: 'ready' | 'missing' } | null>(null)

  const [wordIdx, setWordIdx] = useState(0)
  const [step, setStep] = useState<StepIndex>(0)
  const [flipped, setFlipped] = useState(false)
  const [typed, setTyped] = useState('')
  const [stepDOk, setStepDOk] = useState(true)
  const [speakBusy, setSpeakBusy] = useState(false)
  const [speakError, setSpeakError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<StepOutcome | null>(null)

  const [combo, setCombo] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [learnedWords, setLearnedWords] = useState<Word[]>([])
  const [skippedWords, setSkippedWords] = useState<Word[]>([])
  const [savingWord, setSavingWord] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [done, setDone] = useState(false)
  const [finishLine, setFinishLine] = useState('')
  const doneSoundPlayed = useRef(false)

  useEffect(() => {
    let active = true

    Promise.all([
      loadVocab(situationId),
      getSettings(),
      db.cards.toArray(),
      loadDeckIndex().catch(() => ({ situations: [] })),
    ])
      .then(([set, settings, cards, deckIdx]) => {
        if (!active) return
        if (!set || !Array.isArray(set.words) || set.words.length === 0) {
          setLoadedState({ id: situationId, status: 'missing' })
          return
        }
        setMeta(deckIdx.situations.find(s => s.id === situationId) ?? null)
        setVocab(set)

        const cardById = new Map<string, Card>()
        for (const c of cards.filter(isWordCard)) cardById.set(c.id, c)

        const limit = Math.max(1, (settings.newPerDay || 5) * 2)
        const unlearned = set.words.filter(w => (cardById.get(w.id)?.level ?? 0) === 0)
        if (unlearned.length > 0) {
          setQueue(unlearned.slice(0, limit))
          setAllLearnedMode(false)
        } else {
          setQueue([])
          setAllLearnedMode(true)
        }
        setLoadedState({ id: situationId, status: 'ready' })
      })
      .catch(() => {
        if (active) setLoadedState({ id: situationId, status: 'missing' })
      })

    return () => {
      active = false
    }
  }, [situationId])

  const status = !loadedState || loadedState.id !== situationId ? 'loading' : loadedState.status

  const word = queue[wordIdx]

  useEffect(() => {
    if (status !== 'ready' || done || !word) return
    if (step === 0 || step === 1) {
      void speak(word.word, 1)
    }
  }, [status, done, word, step])

  useEffect(() => {
    if (done && !doneSoundPlayed.current) {
      doneSoundPlayed.current = true
      sfx.done()
    }
  }, [done])

  const listenChoices = useMemo(() => {
    if (!word || !vocab) return []
    return buildWordChoices(word, vocab.words, 'vi', 4)
  }, [word, vocab])

  const meaningChoices = useMemo(() => {
    if (!word || !vocab) return []
    return buildWordChoices(word, vocab.words, 'word', 4)
  }, [word, vocab])

  const blankEx = useMemo(() => {
    if (!word) return null
    return makeWordBlank(word.example, word.word)
  }, [word])

  function startPracticeAnyway() {
    if (!vocab) return
    void Promise.all([getSettings(), db.cards.toArray()]).then(([settings, cards]) => {
      const cardById = new Map<string, Card>()
      for (const c of cards.filter(isWordCard)) cardById.set(c.id, c)
      const limit = Math.max(1, (settings.newPerDay || 5) * 2)
      const sorted = [...vocab.words].sort(
        (a, b) => (cardById.get(a.id)?.level ?? 0) - (cardById.get(b.id)?.level ?? 0),
      )
      setQueue(sorted.slice(0, limit))
      setAllLearnedMode(false)
    })
  }

  function applyFeedback(ok: boolean, extra?: { picked?: string; speakResult?: SpeakCheck }) {
    if (ok) {
      sfx.correct()
      const nextCombo = combo + 1
      setCombo(nextCombo)
      const mood: Mood = nextCombo >= 3 ? 'wow' : 'correct'
      setOutcome({ ok: true, mood, line: mascotLine(mood), ...extra })
    } else {
      sfx.wrong()
      setCombo(0)
      setMistakes(m => m + 1)
      setOutcome({ ok: false, mood: 'wrong', line: mascotLine('wrong'), ...extra })
    }
  }

  function handleFlip() {
    sfx.flip()
    setFlipped(f => !f)
  }

  function handleListenPick(ch: { text: string; correct: boolean }) {
    if (outcome) return
    applyFeedback(ch.correct, { picked: ch.text })
  }

  function handleMeaningPick(ch: { text: string; correct: boolean }) {
    if (outcome) return
    applyFeedback(ch.correct, { picked: ch.text })
  }

  function handleBlankSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!word || !blankEx || !typed.trim() || outcome) return
    const ok = checkWordBlank(typed, word.word, blankEx.blank)
    setStepDOk(ok)
    applyFeedback(ok, { picked: typed.trim() })
  }

  async function handleSpeakSubmit(sub: SpeakSubmission) {
    if (!word || outcome) return
    setSpeakBusy(true)
    setSpeakError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(word.word, said, 'repeat')
      applyFeedback(res.understood, { speakResult: res })
    } catch (err) {
      setSpeakError(err instanceof Error ? err.message : 'Không kiểm tra được lúc này. Bạn thử lại hoặc bỏ qua nhé.')
    } finally {
      if (sub.kind === 'audio') URL.revokeObjectURL(sub.url)
      setSpeakBusy(false)
    }
  }

  async function finishCurrentWord() {
    if (!word || savingWord) return
    setSavingWord(true)
    try {
      const merged = await wordCard(word, situationId)
      const graded = grade(merged, stepDOk)
      await db.cards.put(graded)
      await bump({ learned: 1, xp: 5 })

      setLearnedWords(prev => [...prev, word])
      nextWord()
    } finally {
      setSavingWord(false)
    }
  }

  /** "Đã thuộc, bỏ qua" like MochiVocab: no drills, straight to the top level. */
  async function skipKnownWord() {
    if (!word || savingWord) return
    setSavingWord(true)
    try {
      await db.cards.put(markKnown(await wordCard(word, situationId)))
      await bump({ xp: 1 })
      sfx.flip()
      setSkippedWords(prev => [...prev, word])
      nextWord()
    } finally {
      setSavingWord(false)
    }
  }

  function nextWord() {
    if (wordIdx + 1 < queue.length) {
      setWordIdx(i => i + 1)
      setStep(0)
      setFlipped(false)
      setTyped('')
      setStepDOk(true)
      setOutcome(null)
      setSpeakError(null)
    } else {
      setFinishLine(mascotLine(mistakes === 0 ? 'perfect' : 'done'))
      setDone(true)
    }
  }

  function advanceStep() {
    if (step < 4) {
      setStep(s => (s + 1) as StepIndex)
      setOutcome(null)
      setTyped('')
      setSpeakError(null)
    } else {
      void finishCurrentWord()
    }
  }

  if (status === 'loading') {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <p className="muted" style={{ textAlign: 'center' }}>
            Đang chuẩn bị từ mới…
          </p>
        </div>
      </main>
    )
  }

  if (status === 'missing') {
    return (
      <main className="nd-session">
        <div className="nd-session-top">
          <button type="button" className="icon-btn" aria-label="Quay lại" onClick={() => navigate('/vocab')}>
            ←
          </button>
          <strong className="grow">Học từ vựng</strong>
        </div>
        <div className="nd-session-body">
          <div className="card stack" style={{ gap: 14 }}>
            <Mascot mood="empty" size={78} line="Đang cập nhật từ vựng cho chủ đề này nha!" />
            <h2 style={{ margin: 0 }}>Đang cập nhật từ vựng</h2>
            <p className="muted" style={{ margin: 0 }}>
              Quay lại chọn chủ đề khác hoặc luyện câu giao tiếp nhé.
            </p>
          </div>
        </div>
        <div className="nd-session-foot">
          <button type="button" className="btn primary block" onClick={() => navigate('/vocab')}>
            Về danh sách Từ vựng
          </button>
        </div>
      </main>
    )
  }

  if (allLearnedMode && queue.length === 0) {
    return (
      <main className="nd-session">
        <div className="nd-session-top">
          <button
            type="button"
            className="icon-btn"
            aria-label="Quay lại"
            onClick={() => navigate(`/vocab/${situationId}`)}
          >
            ←
          </button>
          <strong className="grow">{meta?.titleVi ?? 'Từ vựng'}</strong>
        </div>
        <div className="nd-session-body">
          <div className="mc-finish">
            <div className="mc-finish-inner">
              <img
                className="sticker mc-finish-sticker"
                src={mascotSrc('trophy')}
                width={112}
                height={112}
                alt=""
                draggable={false}
              />
              <span className="label">HOÀN THÀNH BỘ TỪ</span>
              <h2 className="mc-finish-title">Đã học hết từ mới!</h2>
              <div className="mascot-bubble">
                Bạn đã nạp sạch từ mới chủ đề này rồi! Ghép vào câu nói ngay thôi!
              </div>
              <p className="mc-finish-sub">
                Giờ ghép các từ này vào câu giao tiếp thực tế hoặc luyện lại cho nhớ sâu hơn nhé.
              </p>
            </div>
          </div>
        </div>
        <div className="nd-session-foot">
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate(`/learn/${situationId}`)}
          >
            Học câu với các từ này →
          </button>
          <button type="button" className="btn sun block" onClick={startPracticeAnyway}>
            Luyện lại các từ yếu nhất
          </button>
          <button type="button" className="btn ghost block" onClick={() => navigate('/vocab')}>
            Về Từ vựng
          </button>
        </div>
      </main>
    )
  }

  if (done) {
    const xpEarned = learnedWords.length * 5
    const tile = categoryTile(meta?.category ?? '')

    return (
      <main className="nd-session">
        <Confetti />
        <div className="nd-session-body" style={{ justifyContent: 'flex-start' }}>
          <div className="mc-finish">
            <div className="mc-finish-inner">
              <img
                className="sticker mc-finish-sticker"
                src={mascotSrc(mistakes === 0 ? 'party' : 'cat-love')}
                width={112}
                height={112}
                alt=""
                draggable={false}
              />
              <span className="label">HOÀN THÀNH BỘ TỪ</span>
              <h1 className="mc-finish-title">Hoàn thành bộ từ!</h1>
              {meta && (
                <p className="mc-finish-sub">
                  {meta.emoji} {meta.titleVi}
                </p>
              )}
              <div className="mascot-bubble">{finishLine}</div>
            </div>
          </div>

          <div className="mc-finish-stats">
            <div className="tile tile-gold mc-stat-chip">
              <div className="mc-stat-val">
                <XpCountUp target={xpEarned} suffix="" />
              </div>
              <div className="mc-stat-lbl">XP</div>
            </div>
            <div className="tile tile-mint mc-stat-chip">
              <div className="mc-stat-val">{learnedWords.length}</div>
              <div className="mc-stat-lbl">Từ mới</div>
            </div>
            <div className="tile tile-sky mc-stat-chip">
              <div className="mc-stat-val">
                {skippedWords.length > 0 ? skippedWords.length : mistakes === 0 ? '100%' : `${mistakes}`}
              </div>
              <div className="mc-stat-lbl">
                {skippedWords.length > 0 ? 'Đã thuộc' : mistakes === 0 ? 'Chuẩn xác' : 'Lần nhầm'}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {learnedWords.length > 0 && <h3 style={{ margin: '4px 0' }}>Từ vừa học</h3>}
            {learnedWords.map(w => (
              <div key={w.id} className="mv-word-row">
                <span className={`mv-word-emoji tile-${tile}`} aria-hidden>
                  {w.emoji}
                </span>
                <div className="grow">
                  <div className="row" style={{ gap: 6 }}>
                    <strong className="display">{w.word}</strong>
                    <span className="small muted">{w.ipa}</span>
                  </div>
                  <div className="small">{w.vi}</div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Nghe ${w.word}`}
                  onClick={() => void speak(w.word, 1)}
                >
                  🔊
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="nd-session-foot">
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate(`/learn/${situationId}`)}
          >
            Học câu với các từ này →
          </button>
          <button type="button" className="btn sun block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
        </div>
      </main>
    )
  }

  if (!word) return null

  const totalSteps = queue.length * 5
  const completedSteps = wordIdx * 5 + step + (outcome ? 1 : 0)
  const pct = Math.max(4, Math.round((completedSteps / totalSteps) * 100))
  const stepChip = STEP_CHIPS[step]
  const topicTile = categoryTile(meta?.category ?? '')

  return (
    <main className="nd-session">
      <div className="nd-session-top">
        <button
          type="button"
          className="icon-btn"
          aria-label="Đóng buổi học từ"
          onClick={() => {
            if (wordIdx > 0 || step > 0 || outcome) setConfirmClose(true)
            else navigate(`/vocab/${situationId}`)
          }}
        >
          ✕
        </button>
        <div className="nd-session-progress grow">
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className={`nd-step-label ${stepChip.cls}`}>{stepChip.label}</span>
        <ComboBadge combo={combo} />
      </div>

      <div className="nd-session-meta">
        <span className="caption">
          {meta ? `${meta.emoji} ${meta.titleVi}` : 'Từ vựng'}
        </span>
        <span className="caption" style={{ fontVariantNumeric: 'tabular-nums' }}>
          Từ {wordIdx + 1}/{queue.length}
        </span>
      </div>

      <div className="nd-session-body">
        {/* Step a: Flashcard */}
        {step === 0 && (
          <div className="mv-flip-scene">
            <div
              className={`mv-flip-card ${flipped ? 'flipped' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={flipped}
              aria-label={flipped ? 'Chạm để lật lại mặt trước' : 'Chạm để lật thẻ xem nghĩa'}
              onClick={handleFlip}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleFlip()
                }
              }}
            >
              <div className="mv-flip-face mv-flip-front">
                <span className={`mv-emoji-circle tile-${topicTile}`} aria-hidden>
                  {word.emoji}
                </span>
                <div className="mv-flash-word">{word.word}</div>
                <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
                  <span className="muted">{word.ipa}</span>
                  <span className="tag">{POS_LABEL[word.pos] ?? word.pos}</span>
                </div>
                <button
                  type="button"
                  className="btn sun"
                  style={{ marginTop: 6 }}
                  onClick={e => {
                    e.stopPropagation()
                    void speak(word.word, 1)
                  }}
                >
                  🔊 Nghe phát âm
                </button>
                <span className="caption" style={{ marginTop: 4 }}>
                  Chạm thẻ để lật xem nghĩa
                </span>
              </div>

              <div className="mv-flip-face mv-flip-back">
                <div className="row" style={{ gap: 10 }}>
                  <span className={`mv-emoji-circle sm tile-${topicTile}`} aria-hidden>
                    {word.emoji}
                  </span>
                  <div className="stack" style={{ gap: 1, textAlign: 'left' }}>
                    <strong className="display" style={{ fontSize: 22 }}>
                      {word.word}
                    </strong>
                    <span className="caption">{word.ipa}</span>
                  </div>
                </div>
                <div className="nd-phrase-en" style={{ color: 'var(--text)' }}>
                  {word.vi}
                </div>
                <div className="mv-example-box">
                  <div className="grow stack" style={{ gap: 4 }}>
                    <div style={{ fontWeight: 700, lineHeight: 1.44 }}>
                      <HighlightedSentence sentence={word.example} word={word.word} />
                    </div>
                    <div className="small muted">{word.exampleVi}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Nghe câu ví dụ"
                    onClick={e => {
                      e.stopPropagation()
                      void speak(word.example, 1)
                    }}
                  >
                    🔊
                  </button>
                </div>
                <span className="caption">Chạm thẻ để lật lại</span>
              </div>
            </div>
          </div>
        )}

        {/* Step b: Nghe chọn nghĩa */}
        {step === 1 && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              <span className="caption">Nghe từ và chọn nghĩa đúng</span>
              <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
                <button
                  type="button"
                  className="btn sun grow"
                  onClick={() => void speak(word.word, 1)}
                >
                  🔊 Nghe từ
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Nghe chậm"
                  onClick={() => void speak(word.word, 0.7)}
                >
                  🐢 Chậm
                </button>
              </div>
            </div>

            <div className="mv-choice-grid">
              {listenChoices.map((ch, i) => {
                const picked = outcome?.picked === ch.text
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
                    onClick={() => handleListenPick(ch)}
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

        {/* Step c: Nhìn nghĩa chọn từ */}
        {step === 2 && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              <span className={`mv-emoji-circle tile-${topicTile}`} aria-hidden>
                {word.emoji}
              </span>
              <div className="nd-phrase-en">{word.vi}</div>
              <span className="tag">{POS_LABEL[word.pos] ?? word.pos}</span>
            </div>

            <div className="mv-choice-grid">
              {meaningChoices.map((ch, i) => {
                const picked = outcome?.picked === ch.text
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
                    onClick={() => handleMeaningPick(ch)}
                  >
                    <span style={{ fontSize: 16.5, fontWeight: 800 }}>{ch.text}</span>
                    {outcome && ch.correct && <span>✓</span>}
                    {outcome && picked && !ch.correct && <span>✕</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Step d: Điền từ */}
        {step === 3 && blankEx && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              <span className={`mv-emoji-circle sm tile-${topicTile}`} aria-hidden>
                {word.emoji}
              </span>
              <div className="nd-blank-sentence">
                {blankEx.before}
                <span className="mv-blank-chip">
                  {outcome ? blankEx.blank : typed.trim() || blankEx.letterHint}
                </span>
                {blankEx.after}
              </div>
              <div className="mv-letter-hint" aria-label="Gợi ý số chữ cái">
                {blankEx.letterHint}
              </div>
              <div className="small muted">{word.exampleVi}</div>
            </div>

            {!outcome && (
              <form className="stack" onSubmit={handleBlankSubmit}>
                <input
                  className="input"
                  type="text"
                  value={typed}
                  onChange={e => setTyped(e.target.value)}
                  placeholder="Gõ từ còn thiếu…"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button type="submit" className="btn primary block" disabled={!typed.trim()}>
                  Kiểm tra
                </button>
              </form>
            )}
          </div>
        )}

        {/* Step e: Nói từ (optional) */}
        {step === 4 && (
          <div className="nd-step-card">
            <div className="mv-prompt-center">
              <span className={`mv-emoji-circle sm tile-${topicTile}`} aria-hidden>
                {word.emoji}
              </span>
              <div className="display" style={{ fontSize: 30 }}>
                {word.word}
              </div>
              <div className="muted">{word.ipa}</div>
              <button
                type="button"
                className="btn sun"
                onClick={() => void speak(word.word, 1)}
              >
                🔊 Nghe mẫu
              </button>
            </div>

            {speakError && <div className="nd-feedback bad small">{speakError}</div>}

            {!outcome && (
              <>
                <SpeakInput
                  key={word.id}
                  busy={speakBusy}
                  placeholder={`Gõ "${word.word}"…`}
                  onSubmit={handleSpeakSubmit}
                />
                <button
                  type="button"
                  className="btn nd-skip-btn block"
                  disabled={speakBusy || savingWord}
                  onClick={() => void finishCurrentWord()}
                >
                  Bỏ qua bước nói →
                </button>
              </>
            )}
          </div>
        )}

        {/* Answer feedback (steps b-e) */}
        {outcome && (
          <div
            className={`nd-feedback ${outcome.ok ? 'good mv-flash-good' : 'bad mv-shake'}`}
            role="status"
          >
            <Mascot mood={outcome.mood} size={56} line={outcome.line} />
            {outcome.speakResult && <WordMarks target={word.word} result={outcome.speakResult} />}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 2 }}>
              <div className="grow">
                <div>
                  <span className="hl display" style={{ fontSize: '1.1rem' }}>
                    {word.word}
                  </span>{' '}
                  <span className="small muted">{word.ipa}</span>
                </div>
                <div className="small">{word.vi}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Nghe ${word.word}`}
                onClick={() => void speak(word.word, 1)}
              >
                🔊
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      {step === 0 && (
        <div className="nd-session-foot">
          {!flipped ? (
            <div className="stack" style={{ gap: 10 }}>
              <button type="button" className="btn primary block" onClick={handleFlip}>
                Lật thẻ xem nghĩa
              </button>
              <button type="button" className="btn nd-skip-btn block" disabled={savingWord} onClick={() => void skipKnownWord()}>
                ✅ Đã thuộc, bỏ qua
              </button>
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              <button type="button" className="btn good block" onClick={advanceStep}>
                Luyện từ này →
              </button>
              <button type="button" className="btn nd-skip-btn block" disabled={savingWord} onClick={() => void skipKnownWord()}>
                ✅ Đã thuộc, bỏ qua
              </button>
            </div>
          )}
        </div>
      )}

      {step > 0 && outcome && (
        <div className="nd-session-foot">
          <button
            type="button"
            className={`btn ${outcome.ok ? 'good' : 'primary'} block`}
            disabled={savingWord}
            onClick={advanceStep}
          >
            {savingWord
              ? 'Đang lưu…'
              : step < 4
                ? 'Tiếp tục →'
                : wordIdx + 1 < queue.length
                  ? 'Từ tiếp theo →'
                  : 'Hoàn thành →'}
          </button>
        </div>
      )}

      {confirmClose && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận thoát buổi học từ">
          <div className="nd-dialog">
            <h3>Dừng học từ mới?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Các từ bạn đã hoàn thành đã được lưu vào kho từ vựng.
            </p>
            <div className="row">
              <button type="button" className="btn grow" onClick={() => setConfirmClose(false)}>
                Học tiếp
              </button>
              <button
                type="button"
                className="btn primary grow"
                onClick={() => navigate(`/vocab/${situationId}`)}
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
