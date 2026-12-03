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
  'it-work': 'IT · Sếp & team',
  'it-school': 'IT · Thầy cô & lớp',
  'it-friends': 'IT · Bạn quốc tế',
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

export type CategoryTone = 'accent' | 'sun' | 'orange' | 'purple' | 'good'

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

export const CATEGORY_TONE: Record<string, CategoryTone> = {
  food: 'orange',
  daily: 'sun',
  travel: 'accent',
  social: 'purple',
  shopping: 'orange',
  work: 'accent',
  online: 'purple',
  interview: 'sun',
  health: 'good',
  'it-work': 'accent',
  'it-school': 'sun',
  'it-friends': 'purple',
}

export function categoryTone(category: string): CategoryTone {
  return CATEGORY_TONE[category] ?? 'accent'
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

export function greetingByHour(hour: number): string {
  if (hour >= 5 && hour < 11) return 'Chào buổi sáng ☀️'
  if (hour >= 11 && hour < 14) return 'Chào buổi trưa 🌤️'
  if (hour >= 14 && hour < 18) return 'Chào buổi chiều 🌇'
  return 'Chào buổi tối 🌙'
}
