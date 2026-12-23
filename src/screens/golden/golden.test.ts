import { describe, expect, it } from 'vitest'
import { DAY, HOUR, MAX_LEVEL, grade, newCard } from '../../core/srs'
import type { Card } from '../../core/types'
import { REVIEW_SESSION_CAP, formatLevelChange, getLevelMetas, sliceReviewQueue } from './goldenHelpers'

const make = (id: string, o: Partial<Card> = {}) => newCard({ id, en: id, vi: id, source: 'vocab', ...o }, 0)

describe('golden helpers', () => {
  it('caps a review session, lowest level first, and reports what is left', () => {
    const now = 100 * DAY
    const cards = Array.from({ length: 35 }, (_, i) => make(`c${i}`, { level: (i % 5) + 1, due: now - (35 - i) * HOUR }))
    const { batch, remaining, totalDue } = sliceReviewQueue(cards, now)
    expect([batch.length, remaining, totalDue]).toEqual([REVIEW_SESSION_CAP, 5, 35])
    expect(batch[0].level).toBe(1)
  })
  it('says how the level moved, using grade()', () => {
    const now = 5 * DAY
    const up = grade(make('a', { level: 2, due: now }), true, now)
    expect(formatLevelChange(2, up.level, up.due, now)).toBe('Cấp 2 lên 3, ôn lại sau 3 ngày')
    const down = grade(make('b', { level: 4, due: now }), false, now)
    expect(formatLevelChange(4, down.level, down.due, now)).toBe('Lùi từ cấp 4 về 2, ôn lại sau 1 ngày')
    expect(formatLevelChange(5, 5, now + 42 * DAY, now)).toBe('Giữ cấp 5, ôn lại sau 42 ngày')
  })
  it('describes every level', () => {
    const m = getLevelMetas()
    expect(m).toHaveLength(MAX_LEVEL)
    expect(m.map(l => l.waitLabel).slice(0, 4)).toEqual(['4 giờ', '1 ngày', '3 ngày', '7 ngày'])
  })
})
