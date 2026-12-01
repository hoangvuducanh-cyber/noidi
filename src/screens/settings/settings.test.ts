import { describe, expect, it } from 'vitest'
import {
  formatSyncTime,
  isIOSDevice,
  parseBackupPreview,
  validateAuthForm,
} from './helpers'

describe('settings helpers', () => {
  it('formats sync timestamp as 24h HH:mm', () => {
    const dt = new Date(2026, 11, 1, 7, 5, 0)
    expect(formatSyncTime(dt.getTime())).toBe('07:05')
    const pm = new Date(2026, 11, 1, 21, 38, 0)
    expect(formatSyncTime(pm.getTime())).toBe('21:38')
  })

  it('detects iPhone and iPadOS devices accurately', () => {
    expect(
      isIOSDevice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15',
        'iPhone',
        5,
      ),
    ).toBe(true)
    expect(isIOSDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5)).toBe(true)
    expect(isIOSDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0)).toBe(false)
    expect(isIOSDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 'Linux armv8l', 5)).toBe(false)
  })

  it('validates sign-in and sign-up form inputs in Vietnamese', () => {
    expect(validateAuthForm('signin', '', '123456')).toMatch(/email/i)
    expect(validateAuthForm('signin', 'not-an-email', '123456')).toMatch(/định dạng/i)
    expect(validateAuthForm('signin', 'a@b.com', '')).toMatch(/mật khẩu/i)
    expect(validateAuthForm('signup', 'a@b.com', '123')).toMatch(/6 ký tự/i)
    expect(validateAuthForm('signin', 'a@b.com', '123')).toBeNull()
    expect(validateAuthForm('signup', 'a@b.com', '123456')).toBeNull()
  })

  it('parses valid backups and rejects malformed ones', () => {
    const valid = JSON.stringify({ v: 1, cards: [{ id: '1' }, { id: '2' }], stats: [{ day: '2026-12-01' }] })
    expect(parseBackupPreview(valid)).toEqual({ cardCount: 2, statCount: 1 })
    expect(() => parseBackupPreview('not json')).toThrow(/JSON/i)
    expect(() => parseBackupPreview(JSON.stringify({ v: 2, cards: [] }))).toThrow(/không hợp lệ/i)
    expect(() => parseBackupPreview(JSON.stringify({ v: 1, cards: 'bad' }))).toThrow(/không hợp lệ/i)
  })
})
