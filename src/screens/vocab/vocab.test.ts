import { describe, expect, it } from 'vitest'
import { newCard } from '../../core/srs'
import type { DayStat, Word } from '../../core/types'
import {
  buildReviewWordChoices,
  buildWordChoices,
  checkWordBlank,
  computeLevelBuckets,
  getLast7Days,
  getLevelInfo,
  highlightWordInSentence,
  makeLetterHint,
  makeWordBlank,
  pickTodayHeroMood,
  pickWordReviewMode,
} from './vocabHelpers'

const SAMPLE_WORDS: Word[] = [
  {
    id: 'w-latte',
    word: 'latte',
    ipa: '/ˈlɑːteɪ/',
    pos: 'n',
    vi: 'cà phê sữa kiểu Ý',
    emoji: '☕',
    example: 'Can I get a medium latte, please?',
    exampleVi: 'Cho mình một ly latte cỡ vừa nhé.',
  },
  {
    id: 'w-oat-milk',
    word: 'oat milk',
    ipa: '/oʊt mɪlk/',
    pos: 'n',
    vi: 'sữa yến mạch',
    emoji: '🥛',
    example: 'Could I get that with oat milk?',
    exampleVi: 'Làm cho mình bằng sữa yến mạch được không?',
  },
  {
    id: 'w-to-go',
    word: 'to go',
    ipa: '/tuː ɡoʊ/',
    pos: 'phr',
    vi: 'mang đi',
    emoji: '🛍️',
    example: 'For here or to go?',
    exampleVi: 'Uống ở đây hay mang đi?',
  },
  {
    id: 'w-mix-up',
    word: 'mix-up',
    ipa: '/ˈmɪks ʌp/',
    pos: 'n',
    vi: 'sự nhầm lẫn',
    emoji: '🔀',
    example: "Excuse me, I think there's been a mix-up.",
    exampleVi: 'Xin lỗi, hình như có chút nhầm lẫn rồi.',
  },
]

describe('vocab helpers', () => {
  it('computes XP level tiers and progress accurately', () => {
    expect(getLevelInfo(0)).toMatchObject({ level: 1, title: 'Gà mờ 🐣', xpToNext: 100, progressPct: 0, isMax: false })
    expect(getLevelInfo(100)).toMatchObject({ level: 2, title: 'Biết chút chút', xpToNext: 200, progressPct: 0 })
    expect(getLevelInfo(500)).toMatchObject({ level: 3, title: 'Nói được rồi', xpToNext: 200, progressPct: 50 })
    expect(getLevelInfo(700).title).toBe('Chém gió')
    expect(getLevelInfo(1500).title).toBe('Tây con 😎')
    expect(getLevelInfo(3200)).toMatchObject({ level: 6, title: 'Thần đồng', isMax: true, progressPct: 100, xpToNext: 0 })
  })

  it('builds 7 trailing days with studied flags without crashing on empty stats', () => {
    const empty = getLast7Days('2026-12-01', [])
    expect(empty).toHaveLength(7)
    expect(empty[0].day).toBe('2026-11-25')
    expect(empty[6]).toMatchObject({ day: '2026-12-01', isToday: true, studied: false })

    const stats: DayStat[] = [
      { day: '2026-11-29', xp: 15, learned: 3, reviewed: 0, spoken: 0, minutes: 5 },
      { day: '2026-12-01', xp: 30, learned: 2, reviewed: 4, spoken: 1, minutes: 10 },
    ]
    const dots = getLast7Days('2026-12-01', stats)
    expect(dots.filter(d => d.studied).map(d => d.day)).toEqual(['2026-11-29', '2026-12-01'])
  })

  it('picks hero mascot mood based on streak, time, and today XP', () => {
    expect(pickTodayHeroMood(2, 0, 21)).toBe('streak')
    expect(pickTodayHeroMood(0, 0, 20)).toBe('tired')
    expect(pickTodayHeroMood(1, 0, 22)).toBe('tired')
    expect(pickTodayHeroMood(1, 10, 22)).toBe('hello')
    expect(pickTodayHeroMood(0, 0, 14)).toBe('hello')
  })

  it('highlights and blanks words (including multi-word and inflected forms)', () => {
    const segs = highlightWordInSentence('Can I get a medium latte, please?', 'latte')
    expect(segs.map(s => s.text).join('')).toBe('Can I get a medium latte, please?')
    expect(segs.find(s => s.highlight)?.text).toBe('latte')

    const blank1 = makeWordBlank('Could I get that with oat milk?', 'oat milk')
    expect(blank1.before + blank1.blank + blank1.after).toBe('Could I get that with oat milk?')
    expect(blank1.letterHint).toBe('_ _ _   _ _ _ _')

    const blankInflected = makeWordBlank("This isn't what I ordered.", 'order')
    expect(blankInflected.blank).toBe('ordered')
    expect(checkWordBlank('ORDER', 'order', blankInflected.blank)).toBe(true)
    expect(checkWordBlank('ordered', 'order', blankInflected.blank)).toBe(true)
    expect(checkWordBlank('mix up', 'mix-up')).toBe(true)
    expect(checkWordBlank('coffee', 'latte')).toBe(false)
    expect(makeLetterHint('mix-up')).toBe('_ _ _ - _ _')
  })

  it('builds 4 unique choices for vocab quizzes and 3 for review word cards', () => {
    const viChoices = buildWordChoices(SAMPLE_WORDS[0], SAMPLE_WORDS, 'vi', 4)
    expect(viChoices).toHaveLength(4)
    expect(viChoices.filter(c => c.correct)).toHaveLength(1)
    expect(new Set(viChoices.map(c => c.text)).size).toBe(4)

    const enChoices = buildWordChoices(SAMPLE_WORDS[1], SAMPLE_WORDS.slice(0, 2), 'word', 4)
    expect(enChoices).toHaveLength(4)
    expect(enChoices.filter(c => c.correct)).toHaveLength(1)

    const c1 = newCard({ id: 'w-latte', kind: 'word', en: 'latte', vi: 'cà phê latte', source: 'vocab' })
    const revChoices = buildReviewWordChoices(c1, [c1], 'vi', 3)
    expect(revChoices).toHaveLength(3)
    expect(revChoices.filter(c => c.correct)).toHaveLength(1)
  })

  it('cycles word review modes and falls back cleanly when example is missing', () => {
    const withEx = newCard({
      id: 'w-latte',
      kind: 'word',
      en: 'latte',
      vi: 'latte',
      example: 'A latte, please.',
      source: 'vocab',
    })
    const noEx = newCard({ id: 'w-hi', kind: 'word', en: 'hi', vi: 'chào', source: 'vocab' })

    expect(pickWordReviewMode(0, withEx)).toBe('type-or-pick')
    expect(pickWordReviewMode(1, withEx)).toBe('listen-pick')
    expect(pickWordReviewMode(2, withEx)).toBe('example-blank')
    expect(pickWordReviewMode(2, noEx)).toBe('type-or-pick')
  })

  it('computes 5 level buckets for review summary bars', () => {
    expect(computeLevelBuckets([1, 2, 2, 3, 5, 5, 5])).toEqual([1, 2, 1, 0, 3])
    expect(computeLevelBuckets([])).toEqual([0, 0, 0, 0, 0])
  })
})
