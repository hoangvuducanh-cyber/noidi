import type { Card } from './types'

/**
 * "Thời điểm vàng" spaced repetition, MochiVocab-style: 5 levels, each review lands right before you'd forget.
 * Right -> up one level (wait grows), wrong -> down two levels (min 1) and comes back soon.
 * Past level 5 the wait keeps doubling (up to 6 months) so mastered items stay out of the way.
 */
export const HOUR = 3_600_000
export const DAY = 24 * HOUR
export const LEVEL_WAIT = [4 * HOUR, 1 * DAY, 3 * DAY, 7 * DAY, 21 * DAY] // wait after reaching level 1..5
export const MAX_LEVEL = LEVEL_WAIT.length
const MAX_WAIT = 180 * DAY
export const KNOWN_WAIT = 60 * DAY // "đã thuộc" items get one light check after 2 months

export function grade(card: Card, ok: boolean, now = Date.now()): Card {
  const level = ok ? Math.min(card.level + 1, MAX_LEVEL) : Math.max(1, card.level - 2)
  let wait = LEVEL_WAIT[level - 1]
  // Mastered and right again: double the wait actually survived since the last review.
  if (ok && card.level === MAX_LEVEL && card.reviewedAt != null) wait = Math.min(MAX_WAIT, Math.max(wait, (now - card.reviewedAt) * 2))
  return { ...card, level, due: now + wait, reviewedAt: now, wrong: card.wrong + (ok ? 0 : 1), known: ok ? card.known : undefined, updatedAt: now }
}

/** "Đã thuộc, bỏ qua" (MochiVocab): jump to the top level and stay out of reviews for a long time. */
export function markKnown(card: Card, now = Date.now()): Card {
  return { ...card, level: MAX_LEVEL, known: true, due: now + KNOWN_WAIT, reviewedAt: now, updatedAt: now }
}

/** Undo "đã thuộc": back to a fresh, unlearned item. */
export function unmarkKnown(card: Card, now = Date.now()): Card {
  return { ...card, level: 0, known: undefined, due: now, reviewedAt: undefined, updatedAt: now }
}

export const isDue = (c: Card, now = Date.now()) => c.level > 0 && c.due <= now

/** Due cards, most urgent first: lowest level, then most overdue. */
export const dueQueue = (cards: Card[], now = Date.now()) =>
  cards.filter(c => isDue(c, now)).sort((a, b) => a.level - b.level || a.due - b.due)

/** Next golden time: when the next card becomes due, and how many will be due within an hour after it. */
export function nextGolden(cards: Card[], now = Date.now()): { at: number; count: number } | null {
  const upcoming = cards.filter(c => c.level > 0 && c.due > now).map(c => c.due).sort((a, b) => a - b)
  if (!upcoming.length) return null
  const at = upcoming[0]
  return { at, count: upcoming.filter(d => d <= at + HOUR).length }
}

/** How many learned items sit at each level 1..5 (the Mochi level chart). */
export function levelCounts(cards: Card[]): number[] {
  const out = new Array<number>(MAX_LEVEL).fill(0)
  for (const c of cards) if (c.level > 0) out[Math.min(c.level, MAX_LEVEL) - 1]++
  return out
}

/** "2 giờ 15 phút", "3 ngày" — human wait until a timestamp. */
export function untilText(at: number, now = Date.now()): string {
  const ms = Math.max(0, at - now)
  if (ms < 60_000) return 'ngay bây giờ'
  const m = Math.round(ms / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24)
  if (d >= 1) return `${d} ngày${h % 24 ? ` ${h % 24} giờ` : ''}`
  if (h >= 1) return `${h} giờ${m % 60 ? ` ${m % 60} phút` : ''}`
  return `${m} phút`
}

/** "Câu nói được": said right on their own on >=3 different days. */
export const isSpeakable = (c: Card) => c.spokenDays.length >= 3

export function markSpoken(card: Card, day: string): Card {
  return card.spokenDays.includes(day) ? card : { ...card, spokenDays: [...card.spokenDays, day], updatedAt: Date.now() }
}

/** Something the learner chose to keep (from a chat, a video, an article or typed in): it joins the review schedule at once. */
export const newSavedCard = (p: Parameters<typeof newCard>[0], now = Date.now()): Card =>
  newCard({ ...p, level: 1, due: now + LEVEL_WAIT[0], reviewedAt: now }, now)

export function newCard(p: Pick<Card, 'id' | 'en' | 'vi' | 'source'> & Partial<Card>, now = Date.now()): Card {
  return { level: 0, due: now, wrong: 0, spokenDays: [], createdAt: now, updatedAt: now, ...p }
}
