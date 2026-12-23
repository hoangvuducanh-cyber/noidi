/** Pure helpers for the Settings screen. */

/** New sentences a day (and twice as many words). */
export const PACES = [
  { value: 3, name: 'Nhẹ nhàng', minutes: 5 },
  { value: 5, name: 'Vừa sức', minutes: 10 },
  { value: 8, name: 'Chăm chỉ', minutes: 15 },
  { value: 10, name: 'Bế quan tu luyện', minutes: 20 },
] as const

declare const __BUILD_TIME__: string
export const BUILD_DATE = typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : 'dev'

/** Format a Unix timestamp (ms) into local 24h "HH:mm". */
export function formatSyncTime(at: number): string {
  const d = new Date(at)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** Detect iPhone / iPod / iPad (including iPadOS reporting MacIntel with touch). */
export function isIOSDevice(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  platform = typeof navigator !== 'undefined' ? navigator.platform : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
): boolean {
  if (/iPhone|iPod|iPad/i.test(userAgent)) return true
  if (platform === 'MacIntel' && maxTouchPoints > 1) return true
  return false
}

/** Read sound effects enabled flag from localStorage ('sfx' === 'off' means muted). */
export function readSfxEnabled(): boolean {
  try {
    return localStorage.getItem('sfx') !== 'off'
  } catch {
    return true
  }
}

/** Client-side check before calling cloud auth; returns Vietnamese error or null. */
export function validateAuthForm(
  mode: 'signin' | 'signup',
  email: string,
  password: string,
): string | null {
  const trimmed = email.trim()
  if (!trimmed) return 'Bạn nhập email trước nhé'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Email chưa đúng định dạng'
  if (!password) return 'Bạn nhập mật khẩu nữa nhé'
  if (mode === 'signup' && password.length < 6) return 'Mật khẩu cần ít nhất 6 ký tự'
  return null
}

export interface BackupPreview {
  cardCount: number
  statCount: number
}

/** Validate a backup JSON string and return summary counts for confirmation UI. */
export function parseBackupPreview(json: string): BackupPreview {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('File backup không đúng định dạng JSON')
  }
  const d = parsed as { v?: unknown; cards?: unknown; stats?: unknown } | null
  if (!d || d.v !== 1 || !Array.isArray(d.cards)) {
    throw new Error('File backup không hợp lệ')
  }
  const statCount = Array.isArray(d.stats) ? d.stats.length : 0
  return { cardCount: d.cards.length, statCount }
}

/** Save text as a file on the device. */
export function downloadFile(content: string, filename: string, type = 'application/json') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
