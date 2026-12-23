import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito/wght.css'
import './index.css'
import './ui/ui.css'
import './ui/screens.css'
import App from './App.tsx'
import { startAutoSync } from './core/cloud'
import { initMusic } from './core/music'
import { startUpdates } from './core/update'

startAutoSync()
initMusic()
startUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
