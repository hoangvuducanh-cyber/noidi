import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/vietnamese-600.css'
import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/baloo-2/vietnamese-700.css'
import '@fontsource/baloo-2/latin-800.css'
import '@fontsource/baloo-2/vietnamese-800.css'
import '@fontsource/quicksand/latin-500.css'
import '@fontsource/quicksand/vietnamese-500.css'
import '@fontsource/quicksand/latin-600.css'
import '@fontsource/quicksand/vietnamese-600.css'
import '@fontsource/quicksand/latin-700.css'
import '@fontsource/quicksand/vietnamese-700.css'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'
import { startAutoSync } from './core/cloud'

startAutoSync()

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
