import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { mascotSrc } from '../core/Mascot'
import { loadDeckIndex, loadVocab } from '../core/content'
import { db, getSettings } from '../core/db'
import { Confetti, sfx } from '../core/fx'
import { musicOn, onMusicChange, setMusicOn } from '../core/music'
import { dueQueue, isSpeakable } from '../core/srs'
import { streak } from '../core/streak'
import { today } from '../core/text'
import type { SituationMeta, Word } from '../core/types'
import Icon from '../ui/Icon'
import MemoryCard from './golden/MemoryCard'
import Onboarding from './home/Onboarding'
import Scene from './home/Scene'
import { claimToday, dailyChecklist, dayPart, learningPath, pathWindow } from './home/homeHelpers'
import { getLevelInfo } from './vocab/vocabHelpers'

const base = import.meta.env.BASE_URL
const iconSrc = (name: string) => `${base}icons/${name}.webp`
const GREETING = { morning: 'Chào buổi sáng', afternoon: 'Chào buổi chiều', evening: 'Chào buổi tối' }

const MORE = [
  { to: '/vocab', art: 'stickers/pet', name: 'Từ vựng', note: 'Thẻ hình, lật và nhớ', tile: 'gold' },
  { to: '/listen', art: 'stickers/master-music', name: 'Nghe video', note: 'Chép và nói theo', tile: 'sky' },
  { to: '/read', art: 'mascot/van-study', name: 'Đọc bài IT', note: 'Chạm từ là ra nghĩa', tile: 'mint' },
  { to: '/review/game', art: 'mascot/cat-happy', name: 'Trò chơi', note: 'Ôn mà như chơi', tile: 'peach' },
]

export default function Today() {
  const navigate = useNavigate()
  const settings = useLiveQuery(() => getSettings(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useLiveQuery(() => db.stats.toArray(), [])
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [topicWords, setTopicWords] = useState<{ id: string; words: Word[] } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [music, setMusic] = useState(musicOn)
  const [party, setParty] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    void loadDeckIndex().then(d => setSituations(d.situations), () => {})
    const off = onMusicChange(() => setMusic(musicOn()))
    return () => { window.clearInterval(id); off() }
  }, [])

  const day = today(new Date(now))
  const stat = stats?.find(s => s.day === day)
  const path = useMemo(() => learningPath(situations, cards ?? [], settings?.categories ?? []), [situations, cards, settings])
  const current = path.find(n => n.status === 'current')
  const due = useMemo(() => dueQueue(cards ?? [], now).length, [cards, now])
  const todo = dailyChecklist(due, stat)
  const currentId = current?.situation.id

  useEffect(() => {
    if (!currentId) return
    let active = true
    void loadVocab(currentId).then(v => { if (active) setTopicWords({ id: currentId, words: v.words }) }, () => {})
    return () => { active = false }
  }, [currentId])

  const ready = !!settings?.onboarded && !!cards && !!stats
  useEffect(() => {
    if (!ready || todo.done < 3 || !claimToday(day)) return
    const on = window.setTimeout(() => { setParty(true); sfx.done() }, 0)
    const off = window.setTimeout(() => setParty(false), 3200)
    return () => { window.clearTimeout(on); window.clearTimeout(off) }
  }, [ready, todo.done, day])

  if (!settings || !cards || !stats) return null
  if (!settings.onboarded) return <Onboarding />

  const part = dayPart(new Date(now).getHours())
  const level = getLevelInfo(stats.reduce((n, s) => n + s.xp, 0))
  const run = streak(stats.filter(s => s.xp > 0).map(s => s.day), day)
  const speakable = cards.filter(isSpeakable).length
  const have = new Set(cards.filter(c => c.level > 0).map(c => c.id))
  const newWords = topicWords && topicWords.id === currentId ? topicWords.words.filter(w => !have.has(w.id)).length : 0

  // One thing to do next: rescue what is about to be forgotten, else continue the path (words first, then sentences).
  const lesson = current && (current.learned === 0 && newWords > 0 && newWords === topicWords?.words.length
    ? { to: `/vocab/${currentId}/learn`, label: 'Học từ mới', note: `${newWords} từ mới để chuẩn bị nói` }
    : { to: `/learn/${currentId}`, label: current.learned ? 'Học tiếp' : 'Học câu mới', note: current.learned ? `Đã học ${current.learned}/${current.situation.count} câu` : `${current.situation.count} câu nói được ngay` })
  const reviewFirst = due > 0 && !stat?.reviewed

  return (
    <main className="home">
      {party && <Confetti />}
      <header className="home-top">
        <Link to="/settings" className="home-me" aria-label={`Cài đặt. Cấp ${level.level}, ${level.title}`}>
          <img src={mascotSrc('cat')} width={40} height={40} alt="" draggable={false} />
          <span><strong>{level.title}</strong><i role="progressbar" aria-valuenow={level.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ lên cấp"><b style={{ transform: `scaleX(${Math.max(0.04, level.progressPct / 100)})` }} /></i></span>
        </Link>
        <span className={`home-streak${run ? '' : ' cold'}`} aria-label={`Chuỗi ${run} ngày`}>
          <img src={iconSrc('flame')} width={26} height={26} alt="" draggable={false} />{run}
        </span>
        <button type="button" className="icon-btn" aria-pressed={music} aria-label="Nhạc nền" onClick={() => setMusicOn(!music)}><img src={iconSrc(music ? 'music' : 'music-off')} alt="" draggable={false} /></button>
      </header>
      <Scene part={part} />

      <div className="home-body">
        <section className="next" aria-label="Việc tiếp theo">
          <p className="next-hi">{GREETING[part]}</p>
          {reviewFirst ? <>
            <h1>Ôn {due} thẻ trước khi quên</h1>
            <p className="nd-sub">Mất chừng {Math.max(1, Math.ceil(Math.min(due, 30) / 5))} phút, ôn xong nhớ lâu hơn hẳn.</p>
            <button type="button" className="btn primary block" onClick={() => navigate('/learn/review')}>Ôn ngay</button>
            {lesson && <button type="button" className="link-btn" onClick={() => navigate(lesson.to)}>Để sau, học bài mới</button>}
          </> : lesson && current ? <>
            <h1>{current.situation.titleVi}</h1>
            <p className="nd-sub">{lesson.note}</p>
            <button type="button" className="btn primary block" onClick={() => navigate(lesson.to)}>{lesson.label}</button>
          </> : <>
            <h1>Bạn đã đi hết lộ trình</h1>
            <p className="nd-sub">Giờ là lúc đem ra nói thật nhiều.</p>
            <button type="button" className="btn primary block" onClick={() => navigate('/talk')}>Nói chuyện với AI</button>
          </>}
        </section>

        <section className="today" aria-label="Ba việc hôm nay">
          <div className="sec-head"><h2>{todo.done === 3 ? 'Hôm nay xong rồi!' : 'Ba việc hôm nay'}</h2><span className="nd-counter">{todo.done}/3</span></div>
          <div className="today-list">
            {[
              { ok: todo.review, icon: 'review', name: 'Ôn thẻ đến hạn', note: due ? `còn ${due} thẻ` : 'không còn thẻ nào chờ', to: due ? '/learn/review' : '/review' },
              { ok: todo.lesson, icon: 'chat', name: 'Học câu mới', note: stat?.learned ? `đã học ${stat.learned}` : 'chưa học', to: lesson?.to ?? '/library' },
              { ok: todo.speak, icon: 'mic', name: 'Nói thành tiếng', note: stat?.spoken ? `đã nói ${stat.spoken} câu` : 'chưa nói câu nào', to: '/talk' },
            ].map(t => (
              <Link key={t.name} to={t.to} className={`today-row${t.ok ? ' ok' : ''}`}>
                <img src={iconSrc(t.icon)} width={34} height={34} alt="" draggable={false} />
                <span className="grow"><strong>{t.name}</strong><span>{t.note}</span></span>
                <span className="today-tick" aria-label={t.ok ? 'Đã xong' : 'Chưa xong'}>{t.ok && <Icon name="check" size={18} />}</span>
              </Link>
            ))}
          </div>
        </section>

        <MemoryCard cards={cards} action={!reviewFirst} />

        {path.length > 0 && (
          <section aria-label="Lộ trình">
            <div className="sec-head"><h2>Lộ trình của bạn</h2><Link to="/learn" className="link-btn">Xem hết</Link></div>
            <ol className="path">
              {pathWindow(path).map(({ situation: s, status, learned }) => (
                <li key={s.id} className={status}>
                  <Link to={`/learn/${s.id}`} aria-current={status === 'current' ? 'step' : undefined}>
                    <span className="path-node" aria-hidden="true">{s.emoji}{status === 'done' && <b><Icon name="check" size={14} /></b>}</span>
                    <span className="grow"><strong>{s.titleVi}</strong><span>{status === 'done' ? 'Đã học xong' : learned ? `${learned}/${s.count} câu` : `${s.count} câu`}</span></span>
                    <Icon name="chevron" />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-label="Học kiểu khác">
          <div className="sec-head"><h2>Đổi món</h2>{speakable > 0 && <span className="nd-sub">{speakable} câu đã nói được thật</span>}</div>
          <div className="more">
            {MORE.map(m => (
              <Link key={m.to} to={m.to} className={`tile tile-${m.tile} more-item`}>
                <span><strong>{m.name}</strong><span>{m.note}</span></span>
                <img src={`${base}${m.art}.webp`} width={76} height={76} alt="" loading="lazy" draggable={false} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
