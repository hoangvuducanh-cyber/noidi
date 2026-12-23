import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'

/** Bottom sheet. Rendered on <body> so no animated parent can trap it; closes on backdrop tap and Escape. */
export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    document.documentElement.classList.add('locked')
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.classList.remove('locked'); before?.focus?.({ preventScroll: true }) }
  }, [])
  return createPortal(
    <div className="sheet-back" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={box}>
        <div className="sheet-head"><h2 id={id}>{title}</h2><button type="button" className="icon-btn sm" aria-label="Đóng" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </div>, document.body)
}
