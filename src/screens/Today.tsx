import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { mascotLine, mascotSrc } from '../core/Mascot'
import { loadDeckIndex, loadReadingIndex, loadVideoIndex, loadVocab } from '../core/content'
import { db, getSettings, saveSettings } from '../core/db'
import { Confetti, sfx } from '../core/fx'
import { musicOn, onMusicChange, setMusicOn } from '../core/music'
import { isDue, isSpeakable, levelCounts, nextGolden, untilText } from '../core/srs'
import { streak } from '../core/streak'
import { today } from '../core/text'
import type { ArticleMeta, Settings, SituationMeta, VocabSet } from '../core/types'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel } from './learn/categories'
import { pickNextSituation } from './learn/lessonHelpers'
import { getLevelInfo, isWordCard, pickTodayHeroMood } from './vocab/vocabHelpers'
import {
  buildLearningPath,
  claimDailySealConfetti,
  countLearnedSentencesBySituation,
  formatSealDate,
  getDailyChecklist,
  getTimeGreeting,
  pickContinueAction,
  type HomeModeId,
} from './home/homeHelpers'
import './home/home.css'

const MINUTE_OPTIONS = [5, 10, 15, 20] as const
const NEW_PER_DAY_OPTIONS = [3, 5, 8] as const
const MINI_STAIR_FLOOR = [22, 34, 46, 58, 70] as const
const base = import.meta.env.BASE_URL
const iconSrc = (name: string) => `${base}icons/${name}.png`
const stickerSrc = (name: string) => `${base}stickers/${name}.png`

interface ModeDef {
  id: HomeModeId
  label: string
  icon: string
  count: number
  kicker: string
  title: string
  subtitle: string
  cta: string
  to: string
  art: string
}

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
    <main className="page home-page home-ob-page">
      <div className="home-body">
        <section className="home-ob-hero" aria-label="Chào mừng">
          <div className="home-hero-blob" aria-hidden="true" />
          <div className="home-ob-art-row">
            <img
              className="sticker home-ob-sticker"
              src={mascotSrc('cat-full')}
              width={108}
              height={108}
              alt=""
              draggable={false}
            />
            <img
              className="sticker home-ob-pet"
              src={stickerSrc('pet')}
              width={66}
              height={66}
              alt=""
              draggable={false}
            />
          </div>

          <span className="label">NHẬP MÔN NÓI ĐI</span>
          <h1 className="home-ob-title">Chào mừng đạo hữu!</h1>
          <p className="home-ob-sub">
            Mỗi ngày vài phút học từ vựng, đọc hiểu và nói trọn câu tiếng Anh giao tiếp thực tế cùng Tiểu Vân.
          </p>
        </section>

        <section className="card stack">
          <span className="label">BƯỚC 1 / 3</span>
          <h3 style={{ margin: 0 }}>Bạn hay gặp tình huống nào?</h3>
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
          <span className="label">BƯỚC 2 / 3</span>
          <h3 style={{ margin: 0 }}>Mỗi ngày bạn học được mấy phút?</h3>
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
          <span className="label">BƯỚC 3 / 3</span>
          <h3 style={{ margin: 0 }}>Số câu mới mỗi ngày</h3>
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
            className="btn primary block"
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

export default function Today() {
  const navigate = useNavigate()
  const settings = useLiveQuery(() => getSettings(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useLiveQuery(() => db.stats.toArray(), [])
  const readDoneRows = useLiveQuery(() => db.kv.where('key').startsWith('read:').toArray(), [])

  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [videoCount, setVideoCount] = useState(0)
  const [articles, setArticles] = useState<ArticleMeta[]>([])
  const [topicVocab, setTopicVocab] = useState<VocabSet | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [showDailyConfetti, setShowDailyConfetti] = useState(false)
  const [isMusicOn, setIsMusicOn] = useState(() => musicOn())
  const [selectedMode, setSelectedMode] = useState<HomeModeId>('learn')

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    return onMusicChange(() => setIsMusicOn(musicOn()))
  }, [])

  useEffect(() => {
    let active = true
    loadDeckIndex()
      .then(idx => {
        if (active) setSituations(idx.situations)
      })
      .catch(() => {})
    loadVideoIndex()
      .then(idx => {
        if (active) setVideoCount(idx.videos.length)
      })
      .catch(() => {})
    loadReadingIndex()
      .then(idx => {
        if (active) setArticles(idx.articles)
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
  const speakableCount = useMemo(() => allCards.filter(isSpeakable).length, [allCards])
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

  const readDoneIds = useMemo(() => {
    const set = new Set<string>()
    for (const r of readDoneRows ?? []) {
      const val = r.value as { done?: boolean } | undefined
      if (val?.done) set.add(r.key.slice('read:'.length))
    }
    return set
  }, [readDoneRows])

  const unreadArticles = useMemo(
    () => articles.filter(a => !readDoneIds.has(a.id)),
    [articles, readDoneIds],
  )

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

  const startedInNext = nextSituation ? learnedSentenceBySit.get(nextSituation.id) ?? 0 : 0
  const continueAction = pickContinueAction(nextSituation, unlearnedTopicWords, startedInNext)
  const maxStair = Math.max(1, ...lvCounts)
  const slimGolden = dueCount === 0 && totalLearnedCards === 0
  const nextArticle = unreadArticles[0] ?? articles[0]
  const remainingSentences = nextSituation ? Math.max(0, nextSituation.count - startedInNext) : 0

  const modes: ModeDef[] = [
    {
      id: 'review',
      label: 'Ôn vàng',
      icon: 'review',
      count: dueCount,
      kicker: 'THỜI ĐIỂM VÀNG',
      title:
        dueCount > 0
          ? `Ôn ngay ${dueCount} thẻ đang ở giờ vàng`
          : upcomingGolden
            ? `Đợt ôn tiếp sau ${untilText(upcomingGolden.at, now)}`
            : 'Mở lịch ôn Thời điểm vàng',
      subtitle:
        dueCount > 0
          ? 'Ôn đúng lúc sắp quên để khóa chặt trí nhớ dài hạn'
          : 'Ôn nhẹ nhàng với thẻ nhớ 5 cấp hoặc game phản xạ',
      cta: dueCount > 0 ? `Ôn ngay (${dueCount} thẻ) →` : 'Mở góc Ôn vàng →',
      to: dueCount > 0 ? '/learn/review' : '/review',
      art: stickerSrc('pet'),
    },
    {
      id: 'learn',
      label: 'Câu',
      icon: 'chat',
      count: remainingSentences || Math.max(0, pathData.totalSituations - pathData.completedTotal),
      kicker: 'TIẾP TỤC LỘ TRÌNH',
      title: continueAction.title,
      subtitle: continueAction.subtitle,
      cta: continueAction.buttonLabel,
      to: continueAction.to,
      art: mascotSrc('cat-full'),
    },
    {
      id: 'vocab',
      label: 'Từ vựng',
      icon: 'sparkle',
      count: unlearnedTopicWords || learnedWordIds.size,
      kicker: 'NẠP TỪ MỚI',
      title: nextSituation ? `Từ vựng: ${nextSituation.titleVi}` : 'Khám phá kho từ vựng',
      subtitle:
        unlearnedTopicWords > 0
          ? `${unlearnedTopicWords} từ mới sẵn sàng trước khi ghép câu`
          : `${learnedWordIds.size} từ đã nạp vào kho trí nhớ`,
      cta: nextSituation ? 'Học từ vựng ngay →' : 'Mở kho từ vựng →',
      to: nextSituation ? `/vocab/${nextSituation.id}/learn` : '/vocab',
      art: mascotSrc('dog-full'),
    },
    {
      id: 'listen',
      label: 'Nghe',
      icon: 'play',
      count: videoCount,
      kicker: 'LUYỆN NGHE & NHẠI',
      title: 'Nghe chép & Shadowing theo video',
      subtitle: `${videoCount} video ngắn thực tế để luyện tai và ngữ điệu`,
      cta: 'Vào luyện nghe →',
      to: '/listen',
      art: stickerSrc('master-music'),
    },
    {
      id: 'read',
      label: 'Đọc',
      icon: 'read',
      count: unreadArticles.length || articles.length,
      kicker: 'ĐỌC GIÁO TRÌNH IT',
      title: nextArticle ? nextArticle.titleVi : 'Đọc giáo trình tiếng Anh',
      subtitle: nextArticle
        ? `${nextArticle.title} · ${nextArticle.minutes} phút · Chạm từ để tra nhanh`
        : 'Đọc giáo trình tiếng Anh không cần tra từ điển',
      cta: nextArticle ? 'Đọc bài này →' : 'Mở kho bài đọc →',
      to: nextArticle ? `/read/${nextArticle.id}` : '/read',
      art: stickerSrc('master-teach'),
    },
    {
      id: 'talk',
      label: 'Nói',
      icon: 'mic',
      count: todayStat?.spoken ?? 0,
      kicker: 'HỘI THOẠI THỰC CHIẾN',
      title: 'Mở mic nói chuyện cùng AI',
      subtitle: 'Nhập vai tình huống đời thực, chấm phát âm ngay lập tức',
      cta: 'Bắt đầu nói ngay →',
      to: '/talk',
      art: mascotSrc('cat-happy'),
    },
  ]

  const activeMode = modes.find(m => m.id === selectedMode) ?? modes[1]

  const sageStripText =
    dueCount > 0
      ? `${dueCount} thẻ đang ở giờ vàng — ôn sớm để giữ trọn nhịp nhớ`
      : upcomingGolden
        ? `Giờ vàng tiếp theo sau ${untilText(upcomingGolden.at, now)} (${upcomingGolden.count} thẻ)`
        : heroLine

  return (
    <main className="page home-page">
      {showDailyConfetti && <Confetti />}

      {/* 1. Bright Header */}
      <header className="home-header">
        <div className="home-header-copy">
          <span className="label home-greeting">{getTimeGreeting(hour)}</span>
          <h1 className="home-title">Đạo hữu ơi!</h1>
        </div>

        <div className="home-header-actions">
          <button
            type="button"
            className={`home-circle-btn ${isMusicOn ? 'music-on' : ''}`}
            aria-label={isMusicOn ? 'Tắt nhạc nền cổ phong' : 'Bật nhạc nền cổ phong'}
            aria-pressed={isMusicOn}
            onClick={() => setMusicOn(!isMusicOn)}
          >
            <img
              src={iconSrc(isMusicOn ? 'music' : 'music-off')}
              width={22}
              height={22}
              alt=""
              draggable={false}
            />
          </button>

          <button
            type="button"
            className="home-circle-btn"
            aria-label="Cài đặt"
            onClick={() => navigate('/settings')}
          >
            <img src={iconSrc('gear')} width={22} height={22} alt="" draggable={false} />
          </button>

          <button
            type="button"
            className="home-avatar-btn"
            aria-label={dueCount > 0 ? `Ôn vàng: ${dueCount} thẻ đến hạn` : 'Mở Ôn vàng'}
            onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
          >
            <img
              src={mascotSrc('cat')}
              width={42}
              height={42}
              alt=""
              draggable={false}
            />
            {dueCount > 0 && (
              <span className="home-avatar-badge" aria-hidden="true">
                {dueCount > 99 ? '99+' : dueCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 2. Horizontal Snap Mode Selector */}
      <section className="home-modes-wrap" aria-label="Chế độ học">
        <div className="home-modes" role="tablist" aria-label="Chọn chế độ học">
          {modes.map(m => {
            const active = m.id === activeMode.id
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${m.label} (${m.count})`}
                className={`home-mode-pill ${active ? 'active' : ''}`}
                onClick={() => setSelectedMode(m.id)}
              >
                {active ? (
                  <>
                    <span className="home-mode-count">{m.count > 99 ? '99+' : m.count}</span>
                    <span className="home-mode-label">{m.label}</span>
                  </>
                ) : (
                  <img
                    className="home-mode-ico"
                    src={iconSrc(m.icon)}
                    width={28}
                    height={28}
                    alt=""
                    draggable={false}
                  />
                )}
              </button>
            )
          })}
        </div>
      </section>

      <div className="home-body">
        {/* 3. Cinema Hero Feature Card */}
        <section className="home-hero-card" aria-label={activeMode.label}>
          <div className="home-hero-blob" aria-hidden="true" />

          <div className="home-hero-top-row">
            <div className="home-hero-copy">
              <span className="label home-hero-kicker">{activeMode.kicker}</span>
              <h2 className="home-hero-heading">{activeMode.title}</h2>
              <p className="home-hero-sub">{activeMode.subtitle}</p>
            </div>

            <div className="home-hero-art" aria-hidden="true">
              <img
                key={activeMode.art}
                className="sticker home-hero-sticker"
                src={activeMode.art}
                width={108}
                height={108}
                alt=""
                draggable={false}
              />
            </div>
          </div>

          {/* 2x2 White-Glass Bento Metric Cards */}
          <div className="home-bento" aria-label="Chỉ số học tập">
            <button
              type="button"
              className="glass home-bento-card"
              onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
            >
              <span className="home-bento-head">
                <span className="label">Cần ôn</span>
                <img src={iconSrc('clock')} width={18} height={18} alt="" draggable={false} />
              </span>
              <span className="home-bento-val">{dueCount}</span>
            </button>

            <button
              type="button"
              className="glass home-bento-card"
              onClick={() => navigate('/review')}
            >
              <span className="home-bento-head">
                <span className="label">Chuỗi ngày</span>
                <img src={iconSrc('flame')} width={18} height={18} alt="" draggable={false} />
              </span>
              <span className="home-bento-val">{currentStreak}</span>
            </button>

            <button
              type="button"
              className="glass home-bento-card"
              onClick={() => navigate('/notebook')}
            >
              <span className="home-bento-head">
                <span className="label">Câu nói được</span>
                <img src={iconSrc('chat')} width={18} height={18} alt="" draggable={false} />
              </span>
              <span className="home-bento-val">{speakableCount}</span>
            </button>

            <button
              type="button"
              className="glass home-bento-card"
              onClick={() => navigate('/review')}
            >
              <span className="home-bento-head">
                <span className="label">Đã thuộc</span>
                <img src={iconSrc('check')} width={18} height={18} alt="" draggable={false} />
              </span>
              <span className="home-bento-val">{masteredLevel5}</span>
            </button>
          </div>

          {/* Sage info strip */}
          <div className="home-sage-strip">
            <img src={iconSrc('sparkle')} width={18} height={18} alt="" draggable={false} />
            <span>{sageStripText}</span>
          </div>

          {/* Vibrant Red CTA */}
          <button
            type="button"
            className="btn primary block home-hero-cta"
            onClick={() => navigate(activeMode.to)}
          >
            {activeMode.cta}
          </button>
        </section>

        {/* 4. Golden-Time Card (Mochi Yellow) */}
        {slimGolden ? (
          <section className="home-golden-slim" aria-label="Thời điểm vàng">
            <span className="home-golden-slim-ico" aria-hidden="true">
              <img src={mascotSrc('seedling')} width={30} height={30} alt="" draggable={false} />
            </span>
            <div className="home-golden-slim-copy">
              <span className="home-golden-slim-title">Chưa có thẻ cần ôn</span>
              <span className="home-golden-slim-sub">Học bài đầu tiên để mở lịch Thời điểm vàng</span>
            </div>
            <button
              type="button"
              className="chip home-game-chip"
              onClick={() => navigate('/review/game')}
            >
              <img src={iconSrc('game')} width={18} height={18} alt="" draggable={false} />
              <span>Chơi game</span>
            </button>
          </section>
        ) : (
          <section className="home-golden" aria-label="Ôn thời điểm vàng">
            <div className="home-golden-top">
              <div className="home-golden-copy">
                <span className="home-golden-kicker">
                  <img src={iconSrc('clock')} width={16} height={16} alt="" draggable={false} />
                  <span>THỜI ĐIỂM VÀNG</span>
                </span>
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
                className="btn dark home-golden-cta"
                onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
              >
                {dueCount > 0 ? 'Ôn ngay' : 'Xem lịch ôn'}
              </button>
              <button
                type="button"
                className="chip home-game-chip"
                onClick={() => navigate('/review/game')}
              >
                <img src={iconSrc('game')} width={18} height={18} alt="" draggable={false} />
                <span>Chơi game</span>
              </button>
            </div>
          </section>
        )}

        {/* 5. "Hôm nay" Checklist as Feed Rows */}
        <section className="home-section" aria-label="Nhiệm vụ hôm nay">
          <div className="home-section-head">
            <div>
              <span className="label">NHIỆM VỤ MỖI NGÀY</span>
              <h2>Hôm nay</h2>
            </div>
            {checklist.allDone ? (
              <span className="home-postcard-seal" aria-label={`Hoàn thành ngày ${formatSealDate(todayStr)}`}>
                ✦ {formatSealDate(todayStr)} ✓
              </span>
            ) : (
              <span className="home-progress-pill">{checklist.doneCount}/3 xong</span>
            )}
          </div>

          <div className="home-feed-list">
            <button
              type="button"
              className={`home-check-row ${checklist.review ? 'done' : ''}`}
              onClick={() => navigate(dueCount > 0 ? '/learn/review' : '/review')}
            >
              <span className="home-feed-tile tint-gold" aria-hidden="true">
                <img src={iconSrc('review')} width={28} height={28} alt="" draggable={false} />
              </span>
              <span className="home-check-text">
                <span className="home-check-title">Ôn thời điểm vàng</span>
                <span className="home-check-sub">
                  {checklist.review
                    ? 'Đã hoàn thành nhịp ôn hôm nay'
                    : `${dueCount} thẻ đang chờ bạn ôn`}
                </span>
              </span>
              <span className="home-check-circle" aria-hidden="true">
                {checklist.review ? '✓' : ''}
              </span>
            </button>

            <button
              type="button"
              className={`home-check-row ${checklist.lesson ? 'done' : ''}`}
              onClick={() => navigate(nextSituation ? `/learn/${nextSituation.id}` : '/library')}
            >
              <span className="home-feed-tile tint-peach" aria-hidden="true">
                <img src={iconSrc('chat')} width={28} height={28} alt="" draggable={false} />
              </span>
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
              <span className="home-check-circle" aria-hidden="true">
                {checklist.lesson ? '✓' : ''}
              </span>
            </button>

            <button
              type="button"
              className={`home-check-row ${checklist.speak ? 'done' : ''}`}
              onClick={() => navigate('/talk')}
            >
              <span className="home-feed-tile tint-sky" aria-hidden="true">
                <img src={iconSrc('mic')} width={28} height={28} alt="" draggable={false} />
              </span>
              <span className="home-check-text">
                <span className="home-check-title">Luyện nói thực chiến</span>
                <span className="home-check-sub">
                  {checklist.speak
                    ? `Đã luyện nói ${todayStat?.spoken ?? 1} lượt hôm nay`
                    : 'Nói với AI hoặc nhại theo video'}
                </span>
              </span>
              <span className="home-check-circle" aria-hidden="true">
                {checklist.speak ? '✓' : ''}
              </span>
            </button>
          </div>
        </section>

        {/* 6. "Lộ trình của tôi" Learning Path */}
        <section className="home-section" aria-label="Lộ trình học của tôi">
          <div className="home-section-head">
            <div>
              <span className="label">CHẶNG ĐƯỜNG TU LUYỆN</span>
              <h2>Lộ trình của tôi</h2>
            </div>
            <span className="home-progress-pill">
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
                      {isCompleted ? (
                        <img src={iconSrc('check')} width={14} height={14} alt="" draggable={false} />
                      ) : isCurrent ? (
                        <img src={iconSrc('play')} width={13} height={13} alt="" draggable={false} />
                      ) : isLocked ? (
                        <img src={iconSrc('lock')} width={13} height={13} alt="" draggable={false} />
                      ) : (
                        <span className="home-path-pip" />
                      )}
                    </span>
                    <span className="home-path-line" />
                  </div>

                  {isCurrent ? (
                    <button
                      type="button"
                      className="home-path-card current"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <div className="home-path-current-top">
                        <span className="home-play-circle" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5.5v13l11-6.5-11-6.5z" />
                          </svg>
                        </span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <span className="label" style={{ color: 'var(--sun-ink)' }}>
                            ĐANG HỌC · {learned}/{total} CÂU
                          </span>
                          <span className="home-path-title">
                            {s.emoji} {s.titleVi}
                          </span>
                          <span className="home-path-sub">{s.title}</span>
                        </div>
                        <img
                          className="sticker home-path-mini-sticker"
                          src={mascotSrc('cat-happy')}
                          width={44}
                          height={44}
                          alt=""
                          draggable={false}
                        />
                      </div>

                      <div className="home-path-skills">
                        <span className="home-skill-badge">Nghe · Nói · Ghép câu</span>
                        <span className="home-start-pill">
                          {learned > 0 ? 'Học tiếp →' : 'Bắt đầu →'}
                        </span>
                      </div>
                    </button>
                  ) : isCompleted ? (
                    <button
                      type="button"
                      className="home-path-card completed"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <span className="home-path-emoji" aria-hidden="true">{s.emoji}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <span className="home-path-title">{s.titleVi}</span>
                        <span className="home-path-sub">{s.title}</span>
                      </div>
                      <span className="home-done-tag">Xong ✓</span>
                    </button>
                  ) : isLocked ? (
                    <button
                      type="button"
                      className="home-path-card locked"
                      disabled
                      aria-disabled="true"
                    >
                      <span className="home-path-emoji" aria-hidden="true">{s.emoji}</span>
                      <div className="grow" style={{ minWidth: 0 }}>
                        <span className="home-path-title">{s.titleVi}</span>
                        <span className="home-path-sub">{s.title}</span>
                      </div>
                      <span className="home-lock-ico" aria-label="Chưa mở khóa">
                        <img src={iconSrc('lock')} width={18} height={18} alt="" draggable={false} />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="home-path-card upcoming"
                      onClick={() => navigate(`/learn/${s.id}`)}
                    >
                      <span className="home-path-emoji" aria-hidden="true">{s.emoji}</span>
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
            Xem toàn bộ thư viện →
          </button>
        </section>

        {/* 7. Level / XP Card */}
        <section className="card home-xp-card" aria-label="Cấp độ kinh nghiệm">
          <div className="home-xp-head">
            <span className="home-xp-badge">
              <img src={iconSrc('level')} width={18} height={18} alt="" draggable={false} />
              <span>Cấp {levelInfo.level} · {levelInfo.title}</span>
            </span>
            <span className="home-xp-total">{totalXp} XP</span>
          </div>

          <div
            className="progress"
            role="progressbar"
            aria-valuenow={levelInfo.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }} />
          </div>

          <span className="caption">
            {levelInfo.isMax
              ? 'Bạn đã chạm mốc cao nhất!'
              : `Còn ${levelInfo.xpToNext} XP để lên cấp "${levelInfo.nextTitle}"`}
          </span>
        </section>
      </div>
    </main>
  )
}
