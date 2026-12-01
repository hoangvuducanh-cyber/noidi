import type { Card, Chunk, Phrase, SituationMeta } from '../../core/types'
import { shuffle, words } from '../../core/text'

export interface TextSegment {
  text: string
  chunk?: Chunk
}

export function segmentChunks(en: string, chunks: Chunk[]): TextSegment[] {
  if (!chunks.length) return [{ text: en }]

  const lower = en.toLowerCase()
  const matches: { start: number; end: number; chunk: Chunk }[] = []

  const sorted = [...chunks]
    .filter(c => c.text.trim().length > 0)
    .sort((a, b) => b.text.length - a.text.length)

  for (const chunk of sorted) {
    const needle = chunk.text.toLowerCase()
    let from = 0
    while (from < lower.length) {
      const idx = lower.indexOf(needle, from)
      if (idx === -1) break
      const end = idx + needle.length
      const overlaps = matches.some(m => idx < m.end && end > m.start)
      if (!overlaps) {
        matches.push({ start: idx, end, chunk })
        break
      }
      from = idx + 1
    }
  }

  matches.sort((a, b) => a.start - b.start)
  const out: TextSegment[] = []
  let cursor = 0
  for (const m of matches) {
    if (m.start > cursor) out.push({ text: en.slice(cursor, m.start) })
    out.push({ text: en.slice(m.start, m.end), chunk: m.chunk })
    cursor = m.end
  }
  if (cursor < en.length) out.push({ text: en.slice(cursor) })
  return out
}

export interface BlankExercise {
  before: string
  blank: string
  after: string
  hintVi?: string
}

export function makeBlankExercise(phrase: Phrase): BlankExercise {
  const lower = phrase.en.toLowerCase()
  for (const c of phrase.chunks) {
    const idx = lower.indexOf(c.text.toLowerCase())
    if (idx !== -1) {
      return {
        before: phrase.en.slice(0, idx),
        blank: phrase.en.slice(idx, idx + c.text.length),
        after: phrase.en.slice(idx + c.text.length),
        hintVi: c.vi,
      }
    }
  }

  const parts = phrase.en.split(/\s+/)
  const targetIdx = Math.min(Math.max(1, Math.floor(parts.length / 2)), parts.length - 1)
  const target = parts[targetIdx] ?? phrase.en
  const clean = target.replace(/[?.!,]+$/, '')
  const punct = target.slice(clean.length)
  return {
    before: parts.slice(0, targetIdx).join(' ') + (targetIdx > 0 ? ' ' : ''),
    blank: clean,
    after: punct + (targetIdx < parts.length - 1 ? ' ' + parts.slice(targetIdx + 1).join(' ') : ''),
  }
}

export function checkBlank(answer: string, expected: string): boolean {
  const a = words(answer)
  const b = words(expected)
  return a.length > 0 && a.length === b.length && a.every((w, i) => w === b[i])
}

export function shuffleDistinct<T>(items: T[]): T[] {
  if (items.length <= 1) return [...items]
  for (let attempt = 0; attempt < 6; attempt++) {
    const next = shuffle(items)
    if (next.some((item, i) => item !== items[i])) return next
  }
  return [...items.slice(1), items[0]]
}

const FALLBACK_EN = [
  'Could you say that again, please?',
  'How much is it?',
  'I would like a coffee, please.',
  'Nice to meet you!',
  'Where is the nearest station?',
  'Can I pay by card?',
]

const FALLBACK_VI = [
  'Bạn nói lại giúp mình được không?',
  'Cái này bao nhiêu tiền vậy?',
  'Cho mình một ly cà phê nhé.',
  'Rất vui được gặp bạn!',
  'Nhà ga gần nhất ở đâu vậy?',
  'Mình trả bằng thẻ được không?',
]

export function buildChoices(
  target: Card,
  pool: Card[],
  field: 'en' | 'vi',
): { text: string; correct: boolean }[] {
  const correctText = target[field]
  const seen = new Set<string>([correctText.toLowerCase().trim()])
  const distractors: string[] = []

  for (const c of shuffle(pool)) {
    if (c.id === target.id) continue
    const val = c[field].trim()
    const key = val.toLowerCase()
    if (val && !seen.has(key)) {
      seen.add(key)
      distractors.push(val)
      if (distractors.length === 2) break
    }
  }

  const fallbacks = field === 'en' ? FALLBACK_EN : FALLBACK_VI
  for (const val of shuffle(fallbacks)) {
    if (distractors.length === 2) break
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

export function pickNextSituation(
  situations: SituationMeta[],
  cards: Card[],
  preferredCategories: string[],
): SituationMeta | undefined {
  if (!situations.length) return undefined

  const learnedBySit = new Map<string, number>()
  for (const c of cards) {
    if (c.situationId && c.level > 0) {
      learnedBySit.set(c.situationId, (learnedBySit.get(c.situationId) ?? 0) + 1)
    }
  }

  const unfinished = situations.filter(s => (learnedBySit.get(s.id) ?? 0) < s.count)
  if (!unfinished.length) return undefined

  const inProgress = unfinished.find(s => (learnedBySit.get(s.id) ?? 0) > 0)
  if (inProgress) return inProgress

  if (preferredCategories.length > 0) {
    const prefSet = new Set(preferredCategories)
    const matched = unfinished.find(s => prefSet.has(s.category))
    if (matched) return matched
  }

  return unfinished[0]
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function cardsToCsv(cards: Card[]): string {
  const header = 'en,vi,note'
  const rows = cards.map(c =>
    [escapeCsvCell(c.en), escapeCsvCell(c.vi), escapeCsvCell(c.note ?? '')].join(','),
  )
  return '\uFEFF' + [header, ...rows].join('\r\n')
}
