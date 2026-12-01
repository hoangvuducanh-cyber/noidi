import type { Card } from './types'

export const DAY = 86_400_000
export const INTERVALS = [1, 2, 4, 8, 16] // days for level 1..5
export const MAX_LEVEL = INTERVALS.length

/** Golden-time review: right -> level up, wrong -> back to level 1. */
export function grade(card: Card, ok: boolean, now = Date.now()): Card {
  const level = ok ? Math.min(card.level + 1, MAX_LEVEL) : 1
  return { ...card, level, due: now + INTERVALS[level - 1] * DAY, wrong: card.wrong + (ok ? 0 : 1), updatedAt: now }
}

export const isDue = (c: Card, now = Date.now()) => c.level > 0 && c.due <= now

/** "Câu nói được": said right on their own on >=3 different days. */
export const isSpeakable = (c: Card) => c.spokenDays.length >= 3

export function markSpoken(card: Card, day: string): Card {
  return card.spokenDays.includes(day) ? card : { ...card, spokenDays: [...card.spokenDays, day] }
}

export function newCard(p: Pick<Card, 'id' | 'en' | 'vi' | 'source' | 'situationId'>, now = Date.now()): Card {
  return { ...p, level: 0, due: now, wrong: 0, spokenDays: [], createdAt: now, updatedAt: now }
}
