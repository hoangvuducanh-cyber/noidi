import { useMemo, useState } from 'react'
import { sfx } from '../../core/fx'
import type { Phrase } from '../../core/types'
import { segmentChunks } from './lessonHelpers'

/** The sentence with its key chunks marked. With `tap`, a chunk opens its meaning. */
export default function PhraseText({ phrase, tap = false }: { phrase: Phrase; tap?: boolean }) {
  const segments = useMemo(() => segmentChunks(phrase.en, phrase.chunks), [phrase])
  const [open, setOpen] = useState<string | null>(null)
  const chunk = phrase.chunks.find(c => c.text === open)
  return (
    <>
      <p className="nd-phrase-en" lang="en">
        {segments.map((s, i) => !s.chunk ? <span key={i}>{s.text}</span> : tap
          ? <button key={i} type="button" className={`nd-chunk-btn hl${open === s.chunk.text ? ' active' : ''}`} aria-expanded={open === s.chunk.text}
              onClick={() => { sfx.flip(); setOpen(o => (o === s.chunk!.text ? null : s.chunk!.text)) }}>{s.text}</button>
          : <span key={i} className="hl">{s.text}</span>)}
      </p>
      {tap && phrase.chunks.length > 0 && (
        <p className={`nd-gloss${chunk ? ' on' : ''}`} role="status">
          {chunk ? <><strong lang="en">{chunk.text}</strong> nghĩa là {chunk.vi}</> : 'Chạm cụm tô vàng để xem nghĩa'}
        </p>
      )}
    </>
  )
}
