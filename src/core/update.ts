/**
 * App updates. The service worker activates a new version by itself; the page then has to reload to run it.
 * Never reload in the middle of a lesson: wait until the learner is back on a tab screen.
 */
let pending = false
let safeNow = true

function reloadIfSafe() {
  if (pending && safeNow) { pending = false; location.reload() }
}

/** Called on every route change: `safe` = nothing on screen would be lost by a reload. */
export function setUpdateSafe(safe: boolean) { safeNow = safe; reloadIfSafe() }

export function startUpdates() {
  // A chunk from the previous version is gone after an update: reload once to pick up the new files.
  window.addEventListener('vite:preloadError', e => {
    if (sessionStorage.getItem('chunk-reload')) return
    sessionStorage.setItem('chunk-reload', '1')
    e.preventDefault()
    location.reload()
  })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return } // first install, nothing to replace
    pending = true
    reloadIfSafe()
  })
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).then(reg => {
    const check = () => void reg.update().catch(() => {})
    // iOS home-screen apps resume instead of reloading, so look for a new version on every resume.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    setInterval(check, 30 * 60_000)
  }).catch(() => {})
}
