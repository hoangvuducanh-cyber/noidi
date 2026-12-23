import type { Card } from '../../core/types'
import { isWordCard } from '../vocab/vocabHelpers'

export type ReviewMode = 'speak' | 'build' | 'listen' | 'recall-word' | 'listen-word' | 'fill-word'
export interface ReviewItem { card: Card; mode: ReviewMode; again?: boolean }

/** Speaking comes first for sentences; every third one is a listening check. Quiet places get tiles instead of the mic. */
export function reviewMode(card: Card, nth: number, quiet: boolean): ReviewMode {
  if (isWordCard(card)) {
    const m = nth % 3
    return m === 0 ? 'recall-word' : m === 1 ? 'listen-word' : card.example?.trim() ? 'fill-word' : 'recall-word'
  }
  if (nth % 3 === 2 && !quiet) return 'listen'
  return quiet ? 'build' : 'speak'
}

/** Give each due card an exercise, counting words and sentences separately so formats keep rotating. */
export function planReview(cards: Card[], quiet: boolean): ReviewItem[] {
  let words = 0, sentences = 0
  return cards.map(card => ({ card, mode: reviewMode(card, isWordCard(card) ? words++ : sentences++, quiet) }))
}

/** Switch the rest of the session between speaking and quiet without touching what is already answered. */
export const requiet = (items: ReviewItem[], from: number, quiet: boolean): ReviewItem[] => items.map((it, i) =>
  i < from || isWordCard(it.card) ? it : { ...it, mode: quiet ? 'build' : it.mode === 'build' ? 'speak' : it.mode })
