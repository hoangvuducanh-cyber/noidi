import { describe, expect, it } from 'vitest'
import { newCard } from '../../core/srs'
import type { Word } from '../../core/types'
import {
  buildReviewWordChoices,
  buildWordChoices,
  checkWordBlank,
  getLevelInfo,
  highlightWordInSentence,
  makeWordBlank,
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
    expect(getLevelInfo(0)).toMatchObject({ level: 1, title: 'Gà mờ', xpToNext: 100, progressPct: 0, isMax: false })
    expect(getLevelInfo(100)).toMatchObject({ level: 2, title: 'Biết chút chút', xpToNext: 200, progressPct: 0 })
    expect(getLevelInfo(500)).toMatchObject({ level: 3, title: 'Nói được rồi', xpToNext: 200, progressPct: 50 })
    expect(getLevelInfo(700).title).toBe('Chém gió')
    expect(getLevelInfo(1500).title).toBe('Tây con')
    expect(getLevelInfo(3200)).toMatchObject({ level: 6, title: 'Thần đồng', isMax: true, progressPct: 100, xpToNext: 0 })
  })

  it('highlights and blanks words (including multi-word and inflected forms)', () => {
    const segs = highlightWordInSentence('Can I get a medium latte, please?', 'latte')
    expect(segs.map(s => s.text).join('')).toBe('Can I get a medium latte, please?')
    expect(segs.find(s => s.highlight)?.text).toBe('latte')

    const blank1 = makeWordBlank('Could I get that with oat milk?', 'oat milk')
    expect(blank1.before + blank1.blank + blank1.after).toBe('Could I get that with oat milk?')

    const blankInflected = makeWordBlank("This isn't what I ordered.", 'order')
    expect(blankInflected.blank).toBe('ordered')
    expect(checkWordBlank('ORDER', 'order', blankInflected.blank)).toBe(true)
    expect(checkWordBlank('ordered', 'order', blankInflected.blank)).toBe(true)
    expect(checkWordBlank('mix up', 'mix-up')).toBe(true)
    expect(checkWordBlank('coffee', 'latte')).toBe(false)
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

})
