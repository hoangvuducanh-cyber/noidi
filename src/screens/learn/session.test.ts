import { describe, expect, it } from 'vitest'
import { newCard } from '../../core/srs'
import type { Card } from '../../core/types'
import { buildWordSteps, dropWord, repeatWord } from '../vocab/vocabHelpers'
import { askAgain, buildLessonSteps, dropPhrase } from './lessonHelpers'
import { planReview, requiet } from './reviewQueue'

const card = (id: string, o: Partial<Card> = {}) => newCard({ id, en: id, vi: id, source: 'lesson', level: 1, ...o }, 0)

describe('lesson steps', () => {
  it('teaches every sentence, then recalls all of them once', () => {
    const s = buildLessonSteps(3)
    expect(s.slice(0, 9).map(x => `${x.phrase}${x.kind}`)).toEqual(['0listen', '0shadow', '0build', '1listen', '1shadow', '1fill', '2listen', '2shadow', '2build'])
    expect(s.slice(9).every(x => x.kind === 'recall')).toBe(true)
    expect(s.slice(9).map(x => x.phrase).sort()).toEqual([0, 1, 2])
    expect(buildLessonSteps(3, true)).toHaveLength(3)
  })
  it('skipping a sentence keeps what was done and drops the rest of it', () => {
    const s = dropPhrase(buildLessonSteps(2), 3)
    expect(s.slice(0, 3).every(x => x.phrase === 0)).toBe(true)
    expect(s.some(x => x.phrase === 1)).toBe(false)
  })
  it('asks a missed sentence again only once', () => {
    const once = askAgain(buildLessonSteps(1, true), 0)
    expect(once).toHaveLength(2)
    expect(askAgain(once, 1)).toHaveLength(2)
  })
})

describe('word steps', () => {
  it('works in groups of five: card and check, then fill all, then say two', () => {
    const s = buildWordSteps(7)
    expect(s.slice(0, 10).filter(x => x.kind === 'card').map(x => x.word)).toEqual([0, 1, 2, 3, 4])
    expect(s.slice(10, 15).map(x => x.kind)).toEqual(Array(5).fill('fill'))
    expect(s.slice(15, 17).map(x => x.kind)).toEqual(['say', 'say'])
    expect(s.filter(x => x.kind === 'fill').map(x => x.word).sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('drops a known word and repeats a missed one a little later, once', () => {
    const s = buildWordSteps(3)
    expect(dropWord(s, 0).some(x => x.word === 0)).toBe(false)
    const r = repeatWord(s, 1)
    expect(r[5]).toMatchObject({ word: 0, again: true })
    expect(repeatWord(r, 5)).toBe(r)
  })
})

describe('review plan', () => {
  const cards = [card('a'), card('b'), card('c'), card('w', { kind: 'word' }), card('x', { kind: 'word' })]
  it('speaks first, checks listening every third sentence, rotates words on their own', () => {
    expect(planReview(cards, false).map(i => i.mode)).toEqual(['speak', 'speak', 'listen', 'recall-word', 'listen-word'])
    expect(planReview(cards, true).map(i => i.mode)).toEqual(['build', 'build', 'build', 'recall-word', 'listen-word'])
  })
  it('switches to quiet from the current card on', () => {
    const plan = planReview(cards, false)
    expect(requiet(plan, 1, true).map(i => i.mode)).toEqual(['speak', 'build', 'build', 'recall-word', 'listen-word'])
    expect(requiet(requiet(plan, 0, true), 0, false).map(i => i.mode)).toEqual(['speak', 'speak', 'speak', 'recall-word', 'listen-word'])
  })
})
