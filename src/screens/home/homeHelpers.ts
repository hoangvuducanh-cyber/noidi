import type { Card, DayStat, SituationMeta } from '../../core/types'
import type { HeroVariant } from './HeroScene'

export function getTimeGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'CHÀO BUỔI SÁNG'
  if (hour >= 12 && hour < 18) return 'CHÀO BUỔI CHIỀU'
  return 'CHÀO BUỔI TỐI'
}

export type HomeModeId = 'review' | 'learn' | 'vocab' | 'listen' | 'read' | 'talk'

export function pickHeroVariant(category?: string): HeroVariant {
  if (category === 'travel') return 'airport'
  if (category === 'shopping') return 'market'
  if (category === 'work' || category === 'online' || category === 'interview') return 'bookshop'
  return 'cafe'
}

export interface ContinueAction {
  to: string
  title: string
  subtitle: string
  buttonLabel: string
}

export function pickContinueAction(
  nextSituation: SituationMeta | undefined,
  unlearnedTopicWords: number,
  startedSentencesCount: number,
): ContinueAction {
  if (!nextSituation) {
    return {
      to: '/library',
      title: 'Khám phá thêm chủ đề',
      subtitle: 'Bạn đã đi hết lộ trình chính rồi!',
      buttonLabel: 'Mở thư viện →',
    }
  }
  if (startedSentencesCount === 0 && unlearnedTopicWords > 0) {
    return {
      to: `/vocab/${nextSituation.id}/learn`,
      title: nextSituation.titleVi,
      subtitle: `${nextSituation.emoji} ${unlearnedTopicWords} từ mới trước khi nói câu`,
      buttonLabel: 'Học tiếp →',
    }
  }
  return {
    to: `/learn/${nextSituation.id}`,
    title: nextSituation.titleVi,
    subtitle: `${nextSituation.emoji} ${nextSituation.title}`,
    buttonLabel: 'Học tiếp →',
  }
}

export interface DailyChecklistState {
  review: boolean
  lesson: boolean
  speak: boolean
  doneCount: number
  allDone: boolean
}

export function getDailyChecklist(dueCount: number, todayStat?: DayStat): DailyChecklistState {
  const review = dueCount === 0 || (todayStat?.reviewed ?? 0) > 0
  const lesson = (todayStat?.learned ?? 0) > 0
  const speak = (todayStat?.spoken ?? 0) > 0
  const doneCount = Number(review) + Number(lesson) + Number(speak)
  return {
    review,
    lesson,
    speak,
    doneCount,
    allDone: doneCount === 3,
  }
}

export function formatSealDate(todayStr: string): string {
  const parts = todayStr.split('-')
  if (parts.length !== 3) return todayStr
  const [y, m, d] = parts
  return `${d}·${m}·${y}`
}

const DAILY_SEAL_KEY = 'noidi.dailySeal'

export function claimDailySealConfetti(
  todayStr: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): boolean {
  if (!storage) return false
  try {
    if (storage.getItem(DAILY_SEAL_KEY) === todayStr) return false
    storage.setItem(DAILY_SEAL_KEY, todayStr)
    return true
  } catch {
    return false
  }
}

export type PathNodeStatus = 'completed' | 'current' | 'upcoming' | 'locked'

export interface PathNode {
  situation: SituationMeta
  status: PathNodeStatus
  learned: number
  total: number
  pct: number
}

export function orderSituationsForPath(
  situations: SituationMeta[],
  preferredCategories: string[],
): SituationMeta[] {
  if (!preferredCategories.length) return [...situations]
  const pref = new Set(preferredCategories)
  const first: SituationMeta[] = []
  const rest: SituationMeta[] = []
  for (const s of situations) {
    if (pref.has(s.category)) first.push(s)
    else rest.push(s)
  }
  return [...first, ...rest]
}

export function countLearnedSentencesBySituation(sentenceCards: Card[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const c of sentenceCards) {
    if (c.situationId && c.level > 0) {
      map.set(c.situationId, (map.get(c.situationId) ?? 0) + 1)
    }
  }
  return map
}

export function buildLearningPath(
  situations: SituationMeta[],
  sentenceCards: Card[],
  preferredCategories: string[],
  limit = 8,
): { nodes: PathNode[]; completedTotal: number; totalSituations: number } {
  const ordered = orderSituationsForPath(situations, preferredCategories)
  const learnedMap = countLearnedSentencesBySituation(sentenceCards)

  let completedTotal = 0
  let unfinishedSeen = 0
  let currentIdx = -1

  const allNodes: PathNode[] = ordered.map((s, idx) => {
    const learned = Math.min(learnedMap.get(s.id) ?? 0, s.count)
    const pct = s.count > 0 ? Math.round((learned / s.count) * 100) : 0
    const isCompleted = s.count > 0 && learned >= s.count
    if (isCompleted) {
      completedTotal += 1
      return { situation: s, status: 'completed', learned, total: s.count, pct: 100 }
    }
    let status: PathNodeStatus
    if (unfinishedSeen === 0) {
      status = 'current'
      currentIdx = idx
    } else if (unfinishedSeen <= 2) {
      status = 'upcoming'
    } else {
      status = 'locked'
    }
    unfinishedSeen += 1
    return { situation: s, status, learned, total: s.count, pct }
  })

  if (allNodes.length <= limit) {
    return { nodes: allNodes, completedTotal, totalSituations: ordered.length }
  }

  let start = 0
  if (currentIdx > 2) {
    start = Math.min(currentIdx - 2, allNodes.length - limit)
  } else if (currentIdx === -1) {
    start = Math.max(0, allNodes.length - limit)
  }

  return {
    nodes: allNodes.slice(start, start + limit),
    completedTotal,
    totalSituations: ordered.length,
  }
}
