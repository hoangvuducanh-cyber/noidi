import { highlightWordInSentence } from './vocabHelpers'

export function LevelDots({ level, max = 5, said = false }: { level: number; max?: number; said?: boolean }) {
  return <span className={`mv-dots${said ? ' said' : ''}`} role="img" aria-label={`Cấp nhớ ${level} trên ${max}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>
}

export function HighlightedSentence({ sentence, word }: { sentence: string; word: string }) {
  return <>{highlightWordInSentence(sentence, word).map((seg, i) => <span key={i} className={seg.highlight ? 'hl' : undefined}>{seg.text}</span>)}</>
}
