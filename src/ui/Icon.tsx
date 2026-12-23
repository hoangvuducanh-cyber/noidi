/** Line icons for controls (play sound, close, back…). Stickers and PNG icons are for content, these are for actions. */
import type { ReactNode } from 'react'

const P: Record<string, ReactNode> = {
  speaker: <><path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z" fill="currentColor" /><path d="M15.6 9a4.2 4.2 0 0 1 0 6M18.2 6.4a7.9 7.9 0 0 1 0 11.2" /></>,
  slow: <><path d="M4.5 15.5a6.5 6.5 0 0 1 13 0z" fill="currentColor" /><path d="M17.5 13.6c.3-2 1-2.9 2-2.9s1.6.8 1.6 1.8c0 1.8-1.6 3-3.8 3M7 15.8v2.4M14.6 15.8v2.4" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M19 12H5.5M11 6l-6 6 6 6" />,
  next: <path d="M5 12h13.5M13 6l6 6-6 6" />,
  chevron: <path d="M9.5 6l6 6-6 6" />,
  check: <path d="M5 12.8l4.6 4.6L19.2 7" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor" stroke="none" />,
  keyboard: <><rect x="2.8" y="6" width="18.4" height="12" rx="3" /><path d="M6.8 10h.01M10.3 10h.01M13.7 10h.01M17.2 10h.01M8 14h8" /></>,
  bulb: <path d="M9.4 18h5.2M10.4 21h3.2M12 3a6.2 6.2 0 0 0-3.7 11.2c.7.5 1.1 1.2 1.1 2V16h5.2v.2c0-.8.4-1.5 1.1-2A6.2 6.2 0 0 0 12 3z" />,
  quiet: <><path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z" fill="currentColor" /><path d="M16 9.6l4.8 4.8M20.8 9.6L16 14.4" /></>,
  up: <path d="M12 19V5.5M6 11l6-6 6 6" />,
  down: <path d="M12 5v13.5M6 13l6 6 6-6" />,
  repeat: <path d="M4 11a7 7 0 0 1 12-4.4L19 9M19 4.5V9h-4.5M20 13a7 7 0 0 1-12 4.4L5 15M5 19.5V15h4.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={3.4} />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  play: <path d="M8 5.2v13.6L19 12z" fill="currentColor" />,
  eye: <><path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  search: <><circle cx="11" cy="11" r="6.2" /><path d="M15.8 15.8L20 20" /></>,
  user: <><circle cx="12" cy="8.2" r="3.7" /><path d="M4.8 19.6c1-3.5 3.8-5.2 7.2-5.2s6.2 1.7 7.2 5.2" /></>,
}
export type IconName = keyof typeof P

export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{P[name]}</svg>
  )
}
