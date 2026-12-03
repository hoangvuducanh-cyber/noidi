import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadSituation } from '../../core/content'
import { bump, db, getSettings, saveCard } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { mascotLine, mascotSrc } from '../../core/Mascot'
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

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

type StepKey = 'listen' | 'shadow' | 'build' | 'fill' | 'translate' | 'substitute'

const BASE_STEPS: StepKey[] = ['listen', 'shadow', 'build', 'fill', 'translate']

const STEP_CHIP: Record<StepKey, { label: string; cls: string }> = {
  listen: { label: 'Nghe & hiểu', cls: 'step-listen' },
  shadow: { label: 'Nói theo', cls: 'step-shadow' },
  build: { label: 'Ráp câu', cls: 'step-build' },
  fill: { label: 'Điền từ', cls: 'step-fill' },
  translate: { label: 'Việt → Anh', cls: 'step-translate' },
  substitute: { label: 'Thay từ', cls: 'step-substitute' },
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
  const [doneLine] = useState(() => mascotLine('done'))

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
              <span className="label">HOÀN THÀNH TÌNH HUỐNG</span>
              <h2 className="mc-finish-title">Học trọn bộ rồi!</h2>
              <div className="mascot-bubble">
                Bạn đã học hết tình huống này rồi! Thử nhập vai AI để chốt phản xạ nha!
              </div>
              <p className="mc-finish-sub">
                Thử nhập vai với AI để dùng ngay các câu vừa học, hoặc luyện lại một lượt.
              </p>
            </div>
          </div>
        </div>

        <div className="nd-session-foot">
          <button
            type="button"
            className="btn primary block"
            onClick={() => navigate(`/talk/${situation.id}`)}
          >
            <img src={iconSrc('mic')} width={20} height={20} alt="" draggable={false} />
            <span>Nhập vai với AI</span>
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
        <div className="nd-session-body" style={{ justifyContent: 'flex-start' }}>
          <div className="mc-finish">
            <div className="mc-finish-inner">
              <img
                className="sticker mc-finish-sticker"
                src={mascotSrc(perfect ? 'party' : 'cat-love')}
                width={112}
                height={112}
                alt=""
                draggable={false}
              />
              <span className="label">XUẤT QUAN THÀNH CÔNG</span>
              <h1 className="mc-finish-title">Xong bài rồi!</h1>
              <p className="mc-finish-sub">
                Bạn vừa chinh phục bài <strong>{situation.emoji} {situation.titleVi}</strong>
              </p>
              <div className="mascot-bubble">{doneLine}</div>
            </div>
          </div>

          <div className="mc-finish-stats">
            <div className="tile tile-sky mc-stat-chip">
              <div className="mc-stat-val">{learnedCount}</div>
              <div className="mc-stat-lbl">Câu mới</div>
            </div>
            <div className="tile tile-gold mc-stat-chip">
              <div className="mc-stat-val">+{displayXp}</div>
              <div className="mc-stat-lbl">XP</div>
            </div>
            <div className="tile tile-mint mc-stat-chip">
              <div className="mc-stat-val">{spokenCount}</div>
              <div className="mc-stat-lbl">Nói tốt</div>
            </div>
          </div>

          <div className="card stack">
            <span className="caption">Các câu vừa học</span>
            {phrases.map(p => (
              <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                <div className="grow">
                  <div style={{ fontWeight: 800 }}>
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
            <img src={iconSrc('mic')} width={20} height={20} alt="" draggable={false} />
            <span>Nhập vai với AI</span>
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
  const chip = STEP_CHIP[currentStep]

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
        <span className={`nd-step-label ${chip.cls}`}>{chip.label}</span>
        {combo >= 2 && (
          <span
            key={comboPop}
            className={`nd-combo-pill${combo >= 4 ? ' hot' : ''}`}
            aria-label={`Chuỗi đúng ${combo}`}
          >
            <img src={iconSrc('flame')} width={14} height={14} alt="" draggable={false} />
            <span>{combo}</span>
          </span>
        )}
      </div>

      <div className="nd-session-meta">
        <span className="caption">
          {situation.emoji} {situation.titleVi}
        </span>
        <span className="caption" style={{ fontVariantNumeric: 'tabular-nums' }}>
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
