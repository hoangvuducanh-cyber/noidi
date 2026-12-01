import { describe, expect, it } from 'vitest'
import { DAY, HOUR, LEVEL_WAIT, MAX_LEVEL, grade, newCard } from '../../core/srs'
import type { Card } from '../../core/types'
import {
  REVIEW_SESSION_CAP,
  computeBarHeights,
  filterCardsByKind,
  formatLevelChange,
  formatNextGoldenLine,
  getCountsPair,
  getGoldenState,
  getLevelMetas,
  sliceReviewQueue,
} from './goldenHelpers'

function makeCard(id: string, overrides: Partial<Card> = {}): Card {
  return newCard(
    {
      id,
      en: `term-${id}`,
      vi: `nghĩa-${id}`,
      source: 'vocab',
      ...overrides,
    },
    0,
  )
}

describe('golden helpers', () => {
  it('filters cards by kind: all, word, and sentence (including missing kind)', () => {
    const cards = [
      makeCard('w1', { kind: 'word' }),
      makeCard('s1', { kind: 'sentence' }),
      makeCard('s2', { kind: undefined }),
    ]
    expect(filterCardsByKind(cards, 'all').map(c => c.id)).toEqual(['w1', 's1', 's2'])
    expect(filterCardsByKind(cards, 'word').map(c => c.id)).toEqual(['w1'])
    expect(filterCardsByKind(cards, 'sentence').map(c => c.id)).toEqual(['s1', 's2'])
  })

  it('computes GoldenCard state: due > upcoming > empty', () => {
    const now = 10 * HOUR
    const newOnly = [makeCard('n1', { level: 0, due: 0 })]
    expect(getGoldenState(newOnly, now)).toEqual({ status: 'empty' })

    const upcoming = [
      makeCard('u1', { level: 2, due: now + 3 * HOUR }),
      makeCard('u2', { level: 1, due: now + 3.5 * HOUR }),
      makeCard('u3', { level: 3, due: now + 10 * HOUR }),
    ]
    expect(getGoldenState(upcoming, now)).toEqual({
      status: 'upcoming',
      at: now + 3 * HOUR,
      count: 2,
      waitText: '3 giờ',
    })
    expect(formatNextGoldenLine(now + 3 * HOUR, 2, now)).toBe(
      'Thời điểm vàng tiếp theo: 3 giờ nữa · 2 thẻ',
    )
    expect(formatNextGoldenLine(now + 10_000, 1, now)).toBe(
      'Thời điểm vàng tiếp theo: ngay bây giờ · 1 thẻ',
    )

    const mixed = [...upcoming, makeCard('d1', { level: 1, due: now - 1000 })]
    expect(getGoldenState(mixed, now)).toEqual({ status: 'due', count: 1 })
  })

  it('caps review session at 30 urgent cards and reports remaining count', () => {
    const now = 100 * DAY
    const cards: Card[] = Array.from({ length: 35 }, (_, i) =>
      makeCard(`c${i}`, {
        level: (i % 5) + 1,
        due: now - (35 - i) * HOUR,
      }),
    )
    const { batch, remaining, totalDue } = sliceReviewQueue(cards, now)
    expect(REVIEW_SESSION_CAP).toBe(30)
    expect(totalDue).toBe(35)
    expect(batch).toHaveLength(30)
    expect(remaining).toBe(5)
    // Most urgent first: lowest level first
    expect(batch[0].level).toBe(1)
    expect(batch[batch.length - 1].level).toBeGreaterThanOrEqual(batch[0].level)
  })

  it('formats level-change pills accurately using grade() output', () => {
    const now = 5 * DAY
    const c2 = makeCard('c2', { level: 2, due: now - HOUR })
    const up = grade(c2, true, now)
    expect(formatLevelChange(c2.level, up.level, up.due, now)).toBe(
      'Cấp 2 → 3 · ôn lại sau 3 ngày',
    )

    const c4 = makeCard('c4', { level: 4, due: now - HOUR })
    const down = grade(c4, false, now)
    expect(formatLevelChange(c4.level, down.level, down.due, now)).toBe(
      'Cấp 4 → 2 · ôn lại sau 1 ngày',
    )
  })

  it('derives all 5 level descriptions and wait labels from LEVEL_WAIT', () => {
    const metas = getLevelMetas()
    expect(metas).toHaveLength(MAX_LEVEL)
    expect(metas.map(m => m.waitMs)).toEqual(LEVEL_WAIT)
    expect(metas.map(m => m.waitLabel)).toEqual(['4 giờ', '1 ngày', '3 ngày', '7 ngày', '21 ngày+'])
  })

  it('computes before-vs-after level counts, deltas, and proportional bar heights', () => {
    const before = [
      makeCard('a', { level: 2 }),
      makeCard('b', { level: 2 }),
      makeCard('c', { level: 4 }),
    ]
    const after = [
      makeCard('a', { level: 3 }),
      makeCard('b', { level: 3 }),
      makeCard('c', { level: 2 }),
    ]
    const { counts, previousCounts } = getCountsPair(after, before)
    expect(previousCounts).toEqual([0, 2, 0, 1, 0])
    expect(counts).toEqual([0, 1, 2, 0, 0])

    const heights = computeBarHeights(counts, previousCounts)
    expect(heights.max).toBe(2)
    expect(heights.deltas).toEqual([0, -1, 2, -1, 0])
    expect(heights.currentPct[2]).toBe(100)
    expect(heights.currentPct[0]).toBe(8)
  })
})
