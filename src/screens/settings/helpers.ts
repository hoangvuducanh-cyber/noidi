/** Pure helpers for the Settings screen. */

export const NEW_PER_DAY_OPTIONS = [3, 5, 8, 10] as const
export const MINUTES_PER_DAY_OPTIONS = [5, 10, 15, 20] as const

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
  if (!trimmed) return 'Nhập email của mày trước đã nhé'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Email chưa đúng định dạng'
  if (!password) return 'Nhập mật khẩu nữa nha'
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

/** Trigger browser download of a JSON string. */
export function downloadJson(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
