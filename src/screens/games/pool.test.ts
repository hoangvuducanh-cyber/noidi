import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../core/db'
import { DAY, HOUR, newCard } from '../../core/srs'
import { today } from '../../core/text'
import type { Card, Word } from '../../core/types'
import {
  MIN_GAME_WORDS,
  blankWordInSentence,
  buildGamePool,
  calcGameXp,
  extractLearnedTopicIds,
  finishGameSession,
  harborStars,
  pickWordChoices,
  recordGameAnswer,
} from './pool'
import { awardStamp, getCafeBest, getStamps, saveCafeBest } from './storage'

function makeWordCard(id: string, overrides: Partial<Card> = {}): Card {
  return newCard(
    {
      id,
      kind: 'word',
      en: id.replace(/^w-/, ''),
      vi: `nghĩa ${id}`,
      emoji: '☕',
      example: `Example with ${id.replace(/^w-/, '')}.`,
      exampleVi: `Ví dụ ${id}`,
      source: 'vocab',
      situationId: 'cafe-order',
      ...overrides,
    },
    0,
  )
}

function makeVocabWord(id: string, word = id.replace(/^w-/, '')): Word {
  return {
    id,
    word,
    ipa: '/test/',
    pos: 'n',
    vi: `nghĩa ${word}`,
    emoji: '🥤',
    example: `I need a ${word} right now.`,
    exampleVi: `Tôi cần ${word} ngay bây giờ.`,
  }
}

beforeEach(async () => {
  await Promise.all([db.cards.clear(), db.stats.clear(), db.kv.clear(), db.tomb.clear()])
})

describe('game word pool ordering', () => {
  const now = 100 * DAY

  it('café pool prioritizes level 1-2 & due/overdue first, then other learned, then unlearned topic words', () => {
    const cards: Card[] = [
      makeWordCard('w-lv4-ok', { level: 4, due: now + 5 * DAY }),
      makeWordCard('w-lv1-ok', { level: 1, due: now + 2 * HOUR }),
      makeWordCard('w-lv3-due', { level: 3, due: now - 3 * HOUR }),
      makeWordCard('w-lv2-due', { level: 2, due: now - 1 * HOUR }),
      // Sentence card must be excluded from vocab game pools
      newCard({ id: 's-1', kind: 'sentence', en: 'Hi there', vi: 'Chào', source: 'lesson', level: 1, due: now - HOUR }, 0),
    ]
    const topicWords: Word[] = [
      makeVocabWord('w-lv2-due', 'latte'),
      makeVocabWord('w-unlearned-a', 'oat milk'),
      makeVocabWord('w-unlearned-b', 'to go'),
    ]

    const pool = buildGamePool('cafe', cards, topicWords, now, 'cafe-order')
    const ids = pool.map(w => w.id)

    expect(ids).not.toContain('s-1')
    // Tier 0 (due first, lower level first, then not-due lv1-2): w-lv2-due, w-lv3-due, w-lv1-ok
    expect(ids.slice(0, 3)).toEqual(['w-lv2-due', 'w-lv3-due', 'w-lv1-ok'])
    // Tier 1 (other learned: lv 4 not due)
    expect(ids[3]).toBe('w-lv4-ok')
    // Tier 2 (unlearned words of the topic)
    expect(ids.slice(4)).toEqual(['w-unlearned-a', 'w-unlearned-b'])
    // Merged card keeps vocab freshness
    expect(pool[0].word).toBe('latte')
    expect(pool[0].card?.level).toBe(2)
  })

  it('harbor pool prioritizes level 3-5 words first, then any other learned, then unlearned topic words', () => {
    const cards: Card[] = [
      makeWordCard('w-lv1', { level: 1, due: now - HOUR }),
      makeWordCard('w-lv2', { level: 2, due: now + HOUR }),
      makeWordCard('w-lv3-ok', { level: 3, due: now + 2 * DAY }),
      makeWordCard('w-lv5-due', { level: 5, due: now - 2 * HOUR }),
      makeWordCard('w-lv4-ok', { level: 4, due: now + 5 * DAY }),
    ]
    const topicWords: Word[] = [makeVocabWord('w-fresh', 'receipt')]

    const pool = buildGamePool('harbor', cards, topicWords, now, 'cafe-order')
    const ids = pool.map(w => w.id)

    // Tier 0: level 3-5 (due first, then higher level)
    expect(ids.slice(0, 3)).toEqual(['w-lv5-due', 'w-lv4-ok', 'w-lv3-ok'])
    // Tier 1: level 1-2 (due first)
    expect(ids.slice(3, 5)).toEqual(['w-lv1', 'w-lv2'])
    // Tier 2: unlearned topic words
    expect(ids[5]).toBe('w-fresh')
  })

  it('extracts distinct learned topics sorted by most recently updated', () => {
    const cards: Card[] = [
      makeWordCard('w-1', { level: 1, situationId: 'cafe-order', updatedAt: 100 }),
      makeWordCard('w-2', { level: 2, situationId: 'airport-checkin', updatedAt: 500 }),
      makeWordCard('w-3', { level: 0, situationId: 'pharmacy', updatedAt: 900 }), // unlearned
      makeWordCard('w-4', { level: 3, situationId: 'cafe-order', updatedAt: 800 }),
    ]
    expect(extractLearnedTopicIds(cards)).toEqual(['cafe-order', 'airport-checkin'])
  })

  it('enforces minimum word threshold constant of 4', () => {
    expect(MIN_GAME_WORDS).toBe(4)
  })
})

describe('SRS tie-in in games', () => {
  const now = 50 * DAY

  it('grades a due card on correct answer and counts as a review', async () => {
    const dueCard = makeWordCard('w-latte', { level: 2, due: now - HOUR, updatedAt: now - DAY })
    await db.cards.put(dueCard)

    const res = await recordGameAnswer('w-latte', true, now)
    expect(res.graded).toBe(true)
    expect(res.pulledDue).toBe(false)

    const saved = await db.cards.get('w-latte')
    expect(saved?.level).toBe(3)
    expect(saved?.due).toBe(now + 3 * DAY)
    expect(saved?.reviewedAt).toBe(now)

    // Answering the same card right again in the same session does not double-grade it
    const second = await recordGameAnswer('w-latte', true, now + 10_000)
    expect(second.graded).toBe(false)
    expect((await db.cards.get('w-latte'))?.level).toBe(3)
  })

  it('does not change SRS on a correct answer for a not-due card', async () => {
    const futureDue = now + 5 * DAY
    const card = makeWordCard('w-medium', { level: 3, due: futureDue, updatedAt: now - HOUR })
    await db.cards.put(card)

    const res = await recordGameAnswer('w-medium', true, now)
    expect(res.graded).toBe(false)

    const saved = await db.cards.get('w-medium')
    expect(saved?.level).toBe(3)
    expect(saved?.due).toBe(futureDue)
    expect(saved?.updatedAt).toBe(now - HOUR)
  })

  it('on a miss, never lowers level, and pulls a not-due card due to now', async () => {
    const card = makeWordCard('w-oat', { level: 4, due: now + 7 * DAY, wrong: 1 })
    await db.cards.put(card)

    const res = await recordGameAnswer('w-oat', false, now)
    expect(res.graded).toBe(false)
    expect(res.pulledDue).toBe(true)

    const saved = await db.cards.get('w-oat')
    expect(saved?.level).toBe(4) // never lowered
    expect(saved?.due).toBe(now) // comes back in Ôn vàng
    expect(saved?.wrong).toBe(1)
  })

  it('on a miss for an already-due card, keeps level and existing overdue timestamp', async () => {
    const overdue = now - 6 * HOUR
    const card = makeWordCard('w-large', { level: 3, due: overdue })
    await db.cards.put(card)

    const res = await recordGameAnswer('w-large', false, now)
    expect(res.graded).toBe(false)
    expect(res.pulledDue).toBe(false)

    const saved = await db.cards.get('w-large')
    expect(saved?.level).toBe(3)
    expect(saved?.due).toBe(overdue)
  })

  it('never creates a card for unlearned words on either correct or miss', async () => {
    const r1 = await recordGameAnswer('w-unlearned', true, now)
    const r2 = await recordGameAnswer('w-unlearned', false, now)
    expect(r1.graded).toBe(false)
    expect(r2.pulledDue).toBe(false)
    expect(await db.cards.get('w-unlearned')).toBeUndefined()
  })

  it('bumps daily XP and reviewed count at the end of a game session', async () => {
    const { xp, reviewed } = await finishGameSession({ score: 420, reviewed: 3, spoken: 2 })
    expect(xp).toBe(calcGameXp(420))
    expect(xp).toBeGreaterThan(0)
    expect(reviewed).toBe(3)

    const stat = await db.stats.get(today())
    expect(stat?.xp).toBe(xp)
    expect(stat?.reviewed).toBe(3)
    expect(stat?.spoken).toBe(2)
  })
})

describe('game helpers and storage', () => {
  it('picks 4 distinct word choices including target and prefers non-avoided distractors', () => {
    const pool = [
      makeVocabWord('w-1', 'latte'),
      makeVocabWord('w-2', 'medium'),
      makeVocabWord('w-3', 'large'),
      makeVocabWord('w-4', 'to go'),
      makeVocabWord('w-5', 'for here'),
    ].map(w => ({ ...w }))

    const choices = pickWordChoices(pool[0], pool, 4, new Set(['w-5']))
    expect(choices).toHaveLength(4)
    expect(choices.some(c => c.id === 'w-1')).toBe(true)
    expect(choices.some(c => c.id === 'w-5')).toBe(false)
  })

  it('blanks exact and inflected target words in example sentences', () => {
    expect(blankWordInSentence('Can I get a medium latte, please?', 'medium')).toEqual({
      before: 'Can I get a ',
      blanked: 'medium',
      after: ' latte, please?',
    })
    expect(blankWordInSentence('Could I get that with oat milk?', 'oat milk')).toEqual({
      before: 'Could I get that with ',
      blanked: 'oat milk',
      after: '?',
    })
  })

  it('awards harbor stars cleanly by accuracy', () => {
    expect(harborStars(10, 10)).toBe(3)
    expect(harborStars(9, 10)).toBe(3)
    expect(harborStars(8, 10)).toBe(2)
    expect(harborStars(6, 10)).toBe(2)
    expect(harborStars(5, 10)).toBe(1)
    expect(harborStars(0, 10)).toBe(1)
  })

  it('persists cafe best score and harbor stamps safely when localStorage exists', () => {
    const store = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v)
        },
        removeItem: (k: string) => {
          store.delete(k)
        },
      },
    })

    expect(getCafeBest()).toBe(0)
    expect(saveCafeBest(250)).toEqual({ best: 250, isNewBest: true })
    expect(saveCafeBest(180)).toEqual({ best: 250, isNewBest: false })
    expect(saveCafeBest(400)).toEqual({ best: 400, isNewBest: true })

    expect(getStamps()).toEqual({})
    const first = awardStamp('cafe-order', 12345)
    expect(first.isNew).toBe(true)
    expect(store.get('stamps')).toBe(JSON.stringify({ 'cafe-order': 12345 }))
    const dup = awardStamp('cafe-order', 99999)
    expect(dup.isNew).toBe(false)
    expect(getStamps()).toEqual({ 'cafe-order': 12345 })
  })
})
