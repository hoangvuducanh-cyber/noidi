const CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "he's": 'he is', "she's": 'she is',
  "it's": 'it is', "that's": 'that is', "there's": 'there is', "what's": 'what is', "let's": 'let us',
  "i've": 'i have', "you've": 'you have', "we've": 'we have', "they've": 'they have',
  "i'll": 'i will', "you'll": 'you will', "we'll": 'we will', "it'll": 'it will', "they'll": 'they will',
  "i'd": 'i would', "you'd": 'you would', "we'd": 'we would', "they'd": 'they would',
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'can not', cannot: 'can not',
  "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not',
  "couldn't": 'could not', "shouldn't": 'should not', "wouldn't": 'would not', "haven't": 'have not', "hasn't": 'has not',
  "how's": 'how is', "where's": 'where is', "who's": 'who is', "here's": 'here is', "when's": 'when is', "why's": 'why is',
  "that'll": 'that will', "there'll": 'there will', "that'd": 'that would', "it'd": 'it would', "there'd": 'there would',
  "should've": 'should have', "could've": 'could have', "would've": 'would have', "might've": 'might have', "must've": 'must have',
  "hadn't": 'had not', "mustn't": 'must not', "needn't": 'need not',
  gonna: 'going to', wanna: 'want to', gotta: 'got to',
}

/** Lowercase, unify quotes, expand contractions, drop punctuation -> word list. */
export function words(s: string): string[] {
  const norm = s.toLowerCase().replace(/[‘’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ')
  return norm.split(/\s+/).filter(Boolean).flatMap(w => (CONTRACTIONS[w] ?? w.replace(/'/g, '')).split(' ')).filter(Boolean)
}

export interface WordMark { word: string; ok: boolean }

/** Mark each expected word as hit/missed via LCS alignment with the attempt. */
export function diff(expected: string, attempt: string): { marks: WordMark[]; score: number } {
  const a = words(expected), b = words(attempt)
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const marks: WordMark[] = []
  let i = 0, j = 0
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { marks.push({ word: a[i], ok: true }); i++; j++ }
    else if (j < b.length && dp[i][j + 1] >= dp[i + 1][j]) j++
    else { marks.push({ word: a[i], ok: false }); i++ }
  }
  const hits = marks.filter(m => m.ok).length
  return { marks, score: hits / (Math.max(a.length, b.length) || 1) }
}

/** The same marks on the sentence as it is written ("how's", not "hows"). */
export function markWords(expected: string, attempt: string): WordMark[] {
  const { marks } = diff(expected, attempt)
  let at = 0
  return expected.split(/\s+/).flatMap(raw => {
    const n = words(raw).length
    if (!n) return []
    const ok = marks.slice(at, at + n).every(m => m.ok)
    at += n
    return [{ word: raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), ok }]
  })
}

export const sameSentence = (a: string, b: string) => words(a).join(' ') === words(b).join(' ')

/** Split a sentence into tiles for the "ráp câu" (build the sentence) exercise. */
export function toTiles(en: string): string[] {
  const t = en.split(/\s+/).filter(Boolean)
  const size = t.length <= 6 ? 1 : t.length <= 12 ? 2 : 3
  const out: string[] = []
  for (let i = 0; i < t.length; i += size) out.push(t.slice(i, i + size).join(' '))
  return out
}

export const shuffle = <T,>(xs: T[]): T[] => xs.map(x => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(p => p[1])

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
