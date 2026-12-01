import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { Mascot, mascotLine, mascotSrc } from '../core/Mascot'
import { loadDeckIndex, loadVocab } from '../core/content'
import { db, getSettings, saveSettings } from '../core/db'
import { isDue, isSpeakable } from '../core/srs'
import { streak } from '../core/streak'
import { today } from '../core/text'
import type { Settings, SituationMeta, VocabSet } from '../core/types'
import './learn/learn.css'
import './vocab/vocab.css'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel, greetingByHour } from './learn/categories'
import { pickNextSituation } from './learn/lessonHelpers'
import GoldenCard from './golden/GoldenCard'
import LevelChart from './golden/LevelChart'
import { ProgressRing } from './vocab/VocabWidgets'
import {
  getLast7Days,
  getLevelInfo,
  isWordCard,
  pickTodayHeroMood,
} from './vocab/vocabHelpers'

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
    <main className="page stack" style={{ gap: 18 }}>
      <section className="mv-today-hero">
        <Mascot
          mood="hello"
          size={78}
          line="Chào bạn mới! Chọn vài chủ đề rồi tụi mình bắt đầu nói tiếng Anh nha 😼"
        />
        <div>
          <h1 style={{ margin: 0, color: '#fff' }}>Chào mừng đến với Nói Đi 👋</h1>
          <p className="small" style={{ margin: '4px 0 0', opacity: 0.92 }}>
            Mỗi ngày vài phút học từ vựng và nói trọn câu tiếng Anh giao tiếp thực tế.
          </p>
        </div>
      </section>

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
          className="btn sun block mv-today-cta"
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
  const [topicVocab, setTopicVocab] = useState<VocabSet | null>(null)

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
  const [hour] = useState(() => new Date().getHours())
  const greeting = useMemo(() => greetingByHour(hour), [hour])

  const allCards = useMemo(() => cards ?? [], [cards])
  const allStats = useMemo(() => stats ?? [], [stats])

  const dueCount = useMemo(() => allCards.filter(c => isDue(c)).length, [allCards])
  const learnedWordsCount = useMemo(
    () => allCards.filter(c => isWordCard(c) && c.level > 0).length,
    [allCards],
  )
  const sentenceCards = useMemo(() => allCards.filter(c => !isWordCard(c)), [allCards])
  const speakableCount = useMemo(
    () => sentenceCards.filter(isSpeakable).length,
    [sentenceCards],
  )

  const todayStat = useMemo(
    () => allStats.find(s => s.day === todayStr),
    [allStats, todayStr],
  )
  const todayXp = todayStat?.xp ?? 0
  const totalXp = useMemo(
    () => allStats.reduce((sum, s) => sum + (s.xp || 0), 0),
    [allStats],
  )

  const currentStreak = useMemo(() => {
    const activeDays = allStats.filter(s => (s.xp || 0) > 0).map(s => s.day)
    return streak(activeDays, todayStr)
  }, [allStats, todayStr])

  const last7Days = useMemo(() => getLast7Days(todayStr, allStats), [todayStr, allStats])
  const levelInfo = useMemo(() => getLevelInfo(totalXp), [totalXp])

  const heroMood = useMemo(
    () => pickTodayHeroMood(currentStreak, todayXp, hour),
    [currentStreak, todayXp, hour],
  )
  const heroLine = useMemo(() => mascotLine(heroMood), [heroMood])

  const nextSituation = useMemo(
    () => pickNextSituation(situations, sentenceCards, settings?.categories ?? []),
    [situations, sentenceCards, settings?.categories],
  )

  useEffect(() => {
    let active = true
    if (!nextSituation) return
    loadVocab(nextSituation.id)
      .then(set => {
        if (!active) return
        setTopicVocab(set && Array.isArray(set.words) ? set : null)
      })
      .catch(() => {
        if (active) setTopicVocab(null)
      })
    return () => {
      active = false
    }
  }, [nextSituation])

  const learnedWordIds = useMemo(() => {
    const set = new Set<string>()
    for (const c of allCards) {
      if (isWordCard(c) && c.level > 0) set.add(c.id)
    }
    return set
  }, [allCards])

  const unlearnedTopicWords = useMemo(() => {
    if (!topicVocab || !nextSituation || topicVocab.situationId !== nextSituation.id) return 0
    return topicVocab.words.filter(w => !learnedWordIds.has(w.id)).length
  }, [topicVocab, nextSituation, learnedWordIds])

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

  const goalXp = Math.max(10, (settings.minutesPerDay || 15) * 2)
  const goalReached = todayXp >= goalXp

  // Main CTA target: due reviews -> new words of current topic -> new sentences
  let ctaPath = '/learn'
  let ctaSubtitle = 'Khám phá tình huống giao tiếp mới'
  if (dueCount > 0) {
    ctaPath = '/learn/review'
    ctaSubtitle = `⏰ ${dueCount} thẻ đến giờ ôn tập thời điểm vàng`
  } else if (nextSituation && unlearnedTopicWords > 0) {
    ctaPath = `/vocab/${nextSituation.id}/learn`
    ctaSubtitle = `🧠 ${unlearnedTopicWords} từ mới · ${nextSituation.emoji} ${nextSituation.titleVi}`
  } else if (nextSituation) {
    ctaPath = `/learn/${nextSituation.id}`
    ctaSubtitle = `💬 Học câu mới · ${nextSituation.emoji} ${nextSituation.titleVi}`
  }

  return (
    <main className="page stack" style={{ gap: 14 }}>
      {/* Hero with greeting, Mascot, and primary CTA */}
      <section className="mv-today-hero">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1 style={{ margin: 0, fontSize: '1.35rem', color: '#fff', minWidth: 0 }}>{greeting}</h1>
          <div className="row" style={{ gap: 8, flexShrink: 0 }}>
            <span
              className="mv-level-pill"
              style={{
                background: 'rgb(255 255 255 / 0.2)',
                borderColor: 'transparent',
                color: '#fff',
                whiteSpace: 'nowrap',
              }}
            >
              ⚡ {todayXp} XP
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Cài đặt"
              onClick={() => navigate('/settings')}
              style={{
                flexShrink: 0,
                background: 'rgb(255 255 255 / 0.2)',
                borderColor: 'rgb(255 255 255 / 0.38)',
                color: '#fff',
              }}
            >
              ⚙️
            </button>
          </div>
        </div>

        <Mascot mood={heroMood} size={78} line={heroLine} />

        <div className="stack" style={{ gap: 8 }}>
          <span className="small" style={{ fontWeight: 700, opacity: 0.95 }}>
            {ctaSubtitle}
          </span>
          <button
            type="button"
            className="btn sun block mv-today-cta"
            onClick={() => navigate(ctaPath)}
          >
            🚀 Học hôm nay
          </button>
        </div>
      </section>

      {/* Golden time review card */}
      <GoldenCard cards={allCards} />

      {/* Streak card with fire mascot & 7 day dots */}
      <section className="mv-streak-card" aria-label="Chuỗi ngày học liên tiếp">
        <div className="row" style={{ gap: 12 }}>
          <img src={mascotSrc('fire')} width={44} height={44} alt="" draggable={false} />
          <div className="grow">
            <div className="big" style={{ lineHeight: 1.15 }}>
              {currentStreak} ngày liên tiếp
            </div>
            <span className="small muted">
              {currentStreak > 0
                ? 'Giữ lửa mỗi ngày để não không quên!'
                : 'Học 1 bài hôm nay để bật chuỗi lửa nha 🔥'}
            </span>
          </div>
        </div>

        <div className="mv-week-dots">
          {last7Days.map(d => (
            <div
              key={d.day}
              className={`mv-day-dot ${d.studied ? 'on' : ''} ${d.isToday ? 'today' : ''}`}
              aria-label={`${d.label}: ${d.studied ? 'đã học' : 'chưa học'}`}
            >
              <span className="dot">{d.studied ? '✓' : ''}</span>
              <span>{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Daily goal ring */}
      <section className="mv-goal-card" aria-label="Mục tiêu XP hôm nay">
        <ProgressRing
          value={todayXp}
          max={goalXp}
          size={82}
          stroke={9}
          color="var(--sun)"
          trackColor="var(--surface)"
        >
          <strong className="display" style={{ fontSize: '0.95rem' }}>
            {todayXp}/{goalXp}
          </strong>
          <span style={{ fontSize: '0.7rem', fontWeight: 700 }} className="muted">
            XP
          </span>
        </ProgressRing>

        <div className="grow stack" style={{ gap: 4 }}>
          <h3 style={{ margin: 0 }}>
            {goalReached ? 'Xong mục tiêu hôm nay! 🎉' : 'Mục tiêu hôm nay'}
          </h3>
          <p className="small muted" style={{ margin: 0 }}>
            {goalReached
              ? `Đỉnh quá! Bạn đã đạt ${todayXp}/${goalXp} XP (~${settings.minutesPerDay || 15} phút).`
              : `Còn ${goalXp - todayXp} XP nữa là chạm mốc ${settings.minutesPerDay || 15} phút mỗi ngày.`}
          </p>
        </div>
      </section>

      {/* Level badge from total XP */}
      <section className="mv-level-card" aria-label="Cấp độ của bạn">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className="mv-level-pill">
            🏅 Cấp {levelInfo.level} · {levelInfo.title}
          </span>
          <span className="small muted" style={{ fontWeight: 700 }}>
            Tổng {totalXp} XP
          </span>
        </div>

        <div className="progress" style={{ height: 10 }}>
          <i style={{ width: `${Math.max(4, levelInfo.progressPct)}%`, background: 'var(--purple)' }} />
        </div>

        <span className="small muted">
          {levelInfo.isMax
            ? 'Bạn đã chạm mốc cao nhất! Quá dữ 🏆'
            : `Còn ${levelInfo.xpToNext} XP để lên cấp "${levelInfo.nextTitle}"`}
        </span>
      </section>

      {/* 3 colorful mini stat cards */}
      <section className="mv-stats-3" aria-label="Thống kê học tập">
        <button type="button" className="mv-stat-mini sky" onClick={() => navigate('/vocab')}>
          <span className="mv-stat-mini-val" style={{ color: 'var(--accent)' }}>
            {learnedWordsCount}
          </span>
          <span className="small" style={{ fontWeight: 700 }}>
            Từ đã thuộc
          </span>
        </button>

        <button type="button" className="mv-stat-mini good" onClick={() => navigate('/learn')}>
          <span className="mv-stat-mini-val" style={{ color: 'var(--good)' }}>
            {speakableCount}
          </span>
          <span className="small" style={{ fontWeight: 700 }}>
            Câu nói được
          </span>
        </button>

        <button
          type="button"
          className="mv-stat-mini purple"
          onClick={() => navigate('/learn/review')}
        >
          <span className="mv-stat-mini-val" style={{ color: 'var(--purple)' }}>
            {dueCount}
          </span>
          <span className="small" style={{ fontWeight: 700 }}>
            Cần ôn
          </span>
        </button>
      </section>

      {/* 5-level memory chart with All / Words / Sentences filter */}
      <LevelChart cards={allCards} showFilter title="Cấp độ ghi nhớ" />

      {/* Link card to Sổ tay (/notebook) */}
      <button
        type="button"
        className="mv-notebook-link"
        onClick={() => navigate('/notebook')}
      >
        <img src={mascotSrc('book')} width={38} height={38} alt="" draggable={false} />
        <div className="grow">
          <strong className="display" style={{ fontSize: '1.05rem', display: 'block' }}>
            Sổ tay cá nhân
          </strong>
          <span className="small muted">
            {allCards.length > 0
              ? `${allCards.length} thẻ đã lưu · xem lại, thêm câu & sao lưu`
              : 'Lưu từ và câu hay dùng, sao lưu dữ liệu'}
          </span>
        </div>
        <span className="muted" aria-hidden style={{ fontWeight: 800, fontSize: '1.2rem' }}>
          →
        </span>
      </button>
    </main>
  )
}
