import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { loadDeckIndex } from '../core/content'
import { db, getSettings, saveSettings } from '../core/db'
import { isDue, isSpeakable } from '../core/srs'
import { streak } from '../core/streak'
import { today } from '../core/text'
import type { Settings, SituationMeta } from '../core/types'
import './learn/learn.css'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel, greetingByHour } from './learn/categories'
import { pickNextSituation } from './learn/lessonHelpers'

const MINUTE_OPTIONS = [5, 10, 15, 20] as const
const NEW_PER_DAY_OPTIONS = [3, 5, 8] as const

function Onboarding({ initial }: { initial: Settings }) {
  const [categories, setCategories] = useState<string[]>(
    initial.categories.length ? initial.categories : ['food', 'daily'],
  )
  const [minutesPerDay, setMinutesPerDay] = useState<number>(initial.minutesPerDay || 15)
  const [newPerDay, setNewPerDay] = useState<number>(initial.newPerDay || 5)
  const [saving, setSaving] = useState(false)

  function toggleCategory(cat: string) {
    setCategories(cur => (cur.includes(cat) ? cur.filter(c => c !== cat) : [...cur, cat]))
  }

  async function submit() {
    setSaving(true)
    try {
      await saveSettings({
        onboarded: true,
        categories,
        minutesPerDay,
        newPerDay,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page stack" style={{ gap: 20 }}>
      <div>
        <h1>Chào mừng đến với Nói Đi 👋</h1>
        <p className="muted" style={{ margin: 0 }}>
          Mỗi ngày vài phút tập nghe và nói trọn câu tiếng Anh giao tiếp thực tế.
        </p>
      </div>

      <section className="card stack">
        <h3>1. Bạn hay gặp tình huống nào?</h3>
        <div className="nd-chip-wrap">
          {CATEGORY_ORDER.map(cat => {
            const on = categories.includes(cat)
            return (
              <button
                key={cat}
                type="button"
                className={`chip ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => toggleCategory(cat)}
              >
                {CATEGORY_EMOJI[cat]} {categoryLabel(cat)}
              </button>
            )
          })}
        </div>
      </section>

      <section className="card stack">
        <h3>2. Mỗi ngày bạn học được mấy phút?</h3>
        <div className="nd-chip-wrap">
          {MINUTE_OPTIONS.map(m => (
            <button
              key={m}
              type="button"
              className={`chip ${minutesPerDay === m ? 'on' : ''}`}
              aria-pressed={minutesPerDay === m}
              onClick={() => setMinutesPerDay(m)}
            >
              {m} phút
            </button>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h3>3. Số câu mới mỗi ngày</h3>
        <div className="nd-chip-wrap">
          {NEW_PER_DAY_OPTIONS.map(n => (
            <button
              key={n}
              type="button"
              className={`chip ${newPerDay === n ? 'on' : ''}`}
              aria-pressed={newPerDay === n}
              onClick={() => setNewPerDay(n)}
            >
              {n} câu
            </button>
          ))}
        </div>
      </section>

      <div
        className="sticky-bottom"
        style={{ bottom: 'calc(var(--nav-h) + var(--safe-b) + 12px)' }}
      >
        <button
          type="button"
          className="btn primary block"
          disabled={saving}
          onClick={() => void submit()}
        >
          {saving ? 'Đang lưu…' : 'Bắt đầu học ngay →'}
        </button>
      </div>
    </main>
  )
}

export default function Today() {
  const navigate = useNavigate()
  const settings = useLiveQuery(() => getSettings(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useLiveQuery(() => db.stats.toArray(), [])
  const [situations, setSituations] = useState<SituationMeta[]>([])

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(idx => {
        if (active) setSituations(idx.situations)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const todayStr = today()
  const [greeting] = useState(() => greetingByHour(new Date().getHours()))

  const dueCount = useMemo(() => (cards ?? []).filter(c => isDue(c)).length, [cards])
  const speakableCount = useMemo(() => (cards ?? []).filter(isSpeakable).length, [cards])
  const learnedTotal = useMemo(() => (cards ?? []).filter(c => c.level > 0).length, [cards])

  const todayStat = useMemo(() => (stats ?? []).find(s => s.day === todayStr), [stats, todayStr])
  const todayXp = todayStat?.xp ?? 0
  const currentStreak = useMemo(() => {
    const activeDays = (stats ?? []).filter(s => s.xp > 0).map(s => s.day)
    return streak(activeDays, todayStr)
  }, [stats, todayStr])

  const nextSituation = useMemo(
    () => pickNextSituation(situations, cards ?? [], settings?.categories ?? []),
    [situations, cards, settings?.categories],
  )

  const nextSitLearned = useMemo(() => {
    if (!nextSituation) return 0
    return (cards ?? []).filter(c => c.situationId === nextSituation.id && c.level > 0).length
  }, [cards, nextSituation])

  if (!settings) {
    return (
      <main className="page">
        <p className="muted">Đang tải…</p>
      </main>
    )
  }

  if (!settings.onboarded) {
    return <Onboarding initial={settings} />
  }

  const newPhrasesToday = Math.max(0, (settings.newPerDay || 5) - (todayStat?.learned ?? 0))

  function startPrimarySession() {
    if (dueCount > 0) {
      navigate('/learn/review')
    } else if (nextSituation) {
      navigate(`/learn/${nextSituation.id}`)
    } else {
      navigate('/learn')
    }
  }

  return (
    <main className="page stack" style={{ gap: 14 }}>
      <header className="nd-header">
        <div>
          <h1 style={{ margin: 0 }}>{greeting}</h1>
        </div>
        <div className="nd-badges">
          <span className="nd-pill" aria-label={`Chuỗi ${currentStreak} ngày`}>
            🔥 {currentStreak}
          </span>
          <span className="nd-pill" aria-label={`${todayXp} điểm XP hôm nay`}>
            ⚡ {todayXp} XP
          </span>
        </div>
      </header>

      <section className="nd-hero-card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Học hôm nay</h2>
          <span className="tag">~{settings.minutesPerDay || 15} phút</span>
        </div>

        <div className="row muted small" style={{ gap: 16 }}>
          <span>🔁 {dueCount} câu cần ôn</span>
          <span>✨ {newPhrasesToday} câu mới</span>
        </div>

        <button type="button" className="btn primary block" onClick={startPrimarySession}>
          {dueCount > 0
            ? `Ôn tập ngay (${dueCount} câu)`
            : nextSituation
              ? `Học ngay: ${nextSituation.titleVi}`
              : 'Khám phá tình huống'}
        </button>
      </section>

      <section className="nd-stat-hero" aria-label="Tiến độ câu nói được">
        <div className="stack" style={{ gap: 4 }}>
          <strong style={{ fontSize: '1.05rem' }}>Câu nói được</strong>
          <span className="small muted">
            Nói đúng ở 3 ngày khác nhau · {learnedTotal} câu đã học
          </span>
        </div>
        <div className="nd-stat-num">{speakableCount}</div>
      </section>

      <div className="nd-grid-2">
        <button
          type="button"
          className="nd-mini-card"
          onClick={() => navigate('/learn/review')}
        >
          <span className="small muted">Ôn thời điểm vàng</span>
          <div className="big">{dueCount} câu</div>
          <span className="small" style={{ color: 'var(--accent)', fontWeight: 700 }}>
            {dueCount > 0 ? 'Ôn ngay →' : 'Đã ôn hết ✓'}
          </span>
        </button>

        <button
          type="button"
          className="nd-mini-card"
          onClick={() => navigate(nextSituation ? `/learn/${nextSituation.id}` : '/learn')}
        >
          <span className="small muted">Tiếp tục</span>
          {nextSituation ? (
            <>
              <div style={{ fontWeight: 700, lineHeight: 1.25 }}>
                {nextSituation.emoji} {nextSituation.titleVi}
              </div>
              <span className="small muted">
                {nextSitLearned}/{nextSituation.count} câu
              </span>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 700 }}>Hoàn thành hết! 🎉</div>
              <span className="small muted">Xem danh sách</span>
            </>
          )}
        </button>
      </div>
    </main>
  )
}
