export const CATEGORY_LABELS: Record<string, string> = {
  food: 'Ăn uống',
  travel: 'Du lịch',
  work: 'Công việc',
  social: 'Bạn bè',
  interview: 'Phỏng vấn',
  online: 'Họp online',
  daily: 'Hằng ngày',
  shopping: 'Mua sắm',
  health: 'Sức khỏe',
  'it-work': 'IT: sếp và team',
  'it-school': 'IT: thầy cô, lớp học',
  'it-friends': 'IT: bạn quốc tế',
}

export const CATEGORY_ORDER = [
  'it-work',
  'it-school',
  'it-friends',
  'food',
  'daily',
  'travel',
  'social',
  'shopping',
  'work',
  'online',
  'interview',
  'health',
] as const

export const CATEGORY_EMOJI: Record<string, string> = {
  food: '🍜',
  travel: '✈️',
  work: '💼',
  social: '👋',
  interview: '🎯',
  online: '💻',
  daily: '☀️',
  shopping: '🛍️',
  health: '🩺',
  'it-work': '🧑‍💻',
  'it-school': '🎓',
  'it-friends': '🌏',
}

export type PastelTile = 'gold' | 'pink' | 'sky' | 'mint' | 'lav' | 'peach'

export const CATEGORY_TILE: Record<string, PastelTile> = {
  food: 'peach',
  travel: 'sky',
  work: 'lav',
  social: 'pink',
  interview: 'gold',
  online: 'sky',
  daily: 'mint',
  shopping: 'peach',
  health: 'mint',
  'it-work': 'sky',
  'it-school': 'gold',
  'it-friends': 'pink',
}

export function categoryTile(category: string): PastelTile {
  return CATEGORY_TILE[category] ?? 'sky'
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}
