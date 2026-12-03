import { describe, expect, it } from 'vitest'
import { HOUR, newCard } from '../../core/srs'
import type { Card, DayStat, SituationMeta } from '../../core/types'
import {
  buildLearningPath,
  claimDailySealConfetti,
  formatSealDate,
  getDailyChecklist,
  getTimeGreeting,
  orderSituationsForPath,
  pickContinueAction,
  pickHeroVariant,
} from './homeHelpers'
import { cardFallbackEmoji, getUpcomingCards } from '../review/reviewHelpers'
import { loadLibraryTab, saveLibraryTab } from '../library/libraryHelpers'

function makeSit(id: string, category: string, count = 10): SituationMeta {
  return {
    id,
    title: `Title ${id}`,
    titleVi: `Tiêu đề ${id}`,
    emoji: '💬',
    level: 'A2',
    category,
    count,
  }
}

function makeCard(id: string, overrides: Partial<Card> = {}): Card {
  return newCard(
    {
      id,
      en: `Hello ${id}`,
      vi: `Xin chào ${id}`,
      source: 'lesson',
      ...overrides,
    },
    0,
  )
}

function makeMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
  }
}

describe('home helpers', () => {
  it('picks hero scene variant by category', () => {
    expect(pickHeroVariant('travel')).toBe('airport')
    expect(pickHeroVariant('shopping')).toBe('market')
    expect(pickHeroVariant('work')).toBe('bookshop')
    expect(pickHeroVariant('interview')).toBe('bookshop')
    expect(pickHeroVariant('food')).toBe('cafe')
    expect(pickHeroVariant(undefined)).toBe('cafe')
  })

  it('picks continue action for vocab-first, in-progress lesson, or library fallback', () => {
    const sit = makeSit('cafe-order', 'food')
    expect(pickContinueAction(sit, 6, 0).to).toBe('/vocab/cafe-order/learn')
    expect(pickContinueAction(sit, 6, 2).to).toBe('/learn/cafe-order')
    expect(pickContinueAction(sit, 0, 0).to).toBe('/learn/cafe-order')
    expect(pickContinueAction(undefined, 0, 0).to).toBe('/library')
  })

  it('computes daily checklist status accurately', () => {
    const emptyStat: DayStat = { day: '2026-12-01', xp: 0, learned: 0, reviewed: 0, spoken: 0, minutes: 0 }
    expect(getDailyChecklist(3, emptyStat)).toEqual({
      review: false,
      lesson: false,
      speak: false,
      doneCount: 0,
      allDone: false,
    })

    // No due cards counts review step as done
    expect(getDailyChecklist(0, emptyStat).review).toBe(true)

    // Reviewed today counts even if more due cards remain
    const doneStat: DayStat = { day: '2026-12-01', xp: 40, learned: 2, reviewed: 5, spoken: 1, minutes: 8 }
    expect(getDailyChecklist(2, doneStat)).toEqual({
      review: true,
      lesson: true,
      speak: true,
      doneCount: 3,
      allDone: true,
    })
  })

  it('formats postcard seal date and fires daily confetti once per day', () => {
    expect(formatSealDate('2026-12-01')).toBe('01·12·2026')
    const mem = makeMemoryStorage()
    expect(claimDailySealConfetti('2026-12-01', mem)).toBe(true)
    expect(claimDailySealConfetti('2026-12-01', mem)).toBe(false)
    expect(claimDailySealConfetti('2026-12-02', mem)).toBe(true)
  })

  it('orders preferred categories first and builds Manae learning path capped at 8 cards', () => {
    const sits = Array.from({ length: 12 }, (_, i) =>
      makeSit(`s${i + 1}`, i % 3 === 0 ? 'travel' : 'food', 2),
    )
    const ordered = orderSituationsForPath(sits, ['travel'])
    expect(ordered.slice(0, 4).every(s => s.category === 'travel')).toBe(true)
    expect(ordered[4].category).toBe('food')

    // Mark first situation (s1) completed
    const cards = [
      makeCard('s1-1', { situationId: 's1', level: 2 }),
      makeCard('s1-2', { situationId: 's1', level: 1 }),
    ]
    const path = buildLearningPath(sits, cards, ['travel'], 8)
    expect(path.completedTotal).toBe(1)
    expect(path.totalSituations).toBe(12)
    expect(path.nodes).toHaveLength(8)
    expect(path.nodes.map(n => n.status)).toEqual([
      'completed',
      'current',
      'upcoming',
      'upcoming',
      'locked',
      'locked',
      'locked',
      'locked',
    ])
    expect(path.nodes[0].situation.id).toBe('s1')
    expect(path.nodes[1].situation.id).toBe('s4')
  })

  it('slides the 8-card learning path window when many lessons are completed', () => {
    const sits = Array.from({ length: 12 }, (_, i) => makeSit(`s${i + 1}`, 'daily', 1))
    const cards = sits.slice(0, 5).map(s => makeCard(`${s.id}-1`, { situationId: s.id, level: 2 }))
    const path = buildLearningPath(sits, cards, [], 8)
    expect(path.nodes).toHaveLength(8)
    expect(path.nodes.some(n => n.status === 'current' && n.situation.id === 's6')).toBe(true)
    expect(path.nodes[0].situation.id).toBe('s4')
  })
})

describe('review and library helpers', () => {
  it('returns up to 10 soonest upcoming cards excluding due and new cards', () => {
    const now = 10 * HOUR
    const cards = [
      makeCard('new', { level: 0, due: now + HOUR }),
      makeCard('due', { level: 1, due: now - 1000 }),
      ...Array.from({ length: 12 }, (_, i) =>
        makeCard(`u${i}`, { level: 2, due: now + (12 - i) * HOUR }),
      ),
    ]
    const upcoming = getUpcomingCards(cards, now, 10)
    expect(upcoming).toHaveLength(10)
    expect(upcoming[0].id).toBe('u11')
    expect(upcoming[9].id).toBe('u2')
  })

  it('resolves fallback emojis for word and sentence cards', () => {
    expect(cardFallbackEmoji(makeCard('a', { emoji: '☕' }))).toBe('☕')
    expect(cardFallbackEmoji(makeCard('b', { kind: 'word' }))).toBe('📝')
    expect(cardFallbackEmoji(makeCard('c', { kind: 'sentence' }))).toBe('💬')
  })

  it('persists and restores library tab safely', () => {
    const mem = makeMemoryStorage()
    expect(loadLibraryTab(mem)).toBe('vocab')
    saveLibraryTab('listen', mem)
    expect(loadLibraryTab(mem)).toBe('listen')
    saveLibraryTab('read', mem)
    expect(loadLibraryTab(mem)).toBe('read')
    mem.setItem('noidi.library.tab', 'invalid')
    expect(loadLibraryTab(mem)).toBe('vocab')
  })

  it('picks Vietnamese time greeting by hour', () => {
    expect(getTimeGreeting(8)).toBe('CHÀO BUỔI SÁNG')
    expect(getTimeGreeting(14)).toBe('CHÀO BUỔI CHIỀU')
    expect(getTimeGreeting(21)).toBe('CHÀO BUỔI TỐI')
  })
})
