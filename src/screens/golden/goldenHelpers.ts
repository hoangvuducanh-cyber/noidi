import { LEVEL_WAIT, MAX_LEVEL, dueQueue, untilText } from '../../core/srs'
import type { Card } from '../../core/types'

export const REVIEW_SESSION_CAP = 30

/** "Cấp 2 lên 3, ôn lại sau 3 ngày" */
export function formatLevelChange(prev: number, next: number, due: number, now = Date.now()): string {
  const move = next > prev ? `Cấp ${prev} lên ${next}` : next < prev ? `Lùi từ cấp ${prev} về ${next}` : `Giữ cấp ${next}`
  return `${move}, ôn lại sau ${untilText(due, now)}`
}

export function sliceReviewQueue(cards: Card[], now = Date.now(), cap = REVIEW_SESSION_CAP): { batch: Card[]; remaining: number; totalDue: number } {
  const all = dueQueue(cards, now)
  const batch = all.slice(0, cap)
  return { batch, remaining: all.length - batch.length, totalDue: all.length }
}

const TITLES = ['Mới làm quen', 'Bắt đầu nhớ', 'Khá chắc rồi', 'Nhớ rất tốt', 'Thuộc nằm lòng']
export interface LevelMeta { level: number; title: string; waitLabel: string }
export const getLevelMetas = (): LevelMeta[] => LEVEL_WAIT.map((ms, i) => ({
  level: i + 1, title: TITLES[i], waitLabel: untilText(ms, 0) + (i === MAX_LEVEL - 1 ? ', rồi cứ đúng là gấp đôi' : ''),
}))
