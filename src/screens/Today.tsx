import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { mascotLine, mascotSrc } from '../core/Mascot'
import { loadDeckIndex, loadVocab } from '../core/content'
import { db, getSettings, saveSettings } from '../core/db'
import { Confetti, sfx } from '../core/fx'
import { isDue, levelCounts, nextGolden, untilText } from '../core/srs'
import { streak } from '../core/streak'
import { today } from '../core/text'
import type { Settings, SituationMeta, VocabSet } from '../core/types'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel } from './learn/categories'
import { pickNextSituation } from './learn/lessonHelpers'
import { getLevelInfo, isWordCard, pickTodayHeroMood } from './vocab/vocabHelpers'
import HeroScene from './home/HeroScene'
import {
  buildLearningPath,
  claimDailySealConfetti,
  countLearnedSentencesBySituation,
  formatSealDate,
  getDailyChecklist,
  pickContinueAction,
  pickHeroVariant,
} from './home/homeHelpers'
import './home/home.css'

const MINUTE_OPTIONS = [5, 10, 15, 20] as const
const NEW_PER_DAY_OPTIONS = [3, 5, 8] as const
const MINI_STAIR_FLOOR = [22, 34, 46, 58, 70] as const
const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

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
    <main className="page home-page stack" style={{ gap: 16 }}>
      <section className="home-ob-hero">
        <HeroScene variant="cafe" />
        <div className="home-tip-row">
          <span className="home-buddy-avatar">
            <img src={mascotSrc('cat')} alt="" draggable={false} />
          </span>
          <span className="home-glass-bubble">
            Chọn vài chủ đề rồi tụi mình tập nói tiếng Anh nha 😼
          </span>
        </div>
        <h1 style={{ margin: 0, color: '#fff' }}>Chào mừng đến với Nói Đi</h1>
        <p className="small" style={{ margin: 0, color: 'rgb(248 250 252 / 0.88)' }}>
          Mỗi ngày vài phút học từ vựng và nói trọn câu tiếng Anh giao tiếp thực tế.
        </p>
      </section>

      <div className="home-body">
        <section className="card stack">
          <h3>1. Bạn hay gặp tình huống nào?</h3>
          <div className="home-chip-wrap">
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
          <div className="home-chip-wrap">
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
          <div className="home-chip-wrap">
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
          style={{ bottom: 'calc(var(--nav-h) + var(--dock-gap) + var(--safe-b) + 12px)' }}
        >
          <button
            type="button"
            className="btn sun block"
            disabled={saving}
            onClick={() => void submit()}
          >
            {saving ? 'Đang lưu…' : 'Bắt đầu học ngay →'}
          </button>
        </div>
      </div>
    </main>
  )
}

function SmallXpRing({ level, progressPct }: { level: number; progressPct: number }) {
  const size = 28
  const stroke = 3
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - Math.max(0, Math.min(100, progressPct)) / 100)
  return (
    <span className="home-xp-ring" aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--sun)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="home-xp-ring-num">{level}</span>
    </span>
  )
}

export default function Today() {
  const navigate = useNavigate()
  const settings = useLiveQuery(() => getSettings(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useLiveQuery(() => db.stats.toArray(), [])
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [topicVocab, setTopicVocab] = useState<VocabSet | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [showDailyConfetti, setShowDailyConfetti] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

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

  const allCards = useMemo(() => cards ?? [], [cards])
  const allStats = useMemo(() => stats ?? [], [stats])

  const dueCount = useMemo(() => allCards.filter(c => isDue(c, now)).length, [allCards, now])
  const lvCounts = useMemo(() => levelCounts(allCards), [allCards])
  const totalLearnedCards = useMemo(() => lvCounts.reduce((s, n) => s + n, 0), [lvCounts])
  const masteredLevel5 = lvCounts[4] ?? 0
  const upcomingGolden = useMemo(() => nextGolden(allCards, now), [allCards, now])

  const sentenceCards = useMemo(() => allCards.filter(c => !isWordCard(c)), [allCards])
  const learnedSentenceBySit = useMemo(
    () => countLearnedSentencesBySituation(sentenceCards),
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

  const checklist = useMemo(
    () => getDailyChecklist(dueCount, todayStat),
    [dueCount, todayStat],
  )

  const pathData = useMemo(
    () => buildLearningPath(situations, sentenceCards, settings?.categories ?? [], 8),
    [situations, sentenceCards, settings?.categories],
  )

  // Fire celebratory confetti once per day when all 3 checklist items are completed
  const dataReady = Boolean(settings?.onboarded && cards !== undefined && stats !== undefined)
  useEffect(() => {
    if (!dataReady || !checklist.allDone) return
    if (!claimDailySealConfetti(todayStr)) return
    const startTimer = window.setTimeout(() => {
      setShowDailyConfetti(true)
      sfx.done()
    }, 0)
    const endTimer = window.setTimeout(() => setShowDailyConfetti(false), 3200)
    return () => {
      window.clearTimeout(startTimer)
      window.clearTimeout(endTimer)
    }
  }, [dataReady, checklist.allDone, todayStr])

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

  const heroVariant = pickHeroVariant(nextSituation?.category)
  const startedInNext = nextSituation ? learnedSentenceBySit.get(nextSituation.id) ?? 0 : 0
  const continueAction = pickContinueAction(nextSituation, unlearnedTopicWords, startedInNext)
  const maxStair = Math.max(1, ...lvCounts)
  const slimGolden = dueCount === 0 && totalLearnedCards === 0

  return (
    <main className="page home-page">
      {showDailyConfetti && <Confetti />}

      {/* 1. Illustrated Twilight Hero */}
      <section className="home-hero" aria-label="Tiến độ hiện tại">
        <HeroScene variant={heroVariant} />

        <div className="home-hero-top">
          <div className="home-level-pill" aria-label={`Cấp ${levelInfo.level}, ${levelInfo.progressPct}%`}>
            <SmallXpRing level={levelInfo.level} progressPct={levelInfo.progressPct} />
            <img className="home-level-ico" src={iconSrc('level')} width={18} height={18} alt="" draggable={false} />
            <span>Cấp {levelInfo.level}</span>
          </div>

          <div className="home-hero-actions">
            <span className="home-streak-pill" aria-label={`${currentStreak} ngày liên tiếp`}>
              <img className="home-streak-ico" src={iconSrc('flame')} width={19} height={19} alt="" draggable={false} />
              {currentStreak}
            </span>
            <button
              type="button"
              className="home-gear-btn"
              aria-label="Cài đặt"
              onClick={() => navigate('/settings')}
            >
              <img className="home-gear-ico" src={iconSrc('gear')} width={22} height={22} alt="" draggable={false} />
            </button>
          </div>
        </div>

        <div className="home-hero-main">
          <div className="home-tip-row">
            <span className="home-buddy-avatar">
              <img src={mascotSrc('cat')} alt="" draggable={false} />
            </span>
            <span className="home-glass-bubble">{heroLine}</span>
          </div>

          <h1 className="home-hero-title">{continueAction.title}</h1>

          <button
            type="button"
            className="btn sun home-hero-cta"
            onClick={() => navigate(continueAction.to)}
          >
            {continueAction.buttonLabel}
          </button>
        </div>
      </section>

      {/* 2. Overlapping 4-stat card */}
      <section className="home-stats-card" aria-label="Thống kê nhanh">
        <button
          type="button"
          className="home-stat-cell"
          onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
        >
          <span className="home-stat-val gold">{dueCount}</span>
          <span className="home-stat-label">Cần ôn</span>
        </button>

        <button
          type="button"
          className="home-stat-cell"
          onClick={() => navigate('/review')}
        >
          <span className="home-stat-val coral">{currentStreak}</span>
          <span className="home-stat-label">Ngày liên tiếp</span>
        </button>

        <button
          type="button"
          className="home-stat-cell"
          onClick={() => navigate('/review')}
        >
          <span className="home-stat-val mint">{masteredLevel5}</span>
          <span className="home-stat-label">Từ cấp 5</span>
        </button>

        <button
          type="button"
          className="home-stat-cell"
          onClick={() => navigate('/library')}
        >
          <span className="home-stat-val cobalt">{pathData.completedTotal}</span>
          <span className="home-stat-label">Bài đã xong</span>
        </button>
      </section>

      <div className="home-body" style={{ marginTop: 16 }}>
        {/* 3. Thời điểm vàng tile (or slim mint banner when nothing due & nothing learned) */}
        {slimGolden ? (
          <section className="tile tile-mint home-golden-slim" aria-label="Thời điểm vàng">
            <span className="home-golden-slim-ico" aria-hidden>🌱</span>
            <div className="home-golden-slim-copy">
              <span className="home-golden-slim-title">Chưa có thẻ cần ôn</span>
              <span className="home-golden-slim-sub">Học bài đầu tiên để mở lịch Thời điểm vàng</span>
            </div>
            <button
              type="button"
              className="chip home-game-chip"
              onClick={() => navigate('/review/game')}
            >
              🎮 Chơi game
            </button>
          </section>
        ) : (
          <section className="tile tile-gold home-golden" aria-label="Ôn thời điểm vàng">
            <div className="home-golden-top">
              <div className="home-golden-copy">
                <span className="home-golden-kicker">⏰ Thời điểm vàng</span>
                {dueCount > 0 ? (
                  <>
                    <h2 className="home-golden-title">{dueCount} thẻ đang ở độ nhớ vàng</h2>
                    <span className="home-golden-sub">Ôn đúng lúc sắp quên để nhớ lâu gấp đôi</span>
                  </>
                ) : upcomingGolden ? (
                  <>
                    <h2 className="home-golden-title">
                      Đợt ôn tiếp sau {untilText(upcomingGolden.at, now)}
                    </h2>
                    <span className="home-golden-sub">
                      {upcomingGolden.count} thẻ sắp đến giờ vàng · {totalLearnedCards} thẻ đang theo dõi
                    </span>
                  </>
                ) : (
                  <>
                    <h2 className="home-golden-title">Mọi thẻ đều đang chắc nhịp</h2>
                    <span className="home-golden-sub">{totalLearnedCards} thẻ đang được giữ nhớ</span>
                  </>
                )}
              </div>

              <div className="home-mini-stairs" aria-hidden="true">
                {lvCounts.map((count, i) => {
                  const floor = MINI_STAIR_FLOOR[i]
                  const pct =
                    count === 0
                      ? floor
                      : Math.min(100, Math.round(floor + ((100 - floor) * count) / maxStair))
                  return (
                    <span
                      key={i}
                      className={`home-mini-bar lv-${i + 1}${count === 0 ? ' zero' : ''}`}
                      style={{ height: `${pct}%` }}
                    />
                  )
                })}
              </div>
            </div>

            <div className="home-golden-actions">
              <button
                type="button"
                className="btn sun home-golden-cta"
                onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
              >
                {dueCount > 0 ? 'Ôn ngay' : 'Xem lịch ôn'}
              </button>
              <button
                type="button"
                className="chip home-game-chip"
                onClick={() => navigate('/review/game')}
              >
                🎮 Chơi game
              </button>
            </div>
          </section>
        )}

        {/* 4. "Hôm nay" Checklist Tray */}
        <section className="tray home-tray" aria-label="Nhiệm vụ hôm nay">
          <div className="home-tray-head">
            <h2 className="home-tray-title">Hôm nay</h2>
            {checklist.allDone ? (
              <span className="home-postcard-seal" aria-label={`Hoàn thành ngày ${formatSealDate(todayStr)}`}>
                ✦ {formatSealDate(todayStr)} ✓
              </span>
            ) : (
              <span className="home-tray-progress">{checklist.doneCount}/3 bước</span>
            )}
          </div>

          <button
            type="button"
            className={`tile ${checklist.review ? 'tile-mint done' : 'tile-gold'} home-check-row`}
            onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
          >
            <span className="home-check-circle" aria-hidden>✓</span>
            <span className="home-check-text">
              <span className="home-check-title">Ôn thời điểm vàng</span>
              <span className="home-check-sub">
                {checklist.review
                  ? 'Đã hoàn thành nhịp ôn hôm nay'
                  : `${dueCount} thẻ đang chờ bạn ôn`}
              </span>
            </span>
            <span className="home-check-arrow" aria-hidden>→</span>
          </button>

          <button
            type="button"
            className={`tile ${checklist.lesson ? 'tile-mint done' : 'tile-pink'} home-check-row`}
            onClick={() => navigate(nextSituation ? `/learn/${nextSituation.id}` : '/library')}
          >
            <span className="home-check-circle" aria-hidden>✓</span>
            <span className="home-check-text">
              <span className="home-check-title">Học 1 bài câu</span>
              <span className="home-check-sub">
                {checklist.lesson
                  ? `Đã học ${todayStat?.learned ?? 1} thẻ mới hôm nay`
                  : nextSituation
                    ? `${nextSituation.emoji} ${nextSituation.titleVi}`
                    : 'Chọn một tình huống để luyện'}
              </span>
            </span>
            <span className="home-check-arrow" aria-hidden>→</span>
          </button>

          <button
            type="button"
            className={`tile ${checklist.speak ? 'tile-mint done' : 'tile-lav'} home-check-row`}
            onClick={() => navigate('/talk')}
          >
            <span className="home-check-circle" aria-hidden>✓</span>
            <span className="home-check-text">
              <span className="home-check-title">Nói với AI hoặc nói theo video</span>
              <span className="home-check-sub">
                {checklist.speak
                  ? `Đã luyện nói ${todayStat?.spoken ?? 1} lượt hôm nay`
                  : 'Mở mic luyện phản xạ giao tiếp tự nhiên'}
              </span>
            </span>
            <span className="home-check-arrow" aria-hidden>→</span>
          </button>
        </section>

        {/* 5. "Lộ trình của tôi" Learning Path */}
        <section className="stack" style={{ gap: 12 }} aria-label="Lộ trình học của tôi">
          <div className="home-section-head">
            <h2>Lộ trình của tôi</h2>
            <span className="caption">
              {pathData.completedTotal}/{pathData.totalSituations} bài
            </span>
          </div>

          <div className="home-path-list">
            {pathData.nodes.map(node => {
              const { situation: s, status, learned, total } = node
              const isLocked = status === 'locked'
              const isCurrent = status === 'current'
              const isCompleted = status === 'completed'

              return (
                <div key={s.id} className={`home-path-item ${status}`}>
                  <div className="home-path-rail" aria-hidden="true">
                    <span className="home-path-dot">
                      {isCompleted ? '✓' : isCurrent ? '▶' : isLocked ? '🔒' : '•'}
                    </span>
                    <span className="home-path-line" />
                  </div>

                  {isCurrent ? (
                    <button
                      type="button"
                      className="tile tile-pink home-path-card current"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <div className="home-path-current-top">
                        <span className="home-play-circle" aria-hidden>▶</span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <span className="home-path-title">
                            {s.emoji} {s.titleVi}
                          </span>
                          <span className="home-path-sub">
                            {s.title} · {learned}/{total} câu
                          </span>
                        </div>
                      </div>

                      <div className="home-path-skills">
                        <span className="home-skill-icons" aria-label="Kỹ năng nghe, nói, ghép câu, viết">
                          🎧 🗣️ 🧩 ✍️
                        </span>
                        <span className="home-start-pill">
                          {learned > 0 ? 'Học tiếp →' : 'Bắt đầu học'}
                        </span>
                      </div>
                    </button>
                  ) : isCompleted ? (
                    <button
                      type="button"
                      className="tile tile-mint home-path-card completed"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <span className="home-path-emoji" aria-hidden>{s.emoji}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <span className="home-path-title">{s.titleVi}</span>
                        <span className="home-path-sub">{s.title}</span>
                      </div>
                      <span className="tag" style={{ background: 'var(--surface)', color: 'var(--t-mint-ink)' }}>
                        ✓ Xong
                      </span>
                    </button>
                  ) : isLocked ? (
                    <button
                      type="button"
                      className="home-path-card locked"
                      disabled
                      aria-disabled="true"
                    >
                      <span className="home-path-emoji" aria-hidden>{s.emoji}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <span className="home-path-title">{s.titleVi}</span>
                        <span className="home-path-sub">{s.title}</span>
                      </div>
                      <span className="tag" aria-label="Chưa mở khóa">🔒</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="card home-path-card upcoming"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <span className="home-path-emoji" aria-hidden>{s.emoji}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <span className="home-path-title">{s.titleVi}</span>
                        <span className="home-path-sub">{s.title}</span>
                      </div>
                      <span className="tag">Sắp tới</span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <button
            type="button"
            className="btn block home-path-more"
            onClick={() => navigate('/library')}
          >
            Xem tất cả →
          </button>
        </section>

        {/* 6. Level / XP progress card */}
        <section className="card home-xp-card" aria-label="Cấp độ kinh nghiệm">
          <div className="home-xp-head">
            <span className="home-xp-badge">
              🏅 Cấp {levelInfo.level} · {levelInfo.title}
            </span>
            <span className="home-xp-total">{totalXp} XP</span>
          </div>

          <div className="home-xp-bar" role="progressbar" aria-valuenow={levelInfo.progressPct} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }} />
          </div>

          <span className="caption">
            {levelInfo.isMax
              ? 'Bạn đã chạm mốc cao nhất! Quá dữ 🏆'
              : `Còn ${levelInfo.xpToNext} XP để lên cấp "${levelInfo.nextTitle}"`}
          </span>
        </section>
      </div>
    </main>
  )
}
