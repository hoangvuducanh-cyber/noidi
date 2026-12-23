/**
 * iOS only lets a page make sound after a real activation event. `pointerdown` is NOT one for touch
 * (touchend / click are), so keep trying on every gesture until `attempt` reports success.
 */
export function onFirstGesture(attempt: () => boolean | Promise<boolean>) {
  if (typeof document === 'undefined') return
  const events = ['touchend', 'click', 'keydown'] as const
  const stop = () => events.forEach(e => document.removeEventListener(e, run, true))
  let busy = false
  async function run() {
    if (busy) return
    busy = true
    try { if (await attempt()) stop() } catch { /* try again on the next gesture */ } finally { busy = false }
  }
  events.forEach(e => document.addEventListener(e, run, true))
}
