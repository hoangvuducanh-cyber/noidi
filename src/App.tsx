import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Today from './screens/Today'
import Learn from './screens/Learn'
import Listen from './screens/Listen'
import Talk from './screens/Talk'
import Notebook from './screens/Notebook'
import Vocab from './screens/Vocab'
import Settings from './screens/Settings'

const TABS = [
  { to: '/', ico: '☀️', label: 'Hôm nay' },
  { to: '/vocab', ico: '🧠', label: 'Từ vựng' },
  { to: '/learn', ico: '💬', label: 'Câu' },
  { to: '/listen', ico: '🎧', label: 'Nghe' },
  { to: '/talk', ico: '🎙️', label: 'Nói' },
]

function TabBar() {
  // Hide the tab bar inside focused sessions (lesson, review, video, chat).
  const { pathname } = useLocation()
  if (pathname.split('/').filter(Boolean).length > 1) return null
  return (
    <nav className="tabbar">
      {TABS.map(t => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'}>
          <span className="ico" aria-hidden>{t.ico}</span>{t.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/vocab/*" element={<Vocab />} />
        <Route path="/learn/*" element={<Learn />} />
        <Route path="/listen/*" element={<Listen />} />
        <Route path="/talk/*" element={<Talk />} />
        <Route path="/notebook/*" element={<Notebook />} />
        <Route path="/settings/*" element={<Settings />} />
      </Routes>
      <TabBar />
    </HashRouter>
  )
}
