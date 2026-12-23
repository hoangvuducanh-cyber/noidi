import type { Card, DayStat, SituationMeta } from '../../core/types'

export type DayPart = 'morning' | 'afternoon' | 'evening'
export const dayPart = (hour: number): DayPart => (hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening')

export interface Checklist { review: boolean; lesson: boolean; speak: boolean; done: number }
export function dailyChecklist(due: number, stat?: DayStat): Checklist {
  const review = due === 0 || (stat?.reviewed ?? 0) > 0
  const lesson = (stat?.learned ?? 0) > 0
  const speak = (stat?.spoken ?? 0) > 0
  return { review, lesson, speak, done: Number(review) + Number(lesson) + Number(speak) }
}

/** Sentences learned per situation. Words are counted elsewhere: a finished word list is not a finished lesson. */
export function learnedSentences(cards: Card[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const c of cards) if (c.kind !== 'word' && c.situationId && c.level > 0) map.set(c.situationId, (map.get(c.situationId) ?? 0) + 1)
  return map
}

export interface PathNode { situation: SituationMeta; status: 'done' | 'current' | 'next'; learned: number }

/**
 * One path, used everywhere: finished situations, then the current one (already started, else the first of the learner's
 * chosen topics), then the rest with chosen topics first.
 */
export function learningPath(situations: SituationMeta[], cards: Card[], preferred: string[]): PathNode[] {
  const learned = learnedSentences(cards)
  const got = (s: SituationMeta) => Math.min(learned.get(s.id) ?? 0, s.count)
  const pref = new Set(preferred)
  const done = situations.filter(s => s.count > 0 && got(s) >= s.count)
  const open = situations.filter(s => !done.includes(s))
  const ordered = [...open.filter(s => pref.has(s.category)), ...open.filter(s => !pref.has(s.category))]
  const current = ordered.find(s => got(s) > 0) ?? ordered[0]
  const node = (status: PathNode['status']) => (situation: SituationMeta): PathNode => ({ situation, status, learned: got(situation) })
  return [...done.map(node('done')), ...(current ? [node('current')(current)] : []), ...ordered.filter(s => s !== current).map(node('next'))]
}

/** The slice of the path worth showing: one finished stop, the current one and what follows. */
export function pathWindow(path: PathNode[], size = 5): PathNode[] {
  const at = path.findIndex(n => n.status === 'current')
  if (at < 0) return path.slice(-size)
  return path.slice(Math.max(0, at - 1), Math.max(0, at - 1) + size)
}

/** True only the first time it is asked on a given day. */
export function claimToday(day: string, storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try {
    if (!storage || storage.getItem('noidi.dailySeal') === day) return false
    storage.setItem('noidi.dailySeal', day)
    return true
  } catch { return false }
}
