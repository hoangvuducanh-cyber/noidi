import { describe, expect, it } from 'vitest'
import { newCard } from '../../core/srs'
import type { Phrase, SituationMeta } from '../../core/types'
import { categoryLabel, greetingByHour } from './categories'
import {
  buildChoices,
  cardsToCsv,
  checkBlank,
  makeBlankExercise,
  pickNextSituation,
  segmentChunks,
  shuffleDistinct,
} from './lessonHelpers'

describe('learn helpers', () => {
  it('segments phrase chunks without dropping characters', () => {
    const segs = segmentChunks('Can I get a medium latte, please?', [
      { text: 'Can I get', vi: 'cho mình' },
      { text: 'medium', vi: 'cỡ vừa' },
    ])
    expect(segs.map(s => s.text).join('')).toBe('Can I get a medium latte, please?')
    expect(segs.filter(s => s.chunk).map(s => s.chunk?.text)).toEqual(['Can I get', 'medium'])
  })

  it('builds blank exercise from first matching chunk and validates using words()', () => {
    const phrase: Phrase = {
      id: 'p1',
      en: "That's all, thanks.",
      vi: 'Vậy thôi, cảm ơn.',
      chunks: [{ text: "That's all", vi: 'vậy là đủ rồi' }],
    }
    const ex = makeBlankExercise(phrase)
    expect(ex.before + ex.blank + ex.after).toBe(phrase.en)
    expect(ex.blank).toBe("That's all")
    expect(checkBlank('that is all', ex.blank)).toBe(true)
    expect(checkBlank("that's all!", ex.blank)).toBe(true)
    expect(checkBlank('that was all', ex.blank)).toBe(false)
  })

  it('shuffles arrays into a distinct order when length > 1', () => {
    const items = ['a', 'b', 'c', 'd']
    const out = shuffleDistinct(items)
    expect(out.sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('builds 3 unique choices even when card pool is small', () => {
    const c1 = newCard({ id: '1', en: 'How much is it?', vi: 'Bao nhiêu tiền vậy?', source: 'lesson' })
    const choicesEn = buildChoices(c1, [c1], 'en')
    expect(choicesEn).toHaveLength(3)
    expect(choicesEn.filter(c => c.correct)).toHaveLength(1)
    expect(new Set(choicesEn.map(c => c.text.toLowerCase())).size).toBe(3)

    const choicesVi = buildChoices(c1, [c1], 'vi')
    expect(choicesVi).toHaveLength(3)
    expect(choicesVi.filter(c => c.correct)).toHaveLength(1)
  })

  it('picks in-progress situation first, then preferred category', () => {
    const sits: SituationMeta[] = [
      { id: 's1', title: 'Cafe', titleVi: 'Cà phê', emoji: '☕', level: 'A2', category: 'food', count: 2 },
      { id: 's2', title: 'Airport', titleVi: 'Sân bay', emoji: '✈️', level: 'B1', category: 'travel', count: 2 },
    ]
    expect(pickNextSituation(sits, [], ['travel'])?.id).toBe('s2')

    const c1 = { ...newCard({ id: 's1-1', en: 'Hi', vi: 'Chào', source: 'lesson', situationId: 's1' }), level: 1 }
    expect(pickNextSituation(sits, [c1], ['travel'])?.id).toBe('s1')

    const c2 = { ...newCard({ id: 's1-2', en: 'Bye', vi: 'Tạm biệt', source: 'lesson', situationId: 's1' }), level: 1 }
    expect(pickNextSituation(sits, [c1, c2], ['food'])?.id).toBe('s2')
  })

  it('exports valid UTF-8 BOM CSV with proper quoting', () => {
    const c = {
      ...newCard({ id: 'u:1', en: 'Yes, "please"', vi: 'Vâng, làm ơn', source: 'manual' }),
      note: 'dùng lịch sự,\ncà phê',
    }
    const csv = cardsToCsv([c])
    expect(csv.startsWith('\uFEFFen,vi,note\r\n')).toBe(true)
    expect(csv).toContain('"Yes, ""please""","Vâng, làm ơn","dùng lịch sự,\ncà phê"')
  })

  it('maps categories and time greetings in Vietnamese', () => {
    expect(categoryLabel('food')).toBe('Ăn uống')
    expect(categoryLabel('health')).toBe('Sức khỏe')
    expect(greetingByHour(8)).toContain('sáng')
    expect(greetingByHour(12)).toContain('trưa')
    expect(greetingByHour(15)).toContain('chiều')
    expect(greetingByHour(21)).toContain('tối')
  })
})
