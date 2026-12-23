import { useEffect, useRef } from 'react'

/**
 * Catch the phone's back swipe inside a session: the first "back" opens the leave dialog instead of losing the lesson.
 * Works by keeping one extra history entry on top while active.
 */
export function useBlocker(active: boolean, onBack: () => void) {
  const cb = useRef(onBack)
  useEffect(() => { cb.current = onBack }, [onBack])
  useEffect(() => {
    if (!active) return
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation() // same page, so the router has nothing to do
      history.pushState({ ...history.state, guard: true }, '', location.href)
      cb.current()
    }
    if (!(history.state as { guard?: boolean } | null)?.guard) history.pushState({ ...history.state, guard: true }, '', location.href)
    window.addEventListener('popstate', onPop, true)
    return () => window.removeEventListener('popstate', onPop, true)
  }, [active])
}
