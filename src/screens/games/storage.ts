const CAFE_BEST_KEY = 'noidi_game_cafe_best'
const STAMPS_KEY = 'stamps'
const TOPIC_KEY = 'noidi_game_topic'

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    /* ignore storage quota / private mode errors */
  }
}

export function getCafeBest(): number {
  const raw = safeGet(CAFE_BEST_KEY)
  const parsed = raw ? Number(raw) : 0
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0
}

export function saveCafeBest(score: number): { best: number; isNewBest: boolean } {
  const clean = Math.max(0, Math.floor(score))
  const prev = getCafeBest()
  if (clean > prev) {
    safeSet(CAFE_BEST_KEY, String(clean))
    return { best: clean, isNewBest: true }
  }
  return { best: prev, isNewBest: false }
}

/**
 * Postcard stamps earned in "Câu đèn ở bến cảng" (3 stars on a topic).
 * Stored under localStorage key 'stamps'. Supports both Record<string, number> and string[].
 */
export function getStamps(): Record<string, number> {
  const raw = safeGet(STAMPS_KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const out: Record<string, number> = {}
      for (const id of parsed) if (typeof id === 'string' && id) out[id] = 1
      return out
    }
    if (parsed && typeof parsed === 'object') {
      const out: Record<string, number> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (k && typeof v === 'number' && Number.isFinite(v)) out[k] = v
      }
      return out
    }
  } catch {
    /* ignore corrupt value */
  }
  return {}
}

export function awardStamp(topicId: string, now = Date.now()): { stamps: Record<string, number>; isNew: boolean } {
  const stamps = getStamps()
  if (!topicId) return { stamps, isNew: false }
  const isNew = !(topicId in stamps)
  if (isNew) {
    stamps[topicId] = now
    safeSet(STAMPS_KEY, JSON.stringify(stamps))
  }
  return { stamps, isNew }
}

export function getSavedTopic(): string | null {
  return safeGet(TOPIC_KEY)
}

export function saveTopic(topicId: string): void {
  safeSet(TOPIC_KEY, topicId)
}
