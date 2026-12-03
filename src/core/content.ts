import type { Article, DeckIndex, ReadingIndex, Situation, Video, VideoIndex, VocabSet } from './types'

const base = import.meta.env.BASE_URL
const cache = new Map<string, Promise<unknown>>()
function get<T>(path: string): Promise<T> {
  if (!cache.has(path)) cache.set(path, fetch(base + path).then(r => {
    if (!r.ok) throw new Error(`Không tải được ${path}`)
    return r.json()
  }))
  return cache.get(path) as Promise<T>
}

export const loadDeckIndex = () => get<DeckIndex>('decks/index.json')
export const loadSituation = (id: string) => get<Situation>(`decks/${id}.json`)
export const loadVocab = (situationId: string) => get<VocabSet>(`vocab/${situationId}.json`)
export const loadVideoIndex = () => get<VideoIndex>('videos/index.json')
export const loadVideo = (id: string) => get<Video>(`videos/${id}.json`)
export const loadReadingIndex = () => get<ReadingIndex>('reading/index.json')
export const loadArticle = (id: string) => get<Article>(`reading/${id}.json`)
