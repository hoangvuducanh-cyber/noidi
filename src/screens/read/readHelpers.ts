import type { ArticleMeta, ArticleTerm, Card } from '../../core/types'
import { newSavedCard } from '../../core/srs'

export const SUBJECT_ORDER: readonly string[] = [
  'comp-arch',
  'dsa',
  'os',
  'network',
  'database',
  'software-eng',
  'discrete-math',
  'linear-algebra',
  'prob-stat',
  'math-model',
] as const

export const SUBJECT_LABELS: Record<string, string> = {
  'comp-arch': 'Kiến trúc máy tính',
  'math-model': 'Mô hình hóa toán học',
  'prob-stat': 'Xác suất thống kê',
  dsa: 'Cấu trúc dữ liệu & giải thuật',
  os: 'Hệ điều hành',
  network: 'Mạng máy tính',
  database: 'Cơ sở dữ liệu',
  'linear-algebra': 'Đại số tuyến tính',
  'discrete-math': 'Toán rời rạc',
  'software-eng': 'Công nghệ phần mềm',
}

export function subjectLabel(subject: string): string {
  return SUBJECT_LABELS[subject] ?? subject
}

export interface SubjectGroup {
  subject: string
  label: string
  articles: ArticleMeta[]
}

/** Group articles dynamically by subject in a nice pedagogical order, sorted by `order` inside each subject. */
export function groupArticlesBySubject(articles: ArticleMeta[]): SubjectGroup[] {
  const bySubject = new Map<string, ArticleMeta[]>()
  for (const a of articles) {
    const list = bySubject.get(a.subject) ?? []
    list.push(a)
    bySubject.set(a.subject, list)
  }

  const orderIdx = new Map<string, number>(SUBJECT_ORDER.map((s, i) => [s, i]))
  const subjects = [...bySubject.keys()].sort((a, b) => {
    const ia = orderIdx.get(a)
    const ib = orderIdx.get(b)
    if (ia !== undefined && ib !== undefined) return ia - ib
    if (ia !== undefined) return -1
    if (ib !== undefined) return 1
    return a.localeCompare(b)
  })

  return subjects.map(subject => ({
    subject,
    label: subjectLabel(subject),
    articles: [...(bySubject.get(subject) ?? [])].sort(
      (a, b) => a.order - b.order || a.title.localeCompare(b.title),
    ),
  }))
}

/** Same slug rule as scripts/vocab.mjs: `w-${slug}`. */
export function readingTermId(term: string): string {
  return 'w-' + term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export type ParagraphSegment =
  | { kind: 'text'; text: string }
  | { kind: 'term'; text: string; term: ArticleTerm }

/**
 * Split a paragraph into plain text and matched term segments.
 * Case-insensitive, longest term first, without breaking words.
 */
export function splitParagraphByTerms(text: string, terms: readonly ArticleTerm[]): ParagraphSegment[] {
  if (!text) return []
  const cleaned: ArticleTerm[] = []
  const seen = new Set<string>()
  for (const t of terms) {
    const key = t.term.trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    cleaned.push({ ...t, term: t.term.trim() })
  }
  if (!cleaned.length) return [{ kind: 'text', text }]

  // Longest term first so multi-word phrases win over shorter sub-terms.
  cleaned.sort((a, b) => b.term.length - a.term.length)
  const lookup = new Map<string, ArticleTerm>(cleaned.map(t => [t.term.toLowerCase(), t]))

  const pattern = cleaned
    .map(t => {
      const esc = escapeRegex(t.term)
      const pre = /^[a-zA-Z0-9]/.test(t.term) ? '(?<![a-zA-Z0-9])' : ''
      const post = /[a-zA-Z0-9]$/.test(t.term) ? '(?![a-zA-Z0-9])' : ''
      return `${pre}${esc}${post}`
    })
    .join('|')

  const re = new RegExp(pattern, 'gi')
  const out: ParagraphSegment[] = []
  let lastIdx = 0
  let match: RegExpExecArray | null

  while ((match = re.exec(text)) !== null) {
    const matchedText = match[0]
    if (!matchedText) {
      re.lastIndex += 1
      continue
    }
    const start = match.index
    if (start > lastIdx) {
      out.push({ kind: 'text', text: text.slice(lastIdx, start) })
    }
    const termObj = lookup.get(matchedText.toLowerCase())
    if (termObj) {
      out.push({ kind: 'term', text: matchedText, term: termObj })
    } else {
      out.push({ kind: 'text', text: matchedText })
    }
    lastIdx = start + matchedText.length
  }

  if (lastIdx < text.length) {
    out.push({ kind: 'text', text: text.slice(lastIdx) })
  }

  return out
}

/** Extract the single sentence from a paragraph that contains `term` (trimmed). */
export function extractSentenceForTerm(paragraph: string, term: string): string {
  const clean = paragraph.trim()
  if (!clean) return ''
  const target = term.trim()
  if (!target) return clean

  // Split into sentences preserving trailing punctuation.
  const sentences = clean.match(/[^.!?]+(?:[.!?]+["”’)]*|$)/g)?.map(s => s.trim()).filter(Boolean) ?? [clean]
  const esc = escapeRegex(target)
  const pre = /^[a-zA-Z0-9]/.test(target) ? '(?<![a-zA-Z0-9])' : ''
  const post = /[a-zA-Z0-9]$/.test(target) ? '(?![a-zA-Z0-9])' : ''
  const exactRe = new RegExp(`${pre}${esc}${post}`, 'i')

  const hit = sentences.find(s => exactRe.test(s))
  if (hit) return hit
  const loose = sentences.find(s => s.toLowerCase().includes(target.toLowerCase()))
  return loose ?? clean
}

/** Build or merge a word card for a reading term, preserving existing SRS progress if stored. */
export function buildReadingWordCard(
  term: ArticleTerm,
  exampleSentence: string,
  stored?: Card,
  now = Date.now(),
): Card {
  const id = readingTermId(term.term)
  const example = exampleSentence.trim() || undefined

  if (stored) {
    return {
      ...stored,
      kind: 'word',
      en: stored.en || term.term,
      vi: stored.vi || term.vi,
      ipa: stored.ipa ?? term.ipa,
      pos: stored.pos ?? term.pos,
      note: stored.note ?? term.note,
      example: stored.example ?? example,
      updatedAt: now,
    }
  }

  const card = newSavedCard(
    {
      id,
      kind: 'word',
      en: term.term,
      vi: term.vi,
      source: 'reading',
      ...(term.ipa ? { ipa: term.ipa } : {}),
      ...(term.pos ? { pos: term.pos } : {}),
      ...(term.note ? { note: term.note } : {}),
      ...(example ? { example } : {}),
    },
    now,
  )
  return card
}

const FONT_SIZE_KEY = 'noidi.read.fontSize'
export const MIN_READ_FONT = 15
export const MAX_READ_FONT = 22
export const DEFAULT_READ_FONT = 18

export function loadReadFontSize(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): number {
  if (!storage) return DEFAULT_READ_FONT
  try {
    const n = Number(storage.getItem(FONT_SIZE_KEY))
    if (Number.isFinite(n) && n >= MIN_READ_FONT && n <= MAX_READ_FONT) return Math.round(n)
  } catch {
    // ignore storage errors
  }
  return DEFAULT_READ_FONT
}

export function saveReadFontSize(
  size: number,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return
  try {
    const clamped = Math.max(MIN_READ_FONT, Math.min(MAX_READ_FONT, Math.round(size)))
    storage.setItem(FONT_SIZE_KEY, String(clamped))
  } catch {
    // ignore storage errors
  }
}
