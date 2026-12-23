import { db } from '../../core/db'
import { newCard } from '../../core/srs'
import { shuffle } from '../../core/text'
import type { Card, Word } from '../../core/types'

export interface LevelTier {
  min: number
  title: string
}

export const XP_LEVELS: readonly LevelTier[] = [
  { min: 0, title: 'Gà mờ' },
  { min: 100, title: 'Biết chút chút' },
  { min: 300, title: 'Nói được rồi' },
  { min: 700, title: 'Chém gió' },
  { min: 1500, title: 'Tây con' },
  { min: 3000, title: 'Thần đồng' },
] as const

export interface LevelInfo {
  level: number
  title: string
  currentMin: number
  nextMin: number | null
  nextTitle: string | null
  xpInLevel: number
  xpToNext: number
  progressPct: number
  isMax: boolean
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp || 0))
  let idx = 0
  for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= XP_LEVELS[i].min) {
      idx = i
      break
    }
  }
  const cur = XP_LEVELS[idx]
  const next = XP_LEVELS[idx + 1] ?? null
  if (!next) {
    return {
      level: idx + 1,
      title: cur.title,
      currentMin: cur.min,
      nextMin: null,
      nextTitle: null,
      xpInLevel: xp - cur.min,
      xpToNext: 0,
      progressPct: 100,
      isMax: true,
    }
  }
  const span = next.min - cur.min
  const inLevel = xp - cur.min
  return {
    level: idx + 1,
    title: cur.title,
    currentMin: cur.min,
    nextMin: next.min,
    nextTitle: next.title,
    xpInLevel: inLevel,
    xpToNext: Math.max(0, next.min - xp),
    progressPct: Math.min(100, Math.round((inLevel / span) * 100)),
    isMax: false,
  }
}

export const isWordCard = (card: Card): boolean => card.kind === 'word'

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface WordMatch {
  start: number
  end: number
  matched: string
}

/** Find the target word inside an example sentence (exact first, inflected fallback). */
export function findWordMatch(sentence: string, word: string): WordMatch | null {
  const trimmed = word.trim()
  if (!sentence || !trimmed) return null

  const exactRe = new RegExp(`(?<![a-zA-Z])${escapeRegex(trimmed)}(?![a-zA-Z])`, 'i')
  const exact = exactRe.exec(sentence)
  if (exact && exact.index !== undefined) {
    return { start: exact.index, end: exact.index + exact[0].length, matched: exact[0] }
  }

  const firstToken = trimmed.split(/\s+/)[0]
  if (firstToken && firstToken.length >= 2) {
    const stem = firstToken.length >= 4 && firstToken.endsWith('e') ? firstToken.slice(0, -1) : firstToken
    const stemRe = new RegExp(`(?<![a-zA-Z])${escapeRegex(stem)}[a-zA-Z'-]*`, 'i')
    const stemHit = stemRe.exec(sentence)
    if (stemHit && stemHit.index !== undefined) {
      return { start: stemHit.index, end: stemHit.index + stemHit[0].length, matched: stemHit[0] }
    }
  }

  const looseIdx = sentence.toLowerCase().indexOf(trimmed.toLowerCase())
  if (looseIdx !== -1) {
    return {
      start: looseIdx,
      end: looseIdx + trimmed.length,
      matched: sentence.slice(looseIdx, looseIdx + trimmed.length),
    }
  }

  return null
}

export interface HighlightSegment {
  text: string
  highlight: boolean
}

export function highlightWordInSentence(sentence: string, word: string): HighlightSegment[] {
  const hit = findWordMatch(sentence, word)
  if (!hit) return [{ text: sentence, highlight: false }]
  const out: HighlightSegment[] = []
  if (hit.start > 0) out.push({ text: sentence.slice(0, hit.start), highlight: false })
  out.push({ text: sentence.slice(hit.start, hit.end), highlight: true })
  if (hit.end < sentence.length) out.push({ text: sentence.slice(hit.end), highlight: false })
  return out
}

export interface WordBlankExercise {
  before: string
  blank: string
  after: string
}

export function makeWordBlank(sentence: string, word: string): WordBlankExercise {
  const hit = findWordMatch(sentence, word)
  if (hit) {
    return {
      before: sentence.slice(0, hit.start),
      blank: hit.matched,
      after: sentence.slice(hit.end),
    }
  }
  return {
    before: sentence ? `${sentence} (` : '',
    blank: word,
    after: sentence ? ')' : '',
  }
}

function normalizeWordInput(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[^a-z0-9'\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function checkWordBlank(input: string, targetWord: string, matchedBlank?: string): boolean {
  const got = normalizeWordInput(input)
  if (!got) return false
  const expected = normalizeWordInput(targetWord)
  if (got === expected) return true
  if (matchedBlank && got === normalizeWordInput(matchedBlank)) return true
  const gotNoHyphen = got.replace(/-/g, ' ').replace(/\s+/g, ' ')
  const expNoHyphen = expected.replace(/-/g, ' ').replace(/\s+/g, ' ')
  return gotNoHyphen === expNoHyphen
}

export interface ChoiceOption {
  text: string
  correct: boolean
}

const FALLBACK_WORD_EN = ['coffee', 'ticket', 'receipt', 'schedule', 'friendly', 'luggage', 'polite', 'discount']
const FALLBACK_WORD_VI = ['cà phê', 'vé vào cửa', 'hóa đơn', 'lịch trình', 'thân thiện', 'hành lý', 'lịch sự', 'giảm giá']

export function buildWordChoices(
  target: Word,
  pool: Word[],
  field: 'vi' | 'word',
  count = 4,
): ChoiceOption[] {
  const correctText = target[field].trim()
  const seen = new Set<string>([correctText.toLowerCase()])
  const distractors: string[] = []

  for (const w of shuffle(pool)) {
    if (w.id === target.id) continue
    const val = w[field].trim()
    const key = val.toLowerCase()
    if (val && !seen.has(key)) {
      seen.add(key)
      distractors.push(val)
      if (distractors.length === count - 1) break
    }
  }

  const fallbacks = field === 'word' ? FALLBACK_WORD_EN : FALLBACK_WORD_VI
  for (const val of shuffle(fallbacks)) {
    if (distractors.length === count - 1) break
    const key = val.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      distractors.push(val)
    }
  }

  return shuffle([
    { text: correctText, correct: true },
    ...distractors.map(text => ({ text, correct: false })),
  ])
}

export function buildReviewWordChoices(
  target: Card,
  allCards: Card[],
  field: 'vi' | 'en',
  count = 3,
): ChoiceOption[] {
  const correctText = target[field].trim()
  const seen = new Set<string>([correctText.toLowerCase()])
  const distractors: string[] = []

  const wordPool = allCards.filter(c => c.kind === 'word' && c.id !== target.id)
  for (const c of shuffle(wordPool)) {
    const val = c[field].trim()
    const key = val.toLowerCase()
    if (val && !seen.has(key)) {
      seen.add(key)
      distractors.push(val)
      if (distractors.length === count - 1) break
    }
  }

  const fallbacks = field === 'en' ? FALLBACK_WORD_EN : FALLBACK_WORD_VI
  for (const val of shuffle(fallbacks)) {
    if (distractors.length === count - 1) break
    const key = val.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      distractors.push(val)
    }
  }

  return shuffle([
    { text: correctText, correct: true },
    ...distractors.map(text => ({ text, correct: false })),
  ])
}

export const POS_LABEL: Record<string, string> = {
  n: 'danh từ',
  v: 'động từ',
  adj: 'tính từ',
  adv: 'trạng từ',
  phr: 'cụm từ',
  prep: 'giới từ',
  pron: 'đại từ',
  conj: 'liên từ',
  interj: 'thán từ',
  det: 'hạn định từ',
}

/** The stored card for a word: existing progress kept, word fields refreshed from content. */
export async function wordCard(word: Word, situationId: string): Promise<Card> {
  const stored = await db.cards.get(word.id)
  const fields = { kind: 'word' as const, en: word.word, vi: word.vi, ipa: word.ipa, pos: word.pos, emoji: word.emoji, example: word.example, exampleVi: word.exampleVi }
  return stored
    ? { ...stored, ...fields, situationId: stored.situationId ?? situationId }
    : newCard({ id: word.id, ...fields, source: 'vocab', situationId })
}

export type WordStepKind = 'card' | 'listen' | 'meaning' | 'fill' | 'say'
export interface WordStep { word: number; kind: WordStepKind; again?: boolean }
const GROUP = 5

/**
 * Meet five words (card, then a quick choice), then fill them into their sentences in mixed order,
 * and say two of those sentences aloud. Small groups keep every word coming back a few minutes later.
 */
export function buildWordSteps(count: number): WordStep[] {
  const out: WordStep[] = []
  for (let from = 0; from < count; from += GROUP) {
    const group = Array.from({ length: Math.min(GROUP, count - from) }, (_, i) => from + i)
    for (const word of group) out.push({ word, kind: 'card' }, { word, kind: word % 2 ? 'meaning' : 'listen' })
    const mixed = shuffle(group)
    for (const word of mixed) out.push({ word, kind: 'fill' })
    for (const word of mixed.slice(0, 2)) out.push({ word, kind: 'say' })
  }
  return out
}

/** "Đã thuộc": drop what is left of this word. */
export const dropWord = (steps: WordStep[], at: number) => steps.filter((s, i) => i < at || s.word !== steps[at].word)

/** Ask a missed word again three steps later (or at the end). */
export function repeatWord(steps: WordStep[], at: number): WordStep[] {
  const s = steps[at]
  if (s.again) return steps
  const pos = Math.min(at + 4, steps.length)
  return [...steps.slice(0, pos), { ...s, again: true }, ...steps.slice(pos)]
}
