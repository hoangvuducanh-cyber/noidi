import {
  LEVEL_WAIT,
  MAX_LEVEL,
  dueQueue,
  levelCounts,
  nextGolden,
  untilText,
} from '../../core/srs'
import type { Card } from '../../core/types'

export const REVIEW_SESSION_CAP = 30

export type CardKindFilter = 'all' | 'word' | 'sentence'

export function filterCardsByKind(cards: Card[], filter: CardKindFilter): Card[] {
  if (filter === 'all') return cards
  if (filter === 'word') return cards.filter(c => c.kind === 'word')
  return cards.filter(c => c.kind !== 'word')
}

export type GoldenState =
  | { status: 'due'; count: number }
  | { status: 'upcoming'; at: number; count: number; waitText: string }
  | { status: 'empty' }

export function getGoldenState(cards: Card[], now = Date.now()): GoldenState {
  const due = dueQueue(cards, now)
  if (due.length > 0) {
    return { status: 'due', count: due.length }
  }
  const next = nextGolden(cards, now)
  if (next) {
    return {
      status: 'upcoming',
      at: next.at,
      count: next.count,
      waitText: untilText(next.at, now),
    }
  }
  return { status: 'empty' }
}

export function formatNextGoldenLine(at: number, count: number, now = Date.now()): string {
  const wait = untilText(at, now)
  const timing = wait === 'ngay bây giờ' ? wait : `${wait} nữa`
  return `Thời điểm vàng tiếp theo: ${timing} · ${count} thẻ`
}

export function formatLevelChange(
  prevLevel: number,
  newLevel: number,
  due: number,
  now = Date.now(),
): string {
  const wait = untilText(due, now)
  const suffix = wait === 'ngay bây giờ' ? 'ôn lại ngay' : `ôn lại sau ${wait}`
  return `Cấp ${prevLevel} → ${newLevel} · ${suffix}`
}

export function sliceReviewQueue(
  cards: Card[],
  now = Date.now(),
  cap = REVIEW_SESSION_CAP,
): { batch: Card[]; remaining: number; totalDue: number } {
  const allDue = dueQueue(cards, now)
  const batch = allDue.slice(0, cap)
  return {
    batch,
    remaining: Math.max(0, allDue.length - batch.length),
    totalDue: allDue.length,
  }
}

export type LevelTile = 'pink' | 'peach' | 'gold' | 'sky' | 'mint'

export interface LevelMeta {
  level: number
  waitMs: number
  waitLabel: string
  title: string
  description: string
  tile: LevelTile
  colorVar: string
  softVar: string
}

const LEVEL_COPY: ReadonlyArray<{
  title: string
  description: string
  tile: LevelTile
  colorVar: string
  softVar: string
}> = [
  {
    title: 'Mới làm quen',
    description: 'Não vừa tiếp xúc lần đầu — nhắc lại sớm để giữ ấn tượng.',
    tile: 'pink',
    colorVar: 'var(--t-pink-edge)',
    softVar: 'var(--t-pink)',
  },
  {
    title: 'Bắt đầu nhớ',
    description: 'Ôn lại sau một giấc ngủ để củng cố đường dẫn trí nhớ.',
    tile: 'peach',
    colorVar: 'var(--t-peach-edge)',
    softVar: 'var(--t-peach)',
  },
  {
    title: 'Khá chắc rồi',
    description: 'Nhớ tương đối vững — bắt đầu giãn nhịp để luyện tự nhớ lại.',
    tile: 'gold',
    colorVar: 'var(--t-gold-edge)',
    softVar: 'var(--t-gold)',
  },
  {
    title: 'Nhớ rất tốt',
    description: 'Phản xạ nhanh và tự nhiên, sắp chuyển vào trí nhớ dài hạn.',
    tile: 'sky',
    colorVar: 'var(--t-sky-edge)',
    softVar: 'var(--t-sky)',
  },
  {
    title: 'Thuộc nằm lòng',
    description: 'Đã vào trí nhớ dài hạn! Mỗi lần ôn đúng tiếp theo thời gian chờ sẽ tự nhân đôi (tối đa 180 ngày).',
    tile: 'mint',
    colorVar: 'var(--t-mint-edge)',
    softVar: 'var(--t-mint)',
  },
]

export function getLevelMetas(): LevelMeta[] {
  return LEVEL_WAIT.slice(0, MAX_LEVEL).map((waitMs, idx) => {
    const copy = LEVEL_COPY[idx] ?? LEVEL_COPY[LEVEL_COPY.length - 1]
    const baseWait = untilText(waitMs, 0)
    const waitLabel = idx === MAX_LEVEL - 1 ? `${baseWait}+` : baseWait
    return {
      level: idx + 1,
      waitMs,
      waitLabel,
      title: copy.title,
      description: copy.description,
      tile: copy.tile,
      colorVar: copy.colorVar,
      softVar: copy.softVar,
    }
  })
}

export function computeBarHeights(counts: number[], previousCounts?: number[]): {
  max: number
  currentPct: number[]
  previousPct: number[] | null
  deltas: number[] | null
} {
  const allVals = previousCounts ? [...counts, ...previousCounts] : counts
  const max = Math.max(1, ...allVals)
  const toPct = (n: number) => (n <= 0 ? 8 : Math.max(18, Math.round((n / max) * 100)))
  return {
    max,
    currentPct: counts.map(toPct),
    previousPct: previousCounts ? previousCounts.map(toPct) : null,
    deltas: previousCounts ? counts.map((n, i) => n - (previousCounts[i] ?? 0)) : null,
  }
}

export function getCountsPair(cards: Card[], previousCards?: Card[]): {
  counts: number[]
  previousCounts: number[] | undefined
} {
  return {
    counts: levelCounts(cards),
    previousCounts: previousCards ? levelCounts(previousCards) : undefined,
  }
}
