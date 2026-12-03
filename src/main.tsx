import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito/wght.css'
import './index.css'
import './motion.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'
import { startAutoSync } from './core/cloud'
import { initMusic } from './core/music'

startAutoSync()
initMusic()

// iOS home-screen apps resume instead of reloading, so check for a new version on every resume and reload into it.
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    setInterval(check, 30 * 60_000)
  },
  onNeedRefresh() { updateSW(true) },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
