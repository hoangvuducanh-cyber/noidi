import Icon from '../../ui/Icon'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { checkSpeech } from '../../core/ai'
import { Confetti, sfx } from '../../core/fx'
import { Mascot, mascotSrc } from '../../core/Mascot'
import { speak, startRecording, type Recording } from '../../core/speech'
import { CafeBackdrop, CupSprite, CustomerSprite, type CustomerMood } from './Art'
import {
  finishGameSession,
  loadGamePool,
  pickWordChoices,
  recordGameAnswer,
  type GameWord,
} from './pool'
import { getCafeBest, getSavedTopic, saveCafeBest } from './storage'

interface Customer {
  uid: number
  lane: 0 | 1 | 2
  variant: number
  word: GameWord
  progress: number // 0 = top awning, 1 = reached counter
  mood: CustomerMood
  leaving?: boolean
}

interface FlyingCup {
  id: number
  lane: 0 | 1 | 2
  golden?: boolean
}

interface PopMsg {
  id: number
  text: string
  tone: 'good' | 'bad' | 'golden'
}

const MAX_HEARTS = 3

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export default function CafeGame() {
  const [params] = useSearchParams()
  const requestedTopic = params.get('topic') ?? getSavedTopic()

  const topicKey = requestedTopic ?? '__default__'
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const loading = loadedKey !== topicKey
  const [pool, setPool] = useState<GameWord[]>([])
  const [enough, setEnough] = useState(true)
  const [phase, setPhase] = useState<'playing' | 'paused' | 'over'>('playing')
  const [laneTravel, setLaneTravel] = useState(210)

  const [customers, setCustomers] = useState<Customer[]>([])
  const [hearts, setHearts] = useState(MAX_HEARTS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [cups, setCups] = useState<GameWord[]>([])
  const [cupFlash, setCupFlash] = useState<{ id: string; kind: 'ok' | 'bad' } | null>(null)
  const [flyingCup, setFlyingCup] = useState<FlyingCup | null>(null)
  const [pop, setPop] = useState<PopMsg | null>(null)
  const [baristaArt, setBaristaArt] = useState<'cat' | 'cat-happy' | 'cat-weary' | 'cat-love'>('cat')

  // Voice hold-to-speak state
  const [recording, setRecording] = useState(false)
  const [checkingVoice, setCheckingVoice] = useState(false)
  const [micHint, setMicHint] = useState<string | null>(null)

  // End summary state
  const [bestScore, setBestScore] = useState(() => getCafeBest())
  const [isNewBest, setIsNewBest] = useState(false)
  const [earnedXp, setEarnedXp] = useState(0)
  const [reviewedCount, setReviewedCount] = useState(0)
  const [missedWords, setMissedWords] = useState<GameWord[]>([])

  // Refs for 60fps rAF loop without React re-renders per frame
  const poolRef = useRef<GameWord[]>([])
  const customersRef = useRef<Customer[]>([])
  const custNodesRef = useRef<Map<number, HTMLDivElement>>(new Map())
  const lanesRef = useRef<HTMLDivElement | null>(null)
  const laneTravelRef = useRef(210)
  const phaseRef = useRef<'playing' | 'paused' | 'over'>('playing')
  const micPausedRef = useRef(false)
  const heartsRef = useRef(MAX_HEARTS)
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const correctRef = useRef(0)
  const reviewedRef = useRef(0)
  const spokenRef = useRef(0)
  const finishedRef = useRef(false)
  const missedMapRef = useRef<Map<string, GameWord>>(new Map())
  const nextUidRef = useRef(1)
  const wordCursorRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const frontIdRef = useRef<number | null>(null)
  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)
  const holdActiveRef = useRef(false)

  const speedLevel = 1 + Math.floor(correctCount / 10)

  const showPop = useCallback((text: string, tone: 'good' | 'bad' | 'golden') => {
    setPop({ id: Date.now() + Math.random(), text, tone })
  }, [])

  const pickNextWord = useCallback((currentCustomers: Customer[]): GameWord | null => {
    const list = poolRef.current
    if (!list.length) return null
    const activeIds = new Set(currentCustomers.filter(c => !c.leaving).map(c => c.word.id))
    for (let tries = 0; tries < list.length; tries++) {
      const idx = (wordCursorRef.current + tries) % list.length
      const cand = list[idx]
      if (!activeIds.has(cand.id)) {
        wordCursorRef.current = (idx + 1) % list.length
        return cand
      }
    }
    const cand = list[wordCursorRef.current % list.length]
    wordCursorRef.current = (wordCursorRef.current + 1) % list.length
    return cand
  }, [])

  const syncFrontAndCups = useCallback((list: Customer[]) => {
    const active = list.filter(c => !c.leaving)
    if (!active.length) {
      if (frontIdRef.current !== null) frontIdRef.current = null
      return
    }
    let front = active[0]
    for (const c of active) if (c.progress > front.progress) front = c
    if (front.uid !== frontIdRef.current) {
      frontIdRef.current = front.uid
      const otherIds = new Set(active.filter(c => c.uid !== front.uid).map(c => c.word.id))
      setCups(pickWordChoices(front.word, poolRef.current, 4, otherIds))
    }
  }, [])

  const spawnCustomer = useCallback(
    (preferredLane?: 0 | 1 | 2) => {
      const list = customersRef.current
      const active = list.filter(c => !c.leaving)
      const maxActive = correctRef.current >= 20 ? 4 : 3
      if (active.length >= maxActive) return

      const candidateLanes: (0 | 1 | 2)[] = preferredLane != null ? [preferredLane, 0, 1, 2] : [0, 1, 2]
      const openLanes = candidateLanes.filter(lane => {
        const inLane = active.filter(c => c.lane === lane)
        if (inLane.length === 0) return true
        // Only allow a 2nd customer in the same lane if existing one is past halfway
        return inLane.length === 1 && inLane[0].progress > 0.45
      })
      if (!openLanes.length) return

      const lane =
        preferredLane != null && openLanes.includes(preferredLane)
          ? preferredLane
          : openLanes[Math.floor(Math.random() * openLanes.length)]

      const word = pickNextWord(active)
      if (!word) return

      const created: Customer = {
        uid: nextUidRef.current++,
        lane,
        variant: (nextUidRef.current + lane) % 5,
        word,
        progress: 0.02,
        mood: 'normal',
      }
      const next = [...list, created]
      customersRef.current = next
      setCustomers(next)
      syncFrontAndCups(next)
    },
    [pickNextWord, syncFrontAndCups],
  )

  const endGame = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true
    phaseRef.current = 'over'
    setPhase('over')

    const finalScore = scoreRef.current
    const { best, isNewBest: freshBest } = saveCafeBest(finalScore)
    setBestScore(best)
    setIsNewBest(freshBest && finalScore > 0)
    setMissedWords([...missedMapRef.current.values()])
    setReviewedCount(reviewedRef.current)
    if (freshBest && finalScore > 0) sfx.done()
    else sfx.flip()

    void finishGameSession({
      score: finalScore,
      reviewed: reviewedRef.current,
      spoken: spokenRef.current,
    }).then(r => setEarnedXp(r.xp))
  }, [])

  const applyMiss = useCallback(
    (word: GameWord, reason: 'wrong' | 'timeout') => {
      sfx.wrong()
      comboRef.current = 0
      setCombo(0)
      setBaristaArt('cat-weary')
      missedMapRef.current.set(word.id, word)
      void recordGameAnswer(word.id, false)

      const nextHearts = Math.max(0, heartsRef.current - 1)
      heartsRef.current = nextHearts
      setHearts(nextHearts)
      showPop(reason === 'timeout' ? 'Khách đi mất! mất 1 tim' : 'Nhầm cốc! mất 1 tim', 'bad')

      if (nextHearts <= 0) {
        endGame()
      }
    },
    [endGame, showPop],
  )

  const startFreshRun = useCallback(
    (words: GameWord[]) => {
      poolRef.current = words
      customersRef.current = []
      custNodesRef.current.clear()
      phaseRef.current = 'playing'
      micPausedRef.current = false
      heartsRef.current = MAX_HEARTS
      scoreRef.current = 0
      comboRef.current = 0
      correctRef.current = 0
      reviewedRef.current = 0
      spokenRef.current = 0
      finishedRef.current = false
      missedMapRef.current.clear()
      frontIdRef.current = null
      wordCursorRef.current = 0
      spawnTimerRef.current = 0

      setPhase('playing')
      setCustomers([])
      setHearts(MAX_HEARTS)
      setScore(0)
      setCombo(0)
      setMaxCombo(0)
      setCorrectCount(0)
      setCups([])
      setCupFlash(null)
      setFlyingCup(null)
      setPop(null)
      setBaristaArt('cat')
      setMicHint(null)
      setIsNewBest(false)
      setEarnedXp(0)
      setReviewedCount(0)
      setMissedWords([])

      if (words.length >= 4) {
        spawnCustomer(1)
      }
    },
    [spawnCustomer],
  )

  // Load pool on mount / topic change
  useEffect(() => {
    let alive = true
    void loadGamePool('cafe', requestedTopic).then(res => {
      if (!alive) return
      setPool(res.words)
      setEnough(res.enough)
      setLoadedKey(topicKey)
      if (res.enough) startFreshRun(res.words)
    })
    return () => {
      alive = false
    }
  }, [requestedTopic, topicKey, startFreshRun])

  // Track lanes travel distance cleanly via ResizeObserver (no layout reads in rAF)
  useEffect(() => {
    const el = lanesRef.current
    if (!el) return
    const update = () => {
      const travel = Math.max(120, el.clientHeight - 86)
      laneTravelRef.current = travel
      setLaneTravel(travel)
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [loading, enough, phase])

  // Cleanup active recorder on unmount
  useEffect(() => {
    return () => {
      const rec = recorderRef.current
      if (rec) {
        recorderRef.current = null
        void rec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
      }
    }
  }, [])

  // 60fps requestAnimationFrame loop moving customers smoothly via transform: translate3d
  useEffect(() => {
    if (loading || !enough || phase !== 'playing') return
    let rafId = 0
    let lastTs = performance.now()
    const reduced = prefersReducedMotion()

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000)
      lastTs = now

      if (phaseRef.current === 'playing' && !micPausedRef.current) {
        const lv = 1 + Math.floor(correctRef.current / 10)
        const baseSpeed = reduced ? 0.044 : 0.056
        const walkSpeed = baseSpeed * (1 + (lv - 1) * 0.18)
        const spawnEvery = Math.max(1.55, 3.05 - (lv - 1) * 0.24)

        spawnTimerRef.current += dt
        const list = customersRef.current
        const timedOut: Customer[] = []
        let urgencyChanged = false

        for (const c of list) {
          if (c.leaving) continue
          c.progress += walkSpeed * dt
          if (c.progress >= 1) {
            c.leaving = true
            timedOut.push(c)
          } else {
            if (c.progress > 0.74 && c.mood === 'normal') {
              c.mood = 'urgent'
              urgencyChanged = true
            }
            const node = custNodesRef.current.get(c.uid)
            if (node) {
              const y = Math.round(c.progress * laneTravelRef.current * 10) / 10
              node.style.transform = `translate3d(0, ${y}px, 0)`
            }
          }
        }

        if (timedOut.length > 0) {
          const remaining = list.filter(c => !timedOut.some(t => t.uid === c.uid))
          customersRef.current = remaining
          setCustomers(remaining)
          syncFrontAndCups(remaining)
          for (const lost of timedOut) {
            if (phaseRef.current === 'playing') applyMiss(lost.word, 'timeout')
          }
        } else if (urgencyChanged) {
          setCustomers([...list])
        }

        const activeCount = customersRef.current.filter(c => !c.leaving).length
        if (phaseRef.current === 'playing' && (activeCount === 0 || spawnTimerRef.current >= spawnEvery)) {
          spawnTimerRef.current = 0
          spawnCustomer()
        } else {
          syncFrontAndCups(customersRef.current)
        }
      }

      if (phaseRef.current === 'playing') {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [loading, enough, phase, applyMiss, spawnCustomer, syncFrontAndCups])

  const frontCustomer = useMemo(() => {
    const active = customers.filter(c => !c.leaving)
    if (!active.length) return null
    return active.reduce((best, cur) => (cur.progress > best.progress ? cur : best), active[0])
  }, [customers])

  const serveCustomers = useCallback(
    (targets: Customer[], voiceDouble: boolean) => {
      if (!targets.length) return
      const primary = targets[0]
      const targetIds = new Set(targets.map(t => t.uid))

      const speedBonus = Math.round(Math.max(0, 1 - primary.progress) * 80)
      const nextCombo = comboRef.current + 1
      const comboBonus = Math.min(nextCombo, 10) * 15
      const rawPts = (100 + speedBonus + comboBonus) * targets.length
      const gained = voiceDouble ? rawPts * 2 : rawPts

      const prevLv = 1 + Math.floor(correctRef.current / 10)
      correctRef.current += targets.length
      const nextLv = 1 + Math.floor(correctRef.current / 10)

      comboRef.current = nextCombo
      scoreRef.current += gained
      setScore(scoreRef.current)
      setCombo(nextCombo)
      setMaxCombo(m => Math.max(m, nextCombo))
      setCorrectCount(correctRef.current)
      setBaristaArt(nextCombo >= 5 ? 'cat-love' : 'cat-happy')
      setFlyingCup({ id: Date.now() + Math.random(), lane: primary.lane, golden: voiceDouble })

      if (voiceDouble) {
        spokenRef.current += 1
        sfx.levelUp()
        showPop(`Nói đúng! 2× +${gained}${targets.length > 1 ? ' Quét làn!' : ''}`, 'golden')
      } else if (nextLv > prevLv) {
        sfx.levelUp()
        showPop(`Đông khách hơn rồi! +${gained}`, 'golden')
      } else {
        sfx.correct()
        showPop(`+${gained}${nextCombo >= 3 ? `, liền ${nextCombo} ly` : ''}`, 'good')
      }

      // Mark happy & leaving so they fade out smoothly
      const updated = customersRef.current.map(c =>
        targetIds.has(c.uid) ? { ...c, mood: 'happy' as CustomerMood, leaving: true } : c,
      )
      customersRef.current = updated
      setCustomers(updated)
      syncFrontAndCups(updated)

      for (const t of targets) {
        void recordGameAnswer(t.word.id, true).then(res => {
          if (res.graded) reviewedRef.current += 1
        })
      }

      window.setTimeout(() => {
        const cleaned = customersRef.current.filter(c => !targetIds.has(c.uid))
        customersRef.current = cleaned
        setCustomers(cleaned)
        if (cleaned.filter(c => !c.leaving).length === 0 && phaseRef.current === 'playing') {
          spawnTimerRef.current = 0
          spawnCustomer()
        } else {
          syncFrontAndCups(cleaned)
        }
      }, 240)
    },
    [showPop, spawnCustomer, syncFrontAndCups],
  )

  const handleCupTap = (cup: GameWord) => {
    if (phaseRef.current !== 'playing' || checkingVoice || recording) return
    const active = customersRef.current.filter(c => !c.leaving)
    if (!active.length) return
    const front = active.reduce((best, cur) => (cur.progress > best.progress ? cur : best), active[0])

    if (cup.id === front.word.id) {
      setCupFlash({ id: cup.id, kind: 'ok' })
      window.setTimeout(() => setCupFlash(null), 220)
      serveCustomers([front], false)
    } else {
      setCupFlash({ id: cup.id, kind: 'bad' })
      window.setTimeout(() => setCupFlash(null), 320)
      const next = customersRef.current.map(c =>
        c.uid === front.uid ? { ...c, mood: 'frown' as CustomerMood } : c,
      )
      customersRef.current = next
      setCustomers(next)
      applyMiss(front.word, 'wrong')
      window.setTimeout(() => {
        customersRef.current = customersRef.current.map(c =>
          c.uid === front.uid && c.mood === 'frown'
            ? { ...c, mood: c.progress > 0.74 ? 'urgent' : 'normal' }
            : c,
        )
        setCustomers([...customersRef.current])
      }, 360)
    }
  }

  const startVoiceHold = async () => {
    if (phaseRef.current !== 'playing' || checkingVoice || recording || !frontCustomer) return
    setMicHint(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicHint('Trình duyệt không hỗ trợ mic, chạm cốc để chơi tiếp nhé.')
      return
    }
    holdActiveRef.current = true
    micPausedRef.current = true
    try {
      const rec = await startRecording()
      if (!holdActiveRef.current) {
        void rec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
        micPausedRef.current = false
        return
      }
      recorderRef.current = rec
      setRecording(true)
    } catch {
      holdActiveRef.current = false
      micPausedRef.current = false
      setMicHint('Không mở được micro, chạm cốc để phục vụ tiếp nhé.')
    }
  }

  const endVoiceHold = async () => {
    holdActiveRef.current = false
    const activeRec = recorderRef.current
    if (!activeRec) {
      micPausedRef.current = false
      setRecording(false)
      return
    }
    recorderRef.current = null
    setRecording(false)

    const active = customersRef.current.filter(c => !c.leaving)
    const front = active.length
      ? active.reduce((best, cur) => (cur.progress > best.progress ? cur : best), active[0])
      : null

    if (!front || phaseRef.current !== 'playing') {
      void activeRec.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
      micPausedRef.current = false
      return
    }

    setCheckingVoice(true)
    try {
      const rec = await activeRec.stop()
      URL.revokeObjectURL(rec.url)
      const res = await checkSpeech(front.word.word, { audio: rec.blob }, 'repeat')
      if (phaseRef.current !== 'playing') return

      if (res.understood) {
        const laneTargets = customersRef.current.filter(c => !c.leaving && c.lane === front.lane)
        serveCustomers(laneTargets.length ? laneTargets : [front], true)
        setMicHint(null)
      } else {
        sfx.wrong()
        setMicHint(`Chưa rõ "${res.heard || '...'}", chạm cốc hoặc giữ mic thử lại nhé.`)
      }
    } catch {
      setMicHint('Không chấm được giọng lúc này, chạm cốc để chơi tiếp nhé.')
    } finally {
      setCheckingVoice(false)
      micPausedRef.current = false
    }
  }

  const togglePause = () => {
    if (phase === 'over') return
    if (phase === 'playing') {
      phaseRef.current = 'paused'
      setPhase('paused')
    } else {
      phaseRef.current = 'playing'
      setPhase('playing')
    }
  }

  // Loading state
  if (loading) {
    return (
      <main className="gm-page">
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Quán cà phê giờ cao điểm</h1>
        </div>
        <div className="card gm-empty">
          <Mascot mood="thinking" size={64} line="Tiểu Vân đang pha cà phê, chờ xíu nha…" />
        </div>
      </main>
    )
  }

  // Fewer than 4 words
  if (!enough) {
    return (
      <main className="gm-page">
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Quán cà phê giờ cao điểm</h1>
        </div>
        <div className="card gm-empty">
          <Mascot mood="empty" size={76} line="Quán cần ít nhất 4 từ để mở ca!" />
          <h2>Học thêm vài từ trước nhé</h2>
          <p className="small">Bộ từ hiện tại mới có {pool.length} từ. Học thêm vài từ rồi quay lại phá đảo cùng Tiểu Vân nha.</p>
          <Link to="/vocab" className="btn primary">Đi học từ vựng</Link>
        </div>
      </main>
    )
  }

  // Game Over summary
  if (phase === 'over') {
    return (
      <main className="gm-page">
        {isNewBest && <Confetti pieces={48} />}
        <div className="gm-topbar">
          <Link to="/review/game" className="gm-back" aria-label="Quay lại chọn trò chơi"><Icon name="back" /></Link>
          <h1>Hết ca giờ cao điểm</h1>
        </div>

        <section className="gm-end-hero">
          <img
            className="sticker"
            src={mascotSrc(isNewBest ? 'party' : score >= 500 ? 'cat-happy' : 'cat')}
            width={88}
            height={88}
            alt=""
            draggable={false}
          />
          {isNewBest && <span className="tag" style={{ background: 'var(--t-gold)', color: 'var(--t-gold-ink)' }}>Kỷ lục mới!</span>}
          <div className="gm-end-score">{score.toLocaleString('vi-VN')}</div>
          <div className="gm-end-sub">
            Kỷ lục cao nhất: <strong>{bestScore.toLocaleString('vi-VN')}</strong>
          </div>
        </section>

        <div className="gm-stats-row">
          <div className="gm-stat-box">
            <div className="gm-stat-val">{correctCount}</div>
            <div className="gm-stat-lbl">Ly đã giao</div>
          </div>
          <div className="gm-stat-box">
            <div className="gm-stat-val">{maxCombo}</div>
            <div className="gm-stat-lbl">Liền tay nhất</div>
          </div>
          <div className="gm-stat-box">
            <div className="gm-stat-val">+{earnedXp} XP</div>
            <div className="gm-stat-lbl">{reviewedCount > 0 ? `${reviewedCount} từ ôn vàng` : 'Thưởng ca'}</div>
          </div>
        </div>

        {missedWords.length > 0 ? (
          <section className="tray stack">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>Từ vừa trượt ({missedWords.length})</h3>
              <span className="caption">Chạm loa để nghe lại</span>
            </div>
            <div className="gm-word-list">
              {missedWords.map(w => (
                <div key={w.id} className="gm-word-row">
                  <span className="gm-word-mark no" aria-hidden><Icon name="close" size={16} /></span>
                  <div className="gm-word-main">
                    <div className="gm-word-en">
                      {w.emoji} {w.word} {w.ipa && <span className="caption">{w.ipa}</span>}
                    </div>
                    <div className="gm-word-vi">{w.vi}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void speak(w.word)}
                    aria-label={`Nghe phát âm ${w.word}`}
                  >
                    <Icon name="speaker" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <div className="tile tile-mint small" style={{ textAlign: 'center', fontWeight: 700 }}>
            Không trượt từ nào!
          </div>
        )}

        <div className="gm-end-actions">
          <button type="button" className="btn sun" onClick={() => startFreshRun(pool)}>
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
      {/* Arcade Pill HUD */}
      <header className="gm-hud" aria-label="Thanh thông số">
        <button
          type="button"
          className="gm-hud-btn"
          onClick={togglePause}
          aria-label={phase === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
        >
          {phase === 'paused' ? <Icon name="play" /> : <svg className="ic" width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="2" /><rect x="14" y="4" width="5" height="16" rx="2" /></svg>}
        </button>

        <div className="gm-hud-pills">
          <span className="gm-hud-pill" aria-label={`Còn ${hearts} trên ${MAX_HEARTS} tim`}>
            <span className="gm-hearts" aria-hidden>
              {Array.from({ length: MAX_HEARTS }, (_, i) => (
                <span key={i} className={i < hearts ? '' : 'gm-heart-lost'}>❤️</span>
              ))}
            </span>
          </span>
          <span className="gm-hud-pill combo" aria-label={`Combo ${combo}`}>
            x{combo}
          </span>
          <span className="gm-hud-pill score" aria-label={`Điểm ${score}`}>
            {score}
          </span>
        </div>

        <Link to="/review/game" className="gm-hud-btn" aria-label="Thoát về chọn trò chơi"><Icon name="close" /></Link>
      </header>

      {/* Daytime Café 3-lane Playfield */}
      <section className="gm-cafe-stage" aria-label="Sân chơi quán cà phê">
        <CafeBackdrop />
        <span className="gm-speed-pill">Tốc độ {speedLevel}</span>

        <div className="gm-cafe-lanes" ref={lanesRef}>
          {customers.map(c => {
            const isFront = frontCustomer?.uid === c.uid
            const initialY = Math.round(c.progress * laneTravel * 10) / 10
            return (
              <div
                key={c.uid}
                ref={el => {
                  if (el) custNodesRef.current.set(c.uid, el)
                  else custNodesRef.current.delete(c.uid)
                }}
                className={`gm-customer lane-${c.lane} ${isFront ? 'front' : ''} ${c.mood === 'urgent' ? 'urgent' : ''} ${c.mood === 'frown' ? 'frown' : ''} ${c.leaving ? 'served' : ''}`}
                style={{ transform: `translate3d(0, ${initialY}px, 0)` }}
              >
                <div className="gm-cust-bubble">
                  <span className="gm-cust-emoji" aria-hidden>{c.word.emoji}</span>
                  <span>{c.word.vi}</span>
                </div>
                <CustomerSprite variant={c.variant} mood={c.mood} />
                {isFront && <span className="gm-front-tag">Phục vụ</span>}
              </div>
            )
          })}
        </div>

        {/* Flying cup sliding up the lane */}
        {flyingCup && (
          <div key={flyingCup.id} className={`gm-flying-cup lane-${flyingCup.lane}`}>
            <CupSprite size={38} golden={flyingCup.golden} />
          </div>
        )}

        {/* Score / Combo Pop */}
        {pop && (
          <div key={pop.id} className={`gm-pop ${pop.tone}`} role="status">
            {pop.text}
          </div>
        )}

        {/* Wooden Café Counter + Mướp Barista */}
        <div className="gm-counter">
          <div className="gm-barista-wrap">
            <img
              className="gm-barista-img"
              src={mascotSrc(baristaArt)}
              width={44}
              height={44}
              alt="Tiểu Vân pha chế"
              draggable={false}
            />
            <span className="gm-counter-hint">
              {frontCustomer
                ? `Khách đang gọi: ${frontCustomer.word.emoji} ${frontCustomer.word.vi}`
                : 'Chuẩn bị đón khách tiếp theo…'}
            </span>
          </div>
        </div>

        {/* Pause overlay */}
        {phase === 'paused' && (
          <div className="gm-overlay" role="dialog" aria-label="Tạm dừng trò chơi">
            <img src={mascotSrc('cat')} width={58} height={58} alt="" draggable={false} />
            <h2>Quán tạm nghỉ tay</h2>
            <div className="gm-overlay-actions">
              <button type="button" className="btn primary block" onClick={togglePause}>
                Tiếp tục phục vụ
              </button>
              <button type="button" className="btn sun block" onClick={() => startFreshRun(pool)}>
                Chơi lại từ đầu
              </button>
              <Link to="/review/game" className="btn block">
                Về chọn trò chơi
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Thumb Controls: 4 English Cups + Optional Hold-to-Speak */}
      <section className="gm-cafe-controls" aria-label="Chọn cốc phục vụ">
        <div className="gm-cups-grid">
          {cups.map(cup => {
            const flash = cupFlash?.id === cup.id ? (cupFlash.kind === 'ok' ? 'flash-ok' : 'flash-bad') : ''
            return (
              <button
                key={cup.id}
                type="button"
                className={`gm-cup-btn ${flash}`}
                onClick={() => handleCupTap(cup)}
                disabled={phase !== 'playing' || !frontCustomer || recording || checkingVoice}
              >
                <CupSprite size={28} />
                <span className="gm-cup-word">{cup.word}</span>
              </button>
            )
          })}
        </div>

        <div className="gm-mic-row">
          <button
            type="button"
            className={`gm-mic-hold ${recording ? 'recording' : ''}`}
            disabled={phase !== 'playing' || !frontCustomer || checkingVoice}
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
            <Icon name={recording ? 'stop' : 'mic'} />
            <span>
              {checkingVoice
                ? 'Đang nghe giọng bạn…'
                : recording
                  ? 'Đang nghe… thả tay để giao 2×'
                  : 'Giữ để nói, gấp đôi điểm'}
            </span>
          </button>
        </div>

        {micHint && (
          <div className="gm-toast" role="status">
            {micHint}
          </div>
        )}
      </section>
    </main>
  )
}
