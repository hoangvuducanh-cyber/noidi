import { useEffect, useState } from 'react'
import { AiError, define, type Definition } from '../core/ai'
import { saveCard } from '../core/db'
import { sfx } from '../core/fx'
import { speak } from '../core/speech'
import { newSavedCard } from '../core/srs'
import type { Source } from '../core/types'
import Icon from './Icon'
import { SpeakerButton } from './Session'
import Sheet from './Sheet'

/** Meaning of any tapped word, with everyday sentences that can be saved for review. */
export default function WordSheet({ word, context, source, onClose }: { word: string; context: string; source: Source; onClose: () => void }) {
  const [data, setData] = useState<Definition | null>(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  useEffect(() => {
    let active = true
    define(word, context).then(d => { if (active) { setData(d); setError('') } }, err => { if (active) setError(err instanceof AiError ? err.message : 'Chưa tra được từ này.') })
    return () => { active = false }
  }, [word, context, round])

  async function save(ex: { en: string; vi: string }) {
    setSaved(s => new Set(s).add(ex.en))
    await saveCard(newSavedCard({ id: `u:${crypto.randomUUID()}`, en: ex.en, vi: ex.vi, source }))
    sfx.correct()
  }
  return (
    <Sheet title={data?.term ?? word} onClose={onClose}>
      <div className="row"><p className="nd-sub grow">{data?.ipa ?? `Trong câu: ${context}`}</p><SpeakerButton text={word} /></div>
      {error ? <><p className="sp-error" role="alert">{error}</p><button type="button" className="btn block" onClick={() => setRound(r => r + 1)}>Thử lại</button></>
        : !data ? <div className="skeletons" aria-label="Đang tra nghĩa"><i /><i /></div>
          : <>
            <p className="nd-prompt">{data.vi}</p>
            {data.examples.length > 0 && (
              <ul className="fin-list">
                {data.examples.map(ex => (
                  <li key={ex.en}>
                    <div className="grow"><strong lang="en">{ex.en}</strong><span>{ex.vi}</span></div>
                    <SpeakerButton text={ex.en} />
                    <button type="button" className={`icon-btn${saved.has(ex.en) ? ' ok' : ''}`} disabled={saved.has(ex.en)} aria-label={saved.has(ex.en) ? 'Đã lưu' : 'Lưu câu này để ôn'} onClick={() => void save(ex)}><Icon name={saved.has(ex.en) ? 'check' : 'plus'} /></button>
                  </li>
                ))}
              </ul>
            )}
            {data.collocations.length > 0 && <>
              <h3 style={{ margin: 0 }}>Hay đi cùng</h3>
              <div className="nd-chip-wrap">{data.collocations.map(c => <button key={c} type="button" className="chip" onClick={() => void speak(c)}><Icon name="speaker" size={17} />{c}</button>)}</div>
            </>}
          </>}
    </Sheet>
  )
}
