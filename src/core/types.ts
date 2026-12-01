// Content (static JSON in public/decks) -------------------------------------
export interface Chunk { text: string; vi: string }
export interface Slot { pattern: string; options: string[] } // pattern contains "___"
export interface Phrase {
  id: string            // `${situationId}-${n}`
  en: string
  vi: string            // natural Vietnamese meaning, not word-by-word
  chunks: Chunk[]       // key words/phrases inside `en`
  slots?: Slot[]
  alt?: string[]        // other natural ways to say it
}
export interface Situation {
  id: string
  title: string         // English
  titleVi: string
  emoji: string
  level: 'A2' | 'B1' | 'B2'
  category: string      // work | travel | food | social | interview | online | daily
  roleplay: { aiRole: string; userRole: string; goal: string; opener: string }
  phrases: Phrase[]
}
export type SituationMeta = Omit<Situation, 'phrases' | 'roleplay'> & { count: number }
export interface DeckIndex { situations: SituationMeta[] }

export interface VideoLine { start: number; end: number; text: string }
export interface Video { id: string; youtubeId: string; title: string; level: string; category: string; lines: VideoLine[] }
export interface VideoIndex { videos: Omit<Video, 'lines'>[] }

// User data (IndexedDB) ------------------------------------------------------
export type Source = 'lesson' | 'video' | 'ai' | 'manual'
export interface Card {
  id: string            // phrase id, or `v:${videoId}:${line}` / `u:${uuid}`
  en: string
  vi: string
  source: Source
  situationId?: string
  level: number         // 0 new .. 5
  due: number           // epoch ms
  wrong: number
  spokenDays: string[]  // distinct days the user said it right on their own
  note?: string
  createdAt: number
  updatedAt: number
}
export interface DayStat { day: string; xp: number; learned: number; reviewed: number; spoken: number; minutes: number }
export interface Settings {
  onboarded: boolean
  categories: string[]
  minutesPerDay: number
  remindAt: string      // "20:00"
  newPerDay: number
  freezes: number
}
