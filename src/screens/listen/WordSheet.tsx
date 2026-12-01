import { useEffect, useState } from 'react'
import { define, type Definition } from '../../core/ai'
import { saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { newCard } from '../../core/srs'

interface Props {
  word: string
  context: string
  onClose: () => void
  onSaved: () => void
}

export default function WordSheet({ word, context, onClose, onSaved }: Props) {
  const [data, setData] = useState<Definition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savedSet, setSavedSet] = useState<Record<string, boolean>>({})

  useEffect(() => {
    let active = true
    define(word, context)
      .then(res => {
        if (!active) return
        setData(res)
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tra được từ này')
        setLoading(false)
      })
    return () => { active = false }
  }, [word, context])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleSaveExample(en: string, vi: string, key: string) {
    await saveCard(newCard({ id: `u:${crypto.randomUUID()}`, en, vi, source: 'video' }))
    sfx.correct()
    setSavedSet(prev => ({ ...prev, [key]: true }))
    onSaved()
  }

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Tra từ ${word}`}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="sheet-panel stack">
        <div className="row">
          <div className="grow">
            <div className="row">
              <strong className="big hl">{data?.term ?? word}</strong>
              {data?.ipa && <span className="tag">{data.ipa}</span>}
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Nghe phát âm ${word}`}
            onClick={() => void speak(word)}
          >
            🔊
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Đóng"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <p className="muted small">Trong câu: “{context}”</p>

        {loading && <p className="muted">Đang tra nghĩa…</p>}
        {error && <p className="no">{error}</p>}

        {!loading && !error && data && (
          <div className="stack">
            <div className="sheet-meaning-card">
              <div className="muted small">Nghĩa tiếng Việt</div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{data.vi}</div>
            </div>

            {data.collocations.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                <div className="muted small">Cụm từ hay đi kèm</div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {data.collocations.map(c => (
                    <button
                      key={c}
                      type="button"
                      className="chip"
                      onClick={() => void speak(c)}
                    >
                      🔊 {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {data.examples.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                <div className="muted small">Ví dụ giao tiếp</div>
                {data.examples.map((ex, i) => {
                  const key = `${i}:${ex.en}`
                  const isSaved = !!savedSet[key]
                  return (
                    <div key={key} className="card stack" style={{ gap: 8 }}>
                      <div className="row" style={{ alignItems: 'flex-start' }}>
                        <div className="grow">
                          <div style={{ fontWeight: 650 }}>{ex.en}</div>
                          {ex.vi && <div className="muted small">{ex.vi}</div>}
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Nghe câu ví dụ"
                          onClick={() => void speak(ex.en)}
                        >
                          🔊
                        </button>
                      </div>
                      <button
                        type="button"
                        className={`btn ${isSaved ? 'good' : 'ghost'}`}
                        style={{ minHeight: 44 }}
                        disabled={isSaved}
                        onClick={() => void handleSaveExample(ex.en, ex.vi, key)}
                      >
                        {isSaved ? '✓ Đã lưu câu này' : '+ Lưu câu ví dụ'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {data.examples.length === 0 && (
              <button
                type="button"
                className={`btn ${savedSet['ctx'] ? 'good' : 'primary'} block`}
                disabled={!!savedSet['ctx']}
                onClick={() => void handleSaveExample(context, '', 'ctx')}
              >
                {savedSet['ctx'] ? '✓ Đã lưu câu gốc' : '+ Lưu câu chứa từ này'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
