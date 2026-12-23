import { useLiveQuery } from 'dexie-react-hooks'
import { Component, Suspense, lazy, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { db, getSettings } from './core/db'
import { mascotSrc } from './core/Mascot'
import { stopSpeaking } from './core/speech'
import { dueQueue } from './core/srs'
import { setUpdateSafe } from './core/update'
import { loadLibraryTab } from './screens/library/libraryHelpers'
import Today from './screens/Today'

const Library = lazy(() => import('./screens/Library'))
const ReviewHub = lazy(() => import('./screens/review/ReviewHub'))
const Games = lazy(() => import('./screens/games/Games'))
const LessonSession = lazy(() => import('./screens/learn/LessonSession'))
const ReviewSession = lazy(() => import('./screens/learn/ReviewSession'))
const VocabTopic = lazy(() => import('./screens/vocab/VocabTopic'))
const VocabSession = lazy(() => import('./screens/vocab/VocabSession'))
const VideoPlayer = lazy(() => import('./screens/listen/VideoPlayer'))
const ArticleReader = lazy(() => import('./screens/read/ArticleReader'))
const TalkHome = lazy(() => import('./screens/talk/TalkHome'))
const RoleplaySession = lazy(() => import('./screens/talk/RoleplaySession'))
const Notebook = lazy(() => import('./screens/Notebook'))
const Settings = lazy(() => import('./screens/Settings'))

// `match` = first path segments that light the item up.
const DOCK = [
  { to: '/', ico: 'home', label: 'Hôm nay', match: [''] },
  { to: '/review', ico: 'review', label: 'Ôn vàng', match: ['review'] },
  { to: '/talk', ico: 'mic', label: 'Nói', match: ['talk'], mic: true },
  { to: '/library', ico: 'library', label: 'Thư viện', match: ['library', 'vocab', 'learn', 'listen', 'read'] },
  { to: '/notebook', ico: 'notebook', label: 'Sổ tay', match: ['notebook'] },
]

/** Tab screens: the dock shows, and an app update may reload the page without losing anything. */
const isHub = (pathname: string) => {
  const parts = pathname.split('/').filter(Boolean)
  return parts.length < 2 && parts[0] !== 'settings'
}

function Dock() {
  const { pathname } = useLocation()
  const due = useLiveQuery(async () => dueQueue(await db.cards.toArray()).length, [], 0)
  const onboarded = useLiveQuery(async () => (await getSettings()).onboarded, [], false)
  if (!onboarded || !isHub(pathname)) return null
  const here = pathname.split('/')[1] ?? ''
  return (
    <nav className="dock" aria-label="Điều hướng chính">
      {DOCK.map(t => {
        const active = t.match.includes(here)
        return (
          <Link key={t.to} to={t.to} className={`${active ? 'active' : ''}${t.mic ? ' mic' : ''}`} aria-current={active ? 'page' : undefined}
            aria-label={t.to === '/review' && due > 0 ? `${t.label}, ${due} thẻ đến hạn` : t.label}>
            <span className="ico" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}icons/${t.ico}.webp`} alt="" draggable={false} /></span>
            {!t.mic && <span aria-hidden="true">{t.label}</span>}
            {t.to === '/review' && due > 0 && <span className="badge" aria-hidden="true">{due > 99 ? '99+' : due}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

const scrolls = new Map<string, number>()
/** Things that happen on every screen change. */
function RouteEffects() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const y = isHub(pathname) ? scrolls.get(pathname) ?? 0 : 0
    window.scrollTo(0, y)
    const raf = y ? requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y))) : 0
    const onScroll = () => scrolls.set(pathname, window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll) }
  }, [pathname])
  useEffect(() => {
    setUpdateSafe(isHub(pathname))
    return () => stopSpeaking() // runs before the next screen starts its own audio
  }, [pathname])
  return null
}

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="ob">
        <div className="ob-body">
          <img src={mascotSrc('cat-cry')} width={180} height={180} alt="" />
          <h1>Màn này vừa bị lỗi</h1>
          <p>Dữ liệu học của bạn vẫn còn nguyên. Tải lại app là dùng tiếp được.</p>
        </div>
        <div className="ob-foot"><button type="button" className="btn primary block" onClick={() => { location.hash = '#/'; location.reload() }}>Tải lại app</button></div>
      </main>
    )
  }
}

export default function App() {
  return (
    <HashRouter>
      <RouteEffects />
      <Guard>
        <Suspense fallback={<div className="route-wait" aria-label="Đang mở" />}>
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/library" element={<Navigate to={`/${loadLibraryTab()}`} replace />} />
            <Route path="/vocab" element={<Library tab="vocab" />} />
            <Route path="/learn" element={<Library tab="learn" />} />
            <Route path="/listen" element={<Library tab="listen" />} />
            <Route path="/read" element={<Library tab="read" />} />
            <Route path="/vocab/:situationId" element={<VocabTopic />} />
            <Route path="/vocab/:situationId/learn" element={<VocabSession />} />
            <Route path="/learn/review" element={<ReviewSession />} />
            <Route path="/learn/:id" element={<LessonSession />} />
            <Route path="/listen/:id" element={<VideoPlayer />} />
            <Route path="/read/:id" element={<ArticleReader />} />
            <Route path="/review" element={<ReviewHub />} />
            <Route path="/review/game/*" element={<Games />} />
            <Route path="/talk" element={<TalkHome />} />
            <Route path="/talk/:situationId" element={<RoleplaySession />} />
            <Route path="/notebook" element={<Notebook />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Guard>
      <Dock />
    </HashRouter>
  )
}
