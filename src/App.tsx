import { useLiveQuery } from 'dexie-react-hooks'
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { db } from './core/db'
import { dueQueue } from './core/srs'
import Today from './screens/Today'
import Learn from './screens/Learn'
import Listen from './screens/Listen'
import Talk from './screens/Talk'
import Notebook from './screens/Notebook'
import Vocab from './screens/Vocab'
import Settings from './screens/Settings'
import Review from './screens/Review'
import Library from './screens/Library'
import Read from './screens/Read'

// `match` = first path segments that light the item up.
const DOCK = [
  { to: '/', ico: 'home', label: 'Hôm nay', match: [''] },
  { to: '/review', ico: 'review', label: 'Ôn vàng', match: ['review'] },
  { to: '/talk', ico: 'mic', label: 'Nói', match: ['talk'], mic: true },
  { to: '/library', ico: 'library', label: 'Thư viện', match: ['library', 'vocab', 'learn', 'listen', 'read'] },
  { to: '/notebook', ico: 'notebook', label: 'Sổ tay', match: ['notebook'] },
]

function Dock() {
  const { pathname } = useLocation()
  const parts = pathname.split('/').filter(Boolean)
  const due = useLiveQuery(async () => dueQueue(await db.cards.toArray()).length, [], 0)
  // Hidden inside focused sessions (lesson, review session, video, chat, settings).
  if (parts.length > 1 || parts[0] === 'settings') return null
  return (
    <nav className="dock" aria-label="Điều hướng chính">
      {DOCK.map(t => {
        const active = t.match.includes(parts[0] ?? '')
        const size = t.mic ? 28 : 24
        return (
          <Link key={t.to} to={t.to} className={`${active ? 'active' : ''} ${t.mic ? 'mic' : ''}`} aria-current={active ? 'page' : undefined} aria-label={t.label}>
            <span className="ico" aria-hidden>
              <img src={`${import.meta.env.BASE_URL}icons/${t.ico}.png`} alt="" width={size} height={size} draggable={false} />
            </span>
            {!t.mic && t.label}
            {t.to === '/review' && due > 0 && <span className="badge">{due > 99 ? '99+' : due}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/review/*" element={<Review />} />
        <Route path="/library" element={<Library />} />
        <Route path="/vocab/*" element={<Vocab />} />
        <Route path="/learn/*" element={<Learn />} />
        <Route path="/listen/*" element={<Listen />} />
        <Route path="/read/*" element={<Read />} />
        <Route path="/talk/*" element={<Talk />} />
        <Route path="/notebook/*" element={<Notebook />} />
        <Route path="/settings/*" element={<Settings />} />
      </Routes>
      <Dock />
    </HashRouter>
  )
}
