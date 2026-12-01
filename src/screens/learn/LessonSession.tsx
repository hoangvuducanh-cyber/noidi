import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadSituation } from '../../core/content'
import { bump, db, getSettings, saveCard } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { Mascot } from '../../core/Mascot'
import { speak } from '../../core/speech'
import { grade, markKnown, markSpoken, newCard } from '../../core/srs'
import { today } from '../../core/text'
import type { Phrase, Situation } from '../../core/types'
import { segmentChunks } from './lessonHelpers'
import {
  StepBuild,
  StepFill,
  StepListen,
  StepShadow,
  StepSubstitute,
  StepTranslate,
} from './LessonSteps'

type StepKey = 'listen' | 'shadow' | 'build' | 'fill' | 'translate' | 'substitute'

const BASE_STEPS: StepKey[] = ['listen', 'shadow', 'build', 'fill', 'translate']

function useCountUp(target: number, active: boolean) {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!active || target <= 0 || reduced) return
    let raf = 0
    const start = performance.now()
    const dur = 380
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur)
      setVal(Math.round(target * t))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, active, reduced])
  return !active ? 0 : reduced || target <= 0 ? target : val
}

export default function LessonSession() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [situation, setSituation] = useState<Situation | null>(null)
  const [phrases, setPhrases] = useState<Phrase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [allLearned, setAllLearned] = useState(false)

  const [phraseIdx, setPhraseIdx] = useState(0)
  const [stepIdx, setStepIdx] = useState(0)
  const [pendingOkE, setPendingOkE] = useState(false)
  const [done, setDone] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)

  const [earnedXp, setEarnedXp] = useState(0)
  const [learnedCount, setLearnedCount] = useState(0)
  const [spokenCount, setSpokenCount] = useState(0)
  const [combo, setCombo] = useState(0)
  const [comboPop, setComboPop] = useState(0)

  const displayXp = useCountUp(earnedXp, done)

  useEffect(() => {
    if (done) sfx.done()
  }, [done])

  useEffect(() => {
    let active = true
    async function init() {
      if (!id) return
      setLoading(true)
      setError(null)
      try {
        const [sit, settings, existing] = await Promise.all([
          loadSituation(id),
          getSettings(),
          db.cards.where('situationId').equals(id).toArray(),
        ])
        if (!active) return
        setSituation(sit)
        const learnedIds = new Set(existing.filter(c => c.level > 0).map(c => c.id))
        const unlearned = sit.phrases.filter(p => !learnedIds.has(p.id))
        const limit = Math.max(1, settings.newPerDay || 5)
        if (unlearned.length === 0) {
          setAllLearned(true)
          setPhrases([])
        } else {
          setAllLearned(false)
          setPhrases(unlearned.slice(0, limit))
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Không tải được bài học.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void init()
    return () => {
      active = false
    }
  }, [id])

  function handleStepResult(ok: boolean) {
    if (ok) {
      setCombo(c => {
        const next = c + 1
        if (next >= 3 && next % 3 === 0) sfx.levelUp()
        return next
      })
      setComboPop(k => k + 1)
    } else {
      setCombo(0)
    }
  }

  if (loading) {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <p className="muted" style={{ textAlign: 'center' }}>Đang tải bài học…</p>
        </div>
      </main>
    )
  }

  if (error || !situation) {
    return (
      <main className="nd-session">
        <div className="nd-session-body">
          <div className="card stack">
            <h2>Không mở được bài học</h2>
            <p className="muted">{error ?? 'Tình huống này không tồn tại.'}</p>
            <button type="button" className="btn primary block" onClick={() => navigate('/learn')}>
              Quay lại danh sách
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (allLearned && phrases.length === 0) {
    return (
      <main className="nd-session">
        <div className="nd-session-top">
          <button
            type="button"
            className="icon-btn"
            aria-label="Đóng"
            onClick={() => navigate('/learn')}
          >
            ✕
          </button>
          <strong className="grow display">{situation.emoji} {situation.titleVi}</strong>
        </div>

        <div className="nd-session-body">
          <div className="nd-finish-hero">
            <Mascot
              mood="perfect"
              size={88}
              line="Bạn đã học hết tình huống này rồi! Đội vương miện luôn 👑"
            />
            <h2 style={{ margin: '6px 0 0' }}>Hoàn thành tình huống!</h2>
            <p className="muted small" style={{ margin: 0 }}>
              Thử nhập vai với AI để dùng ngay các câu vừa học, hoặc luyện lại một lượt.
            </p>
          </div>
        </div>

        <div className="nd-session-foot">
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate(`/talk/${situation.id}`)}
          >
            🎙️ Nhập vai với AI
          </button>
          <button
            type="button"
            className="btn sun block"
            onClick={() => {
              setAllLearned(false)
              setPhrases(situation.phrases.slice(0, 5))
              setPhraseIdx(0)
              setStepIdx(0)
              setCombo(0)
            }}
          >
            Luyện lại các câu trong bài
          </button>
          <button type="button" className="btn ghost block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
        </div>
      </main>
    )
  }

  if (done) {
    const perfect = learnedCount > 0 && spokenCount === learnedCount
    return (
      <main className="nd-session">
        <Confetti />
        <div className="nd-session-body">
          <div className="nd-finish-hero">
            <Mascot mood={perfect ? 'perfect' : 'done'} size={90} />
            <h1 style={{ margin: '4px 0 0' }}>Xong bài rồi! 🎉</h1>
            <p className="muted small" style={{ margin: 0 }}>
              Bạn vừa chinh phục bài <strong>{situation.emoji} {situation.titleVi}</strong>
            </p>
          </div>

          <div className="nd-summary-grid">
            <div className="nd-summary-box tint-accent">
              <div className="nd-summary-val">{learnedCount}</div>
              <div className="small muted">Câu mới</div>
            </div>
            <div className="nd-summary-box tint-sun">
              <div className="nd-summary-val">+{displayXp}</div>
              <div className="small muted">XP</div>
            </div>
            <div className="nd-summary-box tint-good">
              <div className="nd-summary-val">{spokenCount}</div>
              <div className="small muted">Nói tốt</div>
            </div>
          </div>

          <div className="card stack">
            <span className="small muted" style={{ fontWeight: 700 }}>
              ✨ Các câu vừa học
            </span>
            {phrases.map(p => (
              <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>
                    {segmentChunks(p.en, p.chunks).map((seg, i) =>
                      seg.chunk ? (
                        <span key={i} className="hl">{seg.text}</span>
                      ) : (
                        <span key={i}>{seg.text}</span>
                      ),
                    )}
                  </div>
                  <div className="small muted">{p.vi}</div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Nghe câu ${p.en}`}
                  onClick={() => void speak(p.en, 1)}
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
            onClick={() => navigate(`/talk/${situation.id}`)}
          >
            🎙️ Nhập vai với AI
          </button>
          <button type="button" className="btn sun block" onClick={() => navigate('/')}>
            Về trang chủ
          </button>
        </div>
      </main>
    )
  }

  const currentPhrase = phrases[phraseIdx]
  const steps: StepKey[] = currentPhrase.slots?.length
    ? [...BASE_STEPS, 'substitute']
    : BASE_STEPS
  const currentStep = steps[stepIdx] ?? 'listen'

  const progressPct = Math.round(
    ((phraseIdx + stepIdx / steps.length) / Math.max(1, phrases.length)) * 100,
  )

  async function finishPhrase(okOfStepE: boolean) {
    const base = newCard({
      id: currentPhrase.id,
      en: currentPhrase.en,
      vi: currentPhrase.vi,
      source: 'lesson',
      situationId: situation!.id,
    })
    await saveCard(base)
    const saved = (await db.cards.get(currentPhrase.id)) ?? base
    let updated = grade(saved, okOfStepE)
    if (okOfStepE) {
      updated = markSpoken(updated, today())
    }
    await db.cards.put(updated)
    await bump({ learned: 1, xp: 10, ...(okOfStepE ? { spoken: 1 } : {}) })

    setLearnedCount(n => n + 1)
    setEarnedXp(n => n + 10)
    if (okOfStepE) setSpokenCount(n => n + 1)

    if (phraseIdx + 1 < phrases.length) {
      const nextPhrase = phrases[phraseIdx + 1]
      setPhraseIdx(i => i + 1)
      setStepIdx(0)
      setPendingOkE(false)
      void speak(nextPhrase.en, 1)
    } else {
      setDone(true)
    }
  }

  /** "Đã thuộc, bỏ qua" (MochiVocab): mark it known without the drills. */
  async function skipKnownPhrase() {
    const base = newCard({ id: currentPhrase.id, en: currentPhrase.en, vi: currentPhrase.vi, source: 'lesson', situationId: situation!.id })
    await saveCard(base)
    await db.cards.put(markKnown((await db.cards.get(currentPhrase.id)) ?? base))
    await bump({ xp: 1 })
    if (phraseIdx + 1 < phrases.length) {
      setPhraseIdx(i => i + 1)
      setStepIdx(0)
      setPendingOkE(false)
      void speak(phrases[phraseIdx + 1].en, 1)
    } else {
      setDone(true)
    }
  }

  function advanceFromStep(nextStepIndex: number) {
    const nextStep = steps[nextStepIndex]
    setStepIdx(nextStepIndex)
    if (nextStep === 'fill') {
      void speak(currentPhrase.en, 1)
    }
  }

  function handleTranslateDone(understood: boolean) {
    if (currentPhrase.slots?.length) {
      setPendingOkE(understood)
      setStepIdx(steps.indexOf('substitute'))
    } else {
      void finishPhrase(understood)
    }
  }

  const midLesson = phraseIdx > 0 || stepIdx > 0

  return (
    <main className="nd-session">
      <div className="nd-session-top">
        <button
          type="button"
          className="icon-btn"
          aria-label="Đóng bài học"
          onClick={() => {
            if (midLesson) setConfirmClose(true)
            else navigate('/learn')
          }}
        >
          ✕
        </button>
        <div className="nd-session-progress grow" aria-label={`Tiến độ ${progressPct}%`}>
          <i style={{ width: `${Math.max(6, progressPct)}%` }} />
        </div>
        {combo >= 2 && (
          <span
            key={comboPop}
            className={`nd-combo-pill${combo >= 4 ? ' hot' : ''}`}
            aria-label={`Chuỗi đúng ${combo}`}
          >
            🔥 {combo}
          </span>
        )}
        <span className="small muted" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
          Câu {phraseIdx + 1}/{phrases.length}
        </span>
      </div>

      {currentStep === 'listen' && (
        <StepListen
          key={`${currentPhrase.id}-listen`}
          phrase={currentPhrase}
          onNext={() => advanceFromStep(1)}
          onSkip={() => void skipKnownPhrase()}
        />
      )}
      {currentStep === 'shadow' && (
        <StepShadow
          key={`${currentPhrase.id}-shadow`}
          phrase={currentPhrase}
          onNext={() => advanceFromStep(2)}
          onResult={handleStepResult}
        />
      )}
      {currentStep === 'build' && (
        <StepBuild
          key={`${currentPhrase.id}-build`}
          phrase={currentPhrase}
          onNext={() => advanceFromStep(3)}
          onResult={handleStepResult}
        />
      )}
      {currentStep === 'fill' && (
        <StepFill
          key={`${currentPhrase.id}-fill`}
          phrase={currentPhrase}
          onNext={() => advanceFromStep(4)}
          onResult={handleStepResult}
        />
      )}
      {currentStep === 'translate' && (
        <StepTranslate
          key={`${currentPhrase.id}-translate`}
          phrase={currentPhrase}
          onDone={handleTranslateDone}
          onResult={handleStepResult}
        />
      )}
      {currentStep === 'substitute' && (
        <StepSubstitute
          key={`${currentPhrase.id}-sub`}
          phrase={currentPhrase}
          onDone={() => void finishPhrase(pendingOkE)}
          onResult={handleStepResult}
        />
      )}

      {confirmClose && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Xác nhận thoát bài học">
          <div className="nd-dialog">
            <h3>Dừng bài học?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Các câu đã học xong vẫn được lưu, còn câu hiện tại sẽ chưa tính.
            </p>
            <div className="row">
              <button
                type="button"
                className="btn grow"
                onClick={() => setConfirmClose(false)}
              >
                Học tiếp
              </button>
              <button
                type="button"
                className="btn primary grow"
                onClick={() => navigate('/learn')}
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
