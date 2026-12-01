import { loadVocab } from '../../core/content'
import { bump, db } from '../../core/db'
import { grade, isDue } from '../../core/srs'
import { shuffle } from '../../core/text'
import type { Card, Word } from '../../core/types'

export type GameMode = 'cafe' | 'harbor'

export const LEARNED_TOPIC_ID = '__learned__'
export const DEFAULT_FALLBACK_TOPIC = 'cafe-order'
export const MIN_GAME_WORDS = 4

export interface GameWord {
  id: string
  word: string
  vi: string
  ipa?: string
  pos?: string
  emoji: string
  example: string
  exampleVi: string
  situationId?: string
  card?: Card
}

export interface LoadedGamePool {
  words: GameWord[]
  topicId: string
  learnedTopics: string[]
  enough: boolean
}

export interface AnswerSrsResult {
  graded: boolean
  pulledDue: boolean
  card?: Card
}

function cardToGameWord(card: Card, vocab?: Word): GameWord {
  return {
    id: card.id,
    word: vocab?.word ?? card.en,
    vi: vocab?.vi ?? card.vi,
    ipa: vocab?.ipa ?? card.ipa,
    pos: vocab?.pos ?? card.pos,
    emoji: vocab?.emoji ?? card.emoji ?? '✨',
    example: vocab?.example ?? card.example ?? card.en,
    exampleVi: vocab?.exampleVi ?? card.exampleVi ?? card.vi,
    situationId: card.situationId,
    card,
  }
}

function vocabToGameWord(vocab: Word, situationId?: string): GameWord {
  return {
    id: vocab.id,
    word: vocab.word,
    vi: vocab.vi,
    ipa: vocab.ipa,
    pos: vocab.pos,
    emoji: vocab.emoji || '✨',
    example: vocab.example || vocab.word,
    exampleVi: vocab.exampleVi || vocab.vi,
    situationId,
  }
}

function cafeTier(item: GameWord, now: number): number {
  const c = item.card
  if (c && c.level > 0) {
    if (c.level <= 2 || isDue(c, now)) return 0
    return 1
  }
  return 2
}

function harborTier(item: GameWord): number {
  const c = item.card
  if (c && c.level >= 3) return 0
  if (c && c.level > 0) return 1
  return 2
}

/**
 * Pure pool builder for both games.
 * - Café: level 1-2 and due/overdue words first, then other learned words, then unlearned words of the topic.
 * - Harbor: level 3-5 words first, then any learned, then unlearned words of the topic.
 */
export function buildGamePool(
  mode: GameMode,
  cards: Card[],
  topicWords: Word[],
  now = Date.now(),
  topicId?: string,
): GameWord[] {
  const vocabById = new Map<string, Word>()
  for (const w of topicWords) vocabById.set(w.id, w)

  const seen = new Set<string>()
  const merged: GameWord[] = []

  for (const c of cards) {
    if (c.kind !== 'word') continue
    if (seen.has(c.id)) continue
    seen.add(c.id)
    merged.push(cardToGameWord(c, vocabById.get(c.id)))
  }

  for (const w of topicWords) {
    if (seen.has(w.id)) continue
    seen.add(w.id)
    merged.push(vocabToGameWord(w, topicId))
  }

  const indexMap = new Map<string, number>()
  merged.forEach((item, idx) => indexMap.set(item.id, idx))

  return [...merged].sort((a, b) => {
    if (mode === 'cafe') {
      const ta = cafeTier(a, now)
      const tb = cafeTier(b, now)
      if (ta !== tb) return ta - tb

      if (ta === 0 && a.card && b.card) {
        const dueA = isDue(a.card, now) ? 0 : 1
        const dueB = isDue(b.card, now) ? 0 : 1
        if (dueA !== dueB) return dueA - dueB
        if (a.card.level !== b.card.level) return a.card.level - b.card.level
        if (a.card.due !== b.card.due) return a.card.due - b.card.due
      } else if (ta === 1 && a.card && b.card) {
        if (a.card.level !== b.card.level) return a.card.level - b.card.level
        if (a.card.due !== b.card.due) return a.card.due - b.card.due
      }
      return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0)
    }

    // Harbor mode
    const ta = harborTier(a)
    const tb = harborTier(b)
    if (ta !== tb) return ta - tb

    if (ta < 2 && a.card && b.card) {
      const dueA = isDue(a.card, now) ? 0 : 1
      const dueB = isDue(b.card, now) ? 0 : 1
      if (dueA !== dueB) return dueA - dueB
      if (a.card.level !== b.card.level) return b.card.level - a.card.level
      if (a.card.due !== b.card.due) return a.card.due - b.card.due
    }
    return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0)
  })
}

/** Distinct topic IDs where the user has learned word cards, most recently touched first. */
export function extractLearnedTopicIds(cards: Card[]): string[] {
  const latestByTopic = new Map<string, number>()
  for (const c of cards) {
    if (c.kind !== 'word' || c.level <= 0 || !c.situationId) continue
    const prev = latestByTopic.get(c.situationId) ?? -1
    if (c.updatedAt > prev) latestByTopic.set(c.situationId, c.updatedAt)
  }
  return [...latestByTopic.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
}

/**
 * Load the playable word pool from IndexedDB + public/vocab/<topic>.json.
 * Default topic: topics the user has learned, else 'cafe-order'.
 */
export async function loadGamePool(
  mode: GameMode,
  selectedTopic?: string | null,
  now = Date.now(),
): Promise<LoadedGamePool> {
  const allCards = (await db.cards.toArray()).filter(c => c.kind === 'word')
  const learnedTopics = extractLearnedTopicIds(allCards)

  const specificTopic =
    selectedTopic && selectedTopic !== LEARNED_TOPIC_ID ? selectedTopic : null

  if (specificTopic) {
    const vocabSet = await loadVocab(specificTopic).catch(() => null)
    const topicWords = vocabSet?.words ?? []
    const topicWordIds = new Set(topicWords.map(w => w.id))
    const matchingCards = allCards.filter(
      c => c.situationId === specificTopic || topicWordIds.has(c.id),
    )
    const words = buildGamePool(mode, matchingCards, topicWords, now, specificTopic)
    return {
      words,
      topicId: specificTopic,
      learnedTopics,
      enough: words.length >= MIN_GAME_WORDS,
    }
  }

  // Default: learned topics if user has any, otherwise 'cafe-order'.
  if (learnedTopics.length > 0) {
    const toLoad = learnedTopics.slice(0, 6)
    const loadedSets = await Promise.all(
      toLoad.map(id => loadVocab(id).catch(() => null)),
    )
    const topicWords: Word[] = []
    const seenWord = new Set<string>()
    for (const set of loadedSets) {
      if (!set) continue
      for (const w of set.words) {
        if (!seenWord.has(w.id)) {
          seenWord.add(w.id)
          topicWords.push(w)
        }
      }
    }
    const words = buildGamePool(mode, allCards, topicWords, now, learnedTopics[0])
    return {
      words,
      topicId: learnedTopics[0],
      learnedTopics,
      enough: words.length >= MIN_GAME_WORDS,
    }
  }

  const fallbackSet = await loadVocab(DEFAULT_FALLBACK_TOPIC).catch(() => null)
  const fallbackWords = fallbackSet?.words ?? []
  const words = buildGamePool(mode, allCards, fallbackWords, now, DEFAULT_FALLBACK_TOPIC)
  return {
    words,
    topicId: DEFAULT_FALLBACK_TOPIC,
    learnedTopics,
    enough: words.length >= MIN_GAME_WORDS,
  }
}

/**
 * SRS tie-in on each answered word:
 * - Correct on a due card -> db.cards.put(grade(card, true)) (counts as a review).
 * - Correct on a not-due card -> no SRS change.
 * - Miss -> never lowers level; if card exists (learned) and is not due, sets due = now so it returns in Ôn vàng.
 * - Unlearned word (not in db.cards) -> no card created.
 */
export async function recordGameAnswer(
  wordId: string,
  correct: boolean,
  now = Date.now(),
): Promise<AnswerSrsResult> {
  const card = await db.cards.get(wordId)
  if (!card) return { graded: false, pulledDue: false }

  if (correct) {
    if (isDue(card, now)) {
      const updated = grade(card, true, now)
      await db.cards.put(updated)
      return { graded: true, pulledDue: false, card: updated }
    }
    return { graded: false, pulledDue: false, card }
  }

  // Miss: never lower level; if card exists and is not due, pull due to now.
  if (card.level > 0 && !isDue(card, now)) {
    const updated: Card = { ...card, due: now, updatedAt: now }
    await db.cards.put(updated)
    return { graded: false, pulledDue: true, card: updated }
  }

  return { graded: false, pulledDue: false, card }
}

export function calcGameXp(score: number): number {
  if (score <= 0) return 0
  return Math.max(5, Math.min(80, Math.round(score / 20)))
}

export async function finishGameSession(opts: {
  score: number
  reviewed: number
  spoken?: number
}): Promise<{ xp: number; reviewed: number }> {
  const xp = calcGameXp(opts.score)
  const reviewed = Math.max(0, Math.floor(opts.reviewed))
  const spoken = opts.spoken ? Math.max(0, Math.floor(opts.spoken)) : 0
  if (xp > 0 || reviewed > 0 || spoken > 0) {
    await bump({
      xp,
      reviewed,
      ...(spoken > 0 ? { spoken } : {}),
    })
  }
  return { xp, reviewed }
}

/** Pick shuffled choices containing `target` + up to `total - 1` distractors. */
export function pickWordChoices(
  target: GameWord,
  pool: GameWord[],
  total = 4,
  avoidIds?: Set<string>,
): GameWord[] {
  const seenWords = new Set<string>([target.word.trim().toLowerCase()])
  const chosen: GameWord[] = []

  const preferred = shuffle(pool.filter(w => w.id !== target.id && !avoidIds?.has(w.id)))
  const secondary = avoidIds?.size
    ? shuffle(pool.filter(w => w.id !== target.id && avoidIds.has(w.id)))
    : []

  for (const w of [...preferred, ...secondary]) {
    if (chosen.length >= total - 1) break
    const key = w.word.trim().toLowerCase()
    if (!seenWords.has(key)) {
      seenWords.add(key)
      chosen.push(w)
    }
  }

  return shuffle([target, ...chosen])
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface BlankedSentence {
  before: string
  blanked: string
  after: string
}

/** Replace the target word inside an example sentence with a clean blank. */
export function blankWordInSentence(sentence: string, word: string): BlankedSentence {
  const trimmed = word.trim()
  if (!sentence || !trimmed) return { before: '', blanked: trimmed, after: '' }

  const exactRe = new RegExp(`(?<![a-zA-Z])${escapeRegex(trimmed)}(?![a-zA-Z])`, 'i')
  const exact = exactRe.exec(sentence)
  if (exact && exact.index !== undefined) {
    return {
      before: sentence.slice(0, exact.index),
      blanked: exact[0],
      after: sentence.slice(exact.index + exact[0].length),
    }
  }

  const firstToken = trimmed.split(/\s+/)[0]
  if (firstToken && firstToken.length >= 2) {
    const stem =
      firstToken.length >= 4 && firstToken.endsWith('e') ? firstToken.slice(0, -1) : firstToken
    const stemRe = new RegExp(`(?<![a-zA-Z])${escapeRegex(stem)}[a-zA-Z'-]*`, 'i')
    const stemHit = stemRe.exec(sentence)
    if (stemHit && stemHit.index !== undefined) {
      return {
        before: sentence.slice(0, stemHit.index),
        blanked: stemHit[0],
        after: sentence.slice(stemHit.index + stemHit[0].length),
      }
    }
  }

  return { before: `${sentence} — `, blanked: trimmed, after: '' }
}

/** Star rating for Harbor Fishing (10 rounds): 9-10 = 3 stars, 6-8 = 2 stars, <=5 = 1 star. */
export function harborStars(correct: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1
  const ratio = correct / total
  if (ratio >= 0.9) return 3
  if (ratio >= 0.6) return 2
  return 1
}
