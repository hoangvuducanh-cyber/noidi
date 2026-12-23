import Icon from '../../ui/Icon'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { checkSpeech } from '../../core/ai'
import { loadDeckIndex } from '../../core/content'
import { Confetti, sfx } from '../../core/fx'
import { Mascot, mascotSrc } from '../../core/Mascot'
import { prefetchSpeech, speak, startRecording, type Recording } from '../../core/speech'
import { BottleSprite, GoldenFishSprite, HarborBackdrop, PostcardStamp } from './Art'
import {
  blankWordInSentence,
  finishGameSession,
  harborStars,
  loadGamePool,
  pickWordChoices,
  recordGameAnswer,
  type GameWord,
} from './pool'
import { awardStamp, getSavedTopic } from './storage'

const TOTAL_ROUNDS = 10
const HINT_DELAY_MS = 3000
const ROD_TIP = { x: 186, y: 66 }

// 4 calm non-overlapping anchor slots in the water (as % of stage width/height)
const BOTTLE_SLOTS = [
  { xPct: 0.06, yPct: 0.48, phase: 0.2, glow: 'amber' as const },
  { xPct: 0.52, yPct: 0.49, phase: 1.9, glow: 'aqua' as const },
  { xPct: 0.11, yPct: 0.74, phase: 3.4, glow: 'aqua' as const },
  { xPct: 0.54, yPct: 0.73, phase: 4.8, glow: 'amber' as const },
]

interface RoundOutcome {
  word: GameWord
  ok: boolean
  golden: boolean
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function buildRoundDeck(pool: GameWord[], count: number): GameWord[] {
  if (!pool.length) return []
  const out: GameWord[] = []
  for (let i = 0; i < count; i++) {
    out.push(pool[i % pool.length])
  }
  return out
}

export default function HarborGame() {
  const [params] = useSearchParams()
  const requestedTopic = params.get('topic') ?? getSavedTopic()

  const topicKey = requestedTopic ?? '__default__'
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const loading = loadedKey !== topicKey
  const [pool, setPool] = useState<GameWord[]>([])
  const [topicId, setTopicId] = useState('cafe-order')
  const [topicTitle, setTopicTitle] = useState('Gọi cà phê')
  const [topicEmoji, setTopicEmoji] = useState('☕')
  const [enough, setEnough] = useState(true)

  const [deck, setDeck] = useState<GameWord[]>([])
  const [roundIdx, setRoundIdx] = useState(0)
  const [bottles, setBottles] = useState<GameWord[]>([])
  const [showHint, setShowHint] = useState(false)
  const [score, setScore] = useState(0)
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([])
  const [finished, setFinished] = useState(false)

  // Casting / feedback state
  const [castState, setCastState] = useState<'idle' | 'casting' | 'caught' | 'golden' | 'snapped'>('idle')
  const [castTarget, setCastTarget] = useState<{ x: number; y: number } | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [roundLocked, setRoundLocked] = useState(false)
  const [pop, setPop] = useState<{ id: number; text: string; tone: 'good' | 'bad' | 'golden' } | null>(null)

  // Voice hold-to-speak
  const [recording, setRecording] = useState(false)
  const [checkingVoice, setCheckingVoice] = useState(false)
  const [micNote, setMicNote] = useState<string | null>(null)

  // End summary
  const [earnedXp, setEarnedXp] = useState(0)
  const [reviewedCount, setReviewedCount] = useState(0)
  const [unlockedStamp, setUnlockedStamp] = useState<'new' | 'owned' | null>(null)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const stageSizeRef = useRef({ w: 340, h: 290 })
  const bottleNodesRef = useRef<(HTMLButtonElement | null)[]>([])
  const advanceTimerRef = useRef<number | null>(null)
  const hintTimerRef = useRef<number | null>(null)
  const reviewedRef = useRef(0)
  const spokenRef = useRef(0)
  const scoreRef = useRef(0)
  const finishedRef = useRef(false)
  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)
  const holdActiveRef = useRef(false)

  const currentWord = deck[roundIdx] ?? null

  const clearTimers = () => {
    if (advanceTimerRef.current != null) {
      window.clearTimeout(advanceTimerRef.current)
      advanceTimerRef.current = null
    }
    if (hintTimerRef.current != null) {
      window.clearTimeout(hintTimerRef.current)
      hintTimerRef.current = null
    }
  }

  const setupRound = useCallback(
    (idx: number, roundDeck: GameWord[], allWords: GameWord[]) => {
      clearTimers()
      const target = roundDeck[idx]
      if (!target) return
      setRoundIdx(idx)
      setBottles(pickWordChoices(target, allWords, 4))
      setShowHint(false)
      setCastState('idle')
      setCastTarget(null)
      setPickedId(null)
      setRoundLocked(false)
      setMicNote(null)

      void speak(target.example)
      hintTimerRef.current = window.setTimeout(() => {
        setShowHint(true)
      }, HINT_DELAY_MS)
    },
    [],
  )

  const startNewGame = useCallback(
    (words: GameWord[]) => {
      clearTimers()
      const newDeck = buildRoundDeck(words, TOTAL_ROUNDS)
      reviewedRef.current = 0
      spokenRef.current = 0
      scoreRef.current = 0
      finishedRef.current = false
      setDeck(newDeck)
      setScore(0)
      setOutcomes([])
      setFinished(false)
      setEarnedXp(0)
      setReviewedCount(0)
      setUnlockedStamp(null)
      setPop(null)
      prefetchSpeech(newDeck.slice(0, 4).map(w => w.example))
      setupRound(0, newDeck, words)
    },
    [setupRound],
  )

  useEffect(() => {
    let alive = true
    void Promise.all([
      loadGamePool('harbor', requestedTopic),
      loadDeckIndex().catch(() => null),
    ]).then(([res, index]) => {
      if (!alive) return
      setPool(res.words)
      setTopicId(res.topicId)
      setEnough(res.enough)
      const meta = index?.situations.find(s => s.id === res.topicId)
      if (meta) {
        setTopicTitle(meta.titleVi)
        setTopicEmoji(meta.emoji)
      }
      setLoadedKey(topicKey)
      if (res.enough) startNewGame(res.words)
    })
    return () => {
      alive = false
      clearTimers()
      const rec = recorderRef.current
      if (rec) {
        recorderRef.current = null
        void rec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
      }
    }
  }, [requestedTopic, topicKey, startNewGame])

  // Measure harbor stage once via ResizeObserver (no layout thrash in rAF)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => {
      stageSizeRef.current = { w: Math.max(260, el.clientWidth), h: Math.max(220, el.clientHeight) }
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [loading, enough, finished])

  // Gentle 60fps underwater bottle drift via transform: translate3d
  useEffect(() => {
    if (loading || !enough || finished) return
    const reduced = prefersReducedMotion()
    let rafId = 0

    const positionBottles = (tSec: number) => {
      const { w, h } = stageSizeRef.current
      for (let i = 0; i < BOTTLE_SLOTS.length; i++) {
        const node = bottleNodesRef.current[i]
        if (!node) continue
        const slot = BOTTLE_SLOTS[i]
        const baseX = slot.xPct * w
        const baseY = slot.yPct * h
        const dx = reduced ? 0 : Math.sin(tSec * 0.85 + slot.phase) * 9
        const dy = reduced ? 0 : Math.cos(tSec * 1.35 + slot.phase) * 4.5
        node.style.transform = `translate3d(${(baseX + dx).toFixed(1)}px, ${(baseY + dy).toFixed(1)}px, 0)`
      }
    }

    positionBottles(0)
    if (reduced) return

    const loop = (now: number) => {
      positionBottles(now / 1000)
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [loading, enough, finished, bottles])

  const completeSession = useCallback(
    (finalOutcomes: RoundOutcome[]) => {
      if (finishedRef.current) return
      finishedRef.current = true
      clearTimers()
      setFinished(true)

      const correctCnt = finalOutcomes.filter(o => o.ok).length
      const stars = harborStars(correctCnt, TOTAL_ROUNDS)
      setReviewedCount(reviewedRef.current)

      if (stars === 3) {
        const { isNew } = awardStamp(topicId)
        setUnlockedStamp(isNew ? 'new' : 'owned')
        sfx.done()
      } else {
        sfx.levelUp()
      }

      void finishGameSession({
        score: scoreRef.current,
        reviewed: reviewedRef.current,
        spoken: spokenRef.current,
      }).then(r => setEarnedXp(r.xp))
    },
    [topicId],
  )

  const goNextRound = useCallback(
    (nextOutcomes: RoundOutcome[]) => {
      const nextIdx = roundIdx + 1
      if (nextIdx >= TOTAL_ROUNDS) {
        completeSession(nextOutcomes)
      } else {
        setupRound(nextIdx, deck, pool)
      }
    },
    [roundIdx, completeSession, setupRound, deck, pool],
  )

  const resolveRound = useCallback(
    (opts: { ok: boolean; golden: boolean; bottleIndex: number; pickedWordId: string }) => {
      if (!currentWord || roundLocked) return
      setRoundLocked(true)
      setShowHint(true)
      setPickedId(opts.pickedWordId)
      if (hintTimerRef.current != null) {
        window.clearTimeout(hintTimerRef.current)
        hintTimerRef.current = null
      }

      // Compute SVG coordinates of targeted bottle for casting line animation
      const slot = BOTTLE_SLOTS[opts.bottleIndex] ?? BOTTLE_SLOTS[0]
      setCastTarget({
        x: Math.round((slot.xPct + 0.16) * 360),
        y: Math.round((slot.yPct + 0.08) * 320),
      })

      if (opts.ok) {
        const base = showHint ? 100 : 120
        const gained = opts.golden ? base * 2 : base
        scoreRef.current += gained
        setScore(scoreRef.current)
        setCastState(opts.golden ? 'golden' : 'caught')
        if (opts.golden) {
          spokenRef.current += 1
          sfx.levelUp()
          setPop({ id: Date.now(), text: `Cá vàng! +${gained}`, tone: 'golden' })
        } else {
          sfx.correct()
          setPop({ id: Date.now(), text: `Bắt trúng! +${gained}`, tone: 'good' })
        }
        void recordGameAnswer(currentWord.id, true).then(res => {
          if (res.graded) reviewedRef.current += 1
        })
      } else {
        setCastState('snapped')
        sfx.wrong()
        setPop({ id: Date.now(), text: `Đứt dây! Đáp án: ${currentWord.word}`, tone: 'bad' })
        void recordGameAnswer(currentWord.id, false)
      }

      const nextOutcomes = [...outcomes, { word: currentWord, ok: opts.ok, golden: opts.golden }]
      setOutcomes(nextOutcomes)

      advanceTimerRef.current = window.setTimeout(() => {
        goNextRound(nextOutcomes)
      }, opts.ok ? (opts.golden ? 1400 : 1150) : 1500)
    },
    [currentWord, roundLocked, showHint, outcomes, goNextRound],
  )

  const handleBottleTap = (word: GameWord, idx: number) => {
    if (!currentWord || roundLocked || recording || checkingVoice) return
    resolveRound({
      ok: word.id === currentWord.id,
      golden: false,
      bottleIndex: idx,
      pickedWordId: word.id,
    })
  }

  const startVoiceHold = async () => {
    if (!currentWord || roundLocked || recording || checkingVoice) return
    setMicNote(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicNote('Trình duyệt không hỗ trợ mic, chạm chai phát sáng để câu nhé.')
      return
    }
    holdActiveRef.current = true
    try {
      const rec = await startRecording()
      if (!holdActiveRef.current) {
        void rec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
        return
      }
      recorderRef.current = rec
      setRecording(true)
    } catch {
      holdActiveRef.current = false
      setMicNote('Không mở được micro, chạm chai phát sáng để câu nhé.')
    }
  }

  const endVoiceHold = async () => {
    holdActiveRef.current = false
    const activeRec = recorderRef.current
    if (!activeRec) {
      setRecording(false)
      return
    }
    recorderRef.current = null
    setRecording(false)
    if (!currentWord || roundLocked) {
      void activeRec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
      return
    }

    setCheckingVoice(true)
    try {
      const rec = await activeRec.stop()
      URL.revokeObjectURL(rec.url)
      const res = await checkSpeech(currentWord.word, { audio: rec.blob }, 'repeat')
      if (res.understood) {
        const matchIdx = Math.max(0, bottles.findIndex(b => b.id === currentWord.id))
        resolveRound({
          ok: true,
          golden: true,
          bottleIndex: matchIdx,
          pickedWordId: currentWord.id,
        })
      } else {
        sfx.wrong()
        setMicNote(`Nghe như "${res.heard || '...'}", nói lại hoặc chạm chai nhé.`)
      }
    } catch {
      setMicNote('Không chấm được giọng lúc này, chạm chai để câu tiếp nhé.')
    } finally {
      setCheckingVoice(false)
    }
  }

  const blanked = useMemo(() => {
    if (!currentWord) return { before: '', blanked: '', after: '' }
    return blankWordInSentence(currentWord.example, currentWord.word)
  }, [currentWord])

  if (loading) {
    return (
      <main className="gm-page">
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Câu đèn ở bến cảng</h1>
        </div>
        <div className="card gm-empty">
          <Mascot mood="thinking" size={64} line="Sư phụ Hạc đang treo đèn ở bến cảng…" />
        </div>
      </main>
    )
  }

  if (!enough) {
    return (
      <main className="gm-page">
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Câu đèn ở bến cảng</h1>
        </div>
        <div className="card gm-empty">
          <Mascot mood="empty" size={76} line="Bến cảng cần ít nhất 4 từ để thả chai đèn!" />
          <h2>Học thêm vài từ trước nhé</h2>
          <p className="small">Bộ từ hiện tại mới có {pool.length} từ. Học thêm vài từ rồi ra bến cảng câu đèn cùng Sư phụ Hạc nha.</p>
          <Link to="/vocab" className="btn primary">Đi học từ vựng</Link>
        </div>
      </main>
    )
  }

  // End Summary Screen
  if (finished) {
    const correctCnt = outcomes.filter(o => o.ok).length
    const goldenCnt = outcomes.filter(o => o.golden).length
    const stars = harborStars(correctCnt, TOTAL_ROUNDS)

    return (
      <main className="gm-page">
        {stars === 3 && <Confetti pieces={45} />}
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Thu hoạch ở bến cảng</h1>
        </div>

        <section className="gm-end-hero">
          <img
            className="sticker"
            src={mascotSrc(stars === 3 ? 'party' : 'cat-happy')}
            width={88}
            height={88}
            alt=""
            draggable={false}
          />
          <div className="gm-stars-row" aria-label={`Đạt ${stars} trên 3 sao`}>
            {[1, 2, 3].map(s => (
              <span key={s} className={s <= stars ? '' : 'gm-star-off'}>⭐</span>
            ))}
          </div>
          <div className="gm-end-score">{score.toLocaleString('vi-VN')}</div>
          <div className="gm-end-sub">
            Đúng {correctCnt}/{TOTAL_ROUNDS} câu
            {goldenCnt > 0 ? `, ${goldenCnt} cá vàng` : ''}
          </div>
        </section>

        {/* Collectible Postcard Stamp Reward */}
        {stars === 3 ? (
          <section className="tile tile-gold stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className="caption" style={{ color: 'var(--t-gold-ink)' }}>
              {unlockedStamp === 'new' ? 'Mở được tem mới!' : 'Vẫn giữ được 3 sao!'}
            </span>
            <PostcardStamp emoji={topicEmoji} title={topicTitle} unlocked size="lg" />
          </section>
        ) : (
          <div className="tile tile-sky small" style={{ textAlign: 'center', fontWeight: 600 }}>
            Đạt 9/{TOTAL_ROUNDS} câu (3 sao) để sưu tầm tem bưu thiếp <strong>{topicEmoji} {topicTitle}</strong> nhé!
          </div>
        )}

        <div className="gm-stats-row">
          <div className="gm-stat-box">
            <div className="gm-stat-val">{correctCnt}/{TOTAL_ROUNDS}</div>
            <div className="gm-stat-lbl">Câu trúng</div>
          </div>
          <div className="gm-stat-box">
            <div className="gm-stat-val">{goldenCnt}</div>
            <div className="gm-stat-lbl">Cá vàng</div>
          </div>
          <div className="gm-stat-box">
            <div className="gm-stat-val">+{earnedXp} XP</div>
            <div className="gm-stat-lbl">{reviewedCount > 0 ? `${reviewedCount} từ ôn vàng` : 'Thưởng cảng'}</div>
          </div>
        </div>

        <section className="tray stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Danh sách 10 từ</h3>
            <span className="caption"></span>
          </div>
          <div className="gm-word-list">
            {outcomes.map((o, idx) => (
              <div key={`${o.word.id}-${idx}`} className="gm-word-row">
                <span
                  className={`gm-word-mark ${o.golden ? 'golden' : o.ok ? 'ok' : 'no'}`}
                  aria-label={o.ok ? 'Đúng' : 'Sai'}
                >
                  <Icon name={o.ok ? 'check' : 'close'} size={16} />
                </span>
                <div className="gm-word-main">
                  <div className="gm-word-en">
                    {o.word.emoji} {o.word.word}
                  </div>
                  <div className="gm-word-vi">{o.word.vi}</div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void speak(o.word.word)}
                  aria-label={`Nghe phát âm ${o.word.word}`}
                >
                  <Icon name="speaker" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="gm-end-actions">
          <button type="button" className="btn sun" onClick={() => startNewGame(pool)}>
            Chơi lại
          </button>
          <Link to="/review" className="btn primary">
            Về Ôn vàng
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="gm-game-shell">
      {/* Calm Progress HUD */}
      <header className="gm-hud" aria-label="Tiến độ câu đèn">
        <Link to="/review/game" className="gm-hud-btn" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>

        <div className="grow stack" style={{ gap: 4, padding: '0 4px' }}>
          <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
            <span className="caption">{roundIdx + 1}/{TOTAL_ROUNDS}</span>
            <span className="caption gm-hud-topic">{topicEmoji} {topicTitle}</span>
          </div>
          <div className="progress" aria-label={`Tiến độ ${roundIdx + 1} trên ${TOTAL_ROUNDS}`}>
            <i style={{ width: `${Math.round(((roundIdx + (roundLocked ? 1 : 0)) / TOTAL_ROUNDS) * 100)}%` }} />
          </div>
        </div>

        <span className="gm-hud-pill score" aria-label={`Điểm ${score}`}>
          {score}
        </span>
      </header>

      {/* Listening Sentence Prompt Card */}
      {currentWord && (
        <section className="gm-harbor-prompt" aria-label="Câu ví dụ cần điền">
          <div className="gm-harbor-sentence">
            {blanked.before}
            {roundLocked ? (
              <span className="hl">{blanked.blanked}</span>
            ) : (
              <span className="gm-blank-slot" aria-label="Chỗ trống cần tìm">____</span>
            )}
            {blanked.after}
          </div>

          <div className="gm-harbor-hint-row">
            <span className={`gm-hint-text ${showHint ? 'revealed' : ''}`}>
              {showHint ? `${currentWord.emoji} ${currentWord.vi}` : 'Nghe câu và thả cần câu…'}
            </span>

            <div className="gm-audio-btns">
              <button
                type="button"
                className="gm-mini-btn"
                onClick={() => void speak(currentWord.example, 1)}
                aria-label="Nghe lại câu ví dụ"
              >
                <Icon name="speaker" size={18} /> Nghe
              </button>
              <button
                type="button"
                className="gm-mini-btn"
                onClick={() => void speak(currentWord.example, 0.75)}
                aria-label="Nghe chậm"
              >
                <Icon name="slow" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Daytime Pier & Drifting Bottles Stage */}
      <section className="gm-harbor-stage" ref={stageRef} aria-label="Bến cảng nắng xanh">
        <HarborBackdrop rodTip={ROD_TIP} castTarget={castTarget} castState={castState} />

        {/* cá vàng rising fish effect */}
        {castState === 'golden' && (
          <div className="gm-golden-catch-fx" aria-hidden>
            <GoldenFishSprite />
          </div>
        )}

        {/* Pop callout */}
        {pop && roundLocked && (
          <div key={pop.id} className={`gm-pop ${pop.tone}`} role="status">
            {pop.text}
          </div>
        )}

        {/* 4 Drifting Glowing Bottles */}
        <div className="gm-bottles-layer">
          {bottles.map((b, idx) => {
            const slot = BOTTLE_SLOTS[idx] ?? BOTTLE_SLOTS[0]
            const isTarget = currentWord?.id === b.id
            const isPicked = pickedId === b.id
            let cls = ''
            if (roundLocked) {
              if (isPicked && isTarget) cls = castState === 'golden' ? 'picked-golden' : 'picked-ok'
              else if (isPicked && !isTarget) cls = 'picked-bad'
              else if (isTarget) cls = 'picked-ok'
              else cls = 'dimmed'
            }
            return (
              <button
                key={`${roundIdx}-${b.id}`}
                ref={el => {
                  bottleNodesRef.current[idx] = el
                }}
                type="button"
                className={`gm-bottle-btn ${cls}`}
                onClick={() => handleBottleTap(b, idx)}
                disabled={roundLocked || recording || checkingVoice}
              >
                <BottleSprite glow={cls === 'picked-golden' ? 'golden' : slot.glow} />
                <span className="gm-bottle-label">{b.word}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Emerald Round Hold-to-Talk Mic Button ("Câu bằng giọng") */}
      <section className="gm-harbor-dock" aria-label="Câu bằng giọng nói">
        <div className="gm-harbor-mic-wrap">
          <button
            type="button"
            className={`gm-harbor-mic ${recording ? 'recording' : ''}`}
            disabled={roundLocked || checkingVoice}
            aria-label={recording ? 'Thả tay để gửi giọng nói' : 'Giữ để câu bằng giọng'}
            onPointerDown={e => {
              e.currentTarget.setPointerCapture?.(e.pointerId)
              void startVoiceHold()
            }}
            onPointerUp={() => void endVoiceHold()}
            onPointerCancel={() => void endVoiceHold()}
            onKeyDown={e => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault()
                if (recording) void endVoiceHold()
                else void startVoiceHold()
              }
            }}
          >
            <Icon name={recording ? 'stop' : 'mic'} size={28} />
          </button>
          <div className="gm-harbor-mic-meta">
            <span className="gm-harbor-mic-title">
              {checkingVoice
                ? 'Đang kéo cần câu…'
                : recording
                  ? 'Đang nghe… thả tay để câu'
                  : 'Câu bằng giọng'}
            </span>
            <span className="gm-harbor-mic-sub">
              {micNote ?? 'Giữ nút rồi nói từ còn thiếu, được gấp đôi điểm'}
            </span>
          </div>
        </div>

        {roundLocked && (
          <button
            type="button"
            className="btn primary"
            style={{ minHeight: 44, padding: '0 16px' }}
            onClick={() => {
              clearTimers()
              goNextRound(outcomes)
            }}
          >
            Tiếp
          </button>
        )}
      </section>
    </main>
  )
}
