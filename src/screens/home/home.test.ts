import { describe, expect, it } from 'vitest'
import { HOUR, newCard } from '../../core/srs'
import type { Card, DayStat, SituationMeta } from '../../core/types'
import { loadLibraryTab, saveLibraryTab } from '../library/libraryHelpers'
import { cardFallbackEmoji, getUpcomingCards } from '../review/reviewHelpers'
import { claimToday, dailyChecklist, dayPart, learnedSentences, learningPath, pathWindow } from './homeHelpers'

const sit = (id: string, category: string, count = 2): SituationMeta => ({ id, title: id, titleVi: id, emoji: '💬', level: 'A2', category, count })
const card = (id: string, o: Partial<Card> = {}): Card => newCard({ id, en: id, vi: id, source: 'lesson', ...o }, 0)
const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('home helpers', () => {
  it('knows the part of the day', () => expect([3, 5, 11, 12, 17, 18, 23].map(dayPart)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']))

  it('ticks the three daily jobs', () => {
    const none: DayStat = { day: 'd', xp: 0, learned: 0, reviewed: 0, spoken: 0, minutes: 0 }
    expect(dailyChecklist(3, none)).toEqual({ review: false, lesson: false, speak: false, done: 0 })
    expect(dailyChecklist(0, undefined).review).toBe(true)
    expect(dailyChecklist(2, { ...none, learned: 1, reviewed: 5, spoken: 1 }).done).toBe(3)
  })

  it('does not count words as learned sentences', () => {
    const cards = [card('a', { situationId: 's1', level: 1 }), card('w', { situationId: 's1', level: 3, kind: 'word' }), card('b', { situationId: 's1' })]
    expect(learnedSentences(cards).get('s1')).toBe(1)
  })

  it('puts finished situations first, then the started one, then chosen topics', () => {
    const sits = [sit('s1', 'food'), sit('s2', 'food'), sit('s3', 'travel'), sit('s4', 'travel')]
    const done = [card('a', { situationId: 's1', level: 1 }), card('b', { situationId: 's1', level: 2 })]
    const ids = (cards: Card[], pref: string[]) => learningPath(sits, cards, pref).map(n => `${n.situation.id}:${n.status}`)
    expect(ids(done, ['travel'])).toEqual(['s1:done', 's3:current', 's4:next', 's2:next'])
    expect(ids([...done, card('c', { situationId: 's2', level: 1 })], ['travel'])).toEqual(['s1:done', 's2:current', 's3:next', 's4:next'])
    expect(ids(sits.flatMap(s => [card(s.id + 1, { situationId: s.id, level: 1 }), card(s.id + 2, { situationId: s.id, level: 1 })]), [])).toEqual(['s1:done', 's2:done', 's3:done', 's4:done'])
  })

  it('shows one finished stop before the current one', () => {
    const sits = Array.from({ length: 9 }, (_, i) => sit(`s${i}`, 'food', 1))
    const cards = [0, 1, 2].map(i => card(`c${i}`, { situationId: `s${i}`, level: 1 }))
    expect(pathWindow(learningPath(sits, cards, [])).map(n => n.situation.id)).toEqual(['s2', 's3', 's4', 's5', 's6'])
  })

  it('celebrates once a day', () => {
    const m = memory()
    expect([claimToday('d1', m), claimToday('d1', m), claimToday('d2', m)]).toEqual([true, false, true])
  })
})

describe('review and library helpers', () => {
  it('lists the soonest upcoming cards, not due or new ones', () => {
    const now = 10 * HOUR
    const list = getUpcomingCards([card('new', { due: now + HOUR }), card('due', { level: 1, due: now - 1 }), card('b', { level: 1, due: now + 2 * HOUR }), card('a', { level: 1, due: now + HOUR })], now, 5)
    expect(list.map(c => c.id)).toEqual(['a', 'b'])
  })
  it('falls back to an emoji per kind', () => expect([card('a', { emoji: '☕' }), card('b', { kind: 'word' }), card('c')].map(cardFallbackEmoji)).toEqual(['☕', '📝', '💬']))
  it('remembers the library tab and ignores junk', () => {
    const m = memory()
    expect(loadLibraryTab(m)).toBe('vocab')
    saveLibraryTab('read', m)
    expect(loadLibraryTab(m)).toBe('read')
    m.setItem('noidi.library.tab', 'x')
    expect(loadLibraryTab(m)).toBe('vocab')
  })
})
