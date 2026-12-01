import type { Card } from '../../core/types'

/** Returns up to `limit` learned cards that are not yet due, ordered soonest-due first. */
export function getUpcomingCards(cards: Card[], now = Date.now(), limit = 10): Card[] {
  return cards
    .filter(c => c.level > 0 && c.due > now)
    .sort((a, b) => a.due - b.due || a.level - b.level)
    .slice(0, limit)
}

export function cardFallbackEmoji(card: Card): string {
  if (card.emoji && card.emoji.trim()) return card.emoji
  return card.kind === 'word' ? '📝' : '💬'
}
