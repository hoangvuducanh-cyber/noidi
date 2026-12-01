import { useMemo, useState } from 'react'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { speak } from '../../core/speech'
import { sameSentence, toTiles } from '../../core/text'
import type { Chunk, Phrase } from '../../core/types'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'
import WordMarks from './WordMarks'
import { checkBlank, makeBlankExercise, segmentChunks, shuffleDistinct } from './lessonHelpers'

/* Step A: Nghe & hiểu */
export function StepListen({ phrase, onNext }: { phrase: Phrase; onNext: () => void }) {
  const [selectedChunk, setSelectedChunk] = useState<Chunk | null>(null)
  const [played, setPlayed] = useState(false)
  const segments = useMemo(() => segmentChunks(phrase.en, phrase.chunks), [phrase])

  function play(rate = 1) {
    setPlayed(true)
    void speak(phrase.en, rate)
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">1. Nghe &amp; hiểu</span>

        <div className="card stack">
          <div className="nd-phrase-en">
            {segments.map((seg, idx) =>
              seg.chunk ? (
                <button
                  key={idx}
                  type="button"
                  className={`nd-chunk-btn hl ${selectedChunk?.text === seg.chunk.text ? 'active' : ''}`}
                  onClick={() =>
                    setSelectedChunk(cur => (cur?.text === seg.chunk?.text ? null : seg.chunk ?? null))
                  }
                >
                  {seg.text}
                </button>
              ) : (
                <span key={idx}>{seg.text}</span>
              ),
            )}
          </div>

          {selectedChunk && (
            <div className="nd-popover" role="status">
              <div>
                <strong>{selectedChunk.text}</strong>
                <span className="muted"> — {selectedChunk.vi}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Đóng giải nghĩa"
                onClick={() => setSelectedChunk(null)}
              >
                ✕
              </button>
            </div>
          )}

          {phrase.chunks.length > 0 && !selectedChunk && (
            <p className="small muted" style={{ margin: 0 }}>
              Chạm vào cụm gạch chân để xem nghĩa nhanh
            </p>
          )}

          <p className="big muted" style={{ fontSize: '1.1rem', fontWeight: 500, margin: 0 }}>
            {phrase.vi}
          </p>

          <div className="row" style={{ marginTop: 4 }}>
            <button type="button" className="btn primary grow" onClick={() => play(1)}>
              🔊 {played ? 'Nghe lại' : 'Nghe'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => play(0.7)}
              aria-label="Nghe chậm"
            >
              🐢 Chậm
            </button>
          </div>
        </div>

        {phrase.alt && phrase.alt.length > 0 && (
          <div className="card stack">
            <span className="small muted" style={{ fontWeight: 700 }}>
              Cách nói khác
            </span>
            <div className="nd-alt-list">
              {phrase.alt.map((alt, i) => (
                <div key={i} className="nd-alt-item">
                  <span>{alt}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Nghe câu ${alt}`}
                    onClick={() => void speak(alt, 1)}
                  >
                    🔊
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="nd-session-foot">
        <button type="button" className="btn primary block" onClick={onNext}>
          Tiếp: Nói theo →
        </button>
      </div>
    </>
  )
}

/* Step B: Nói theo (shadowing) */
export function StepShadow({ phrase, onNext }: { phrase: Phrase; onNext: () => void }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpeakCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attemptKey, setAttemptKey] = useState(0)

  async function handleSubmit(sub: SpeakSubmission) {
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(phrase.en, said, 'repeat')
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kiểm tra được lúc này. Bạn thử lại nhé.')
    } finally {
      if (sub.kind === 'audio') URL.revokeObjectURL(sub.url)
      setBusy(false)
    }
  }

  function retry() {
    setResult(null)
    setError(null)
    setAttemptKey(k => k + 1)
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">2. Nói theo</span>

        <div className="card stack">
          <div className="nd-phrase-en">{phrase.en}</div>
          <p className="muted" style={{ margin: 0 }}>{phrase.vi}</p>
          <div className="row">
            <button type="button" className="btn grow" onClick={() => void speak(phrase.en, 1)}>
              🔊 Nghe mẫu
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void speak(phrase.en, 0.7)}
              aria-label="Nghe chậm"
            >
              🐢
            </button>
          </div>
        </div>

        {error && <div className="nd-feedback bad small">{error}</div>}

        {!result ? (
          <SpeakInput key={attemptKey} busy={busy} onSubmit={handleSubmit} />
        ) : (
          <div className={`nd-feedback ${result.understood ? 'good' : 'bad'}`}>
            <strong>{result.understood ? 'Nói rõ lắm! 👏' : 'Gần đúng rồi, thử lại nhé!'}</strong>
            <WordMarks target={phrase.en} result={result} />
          </div>
        )}
      </div>

      {result && (
        <div className="nd-session-foot">
          <div className="row">
            <button type="button" className="btn grow" onClick={retry}>
              Thử lại
            </button>
            <button type="button" className="btn primary grow" onClick={onNext}>
              Tiếp →
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/* Step C: Ráp câu */
interface TileItem {
  id: number
  text: string
}

export function StepBuild({ phrase, onNext }: { phrase: Phrase; onNext: () => void }) {
  const initialTiles = useMemo<TileItem[]>(
    () => shuffleDistinct(toTiles(phrase.en).map((text, id) => ({ id, text }))),
    [phrase],
  )
  const [placed, setPlaced] = useState<TileItem[]>([])
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle')
  const [shakeKey, setShakeKey] = useState(0)

  const placedIds = new Set(placed.map(t => t.id))
  const remaining = initialTiles.filter(t => !placedIds.has(t.id))

  function addTile(tile: TileItem) {
    if (status === 'right') return
    setStatus('idle')
    setPlaced(cur => [...cur, tile])
  }

  function removeTile(tile: TileItem) {
    if (status === 'right') return
    setStatus('idle')
    setPlaced(cur => cur.filter(t => t.id !== tile.id))
  }

  function check() {
    const built = placed.map(t => t.text).join(' ')
    if (sameSentence(built, phrase.en)) {
      setStatus('right')
      void speak(phrase.en, 1)
    } else {
      setStatus('wrong')
      setShakeKey(k => k + 1)
    }
  }

  function reset() {
    setPlaced([])
    setStatus('idle')
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">3. Ráp câu</span>

        <div className="card stack">
          <span className="small muted">Ráp thành câu tiếng Anh:</span>
          <div className="big">{phrase.vi}</div>
        </div>

        <div
          key={shakeKey}
          className={`nd-build-zone ${status === 'wrong' ? 'nd-shake' : ''}`}
          aria-label="Câu bạn đang ráp"
        >
          {placed.length === 0 ? (
            <span className="muted small" style={{ alignSelf: 'center' }}>
              Chạm vào các thẻ bên dưới để ghép câu…
            </span>
          ) : (
            placed.map(tile => (
              <button
                key={tile.id}
                type="button"
                className="nd-tile placed"
                onClick={() => removeTile(tile)}
              >
                {tile.text}
              </button>
            ))
          )}
        </div>

        <div className="nd-chip-wrap" aria-label="Thẻ từ để chọn">
          {remaining.map(tile => (
            <button
              key={tile.id}
              type="button"
              className="nd-tile"
              onClick={() => addTile(tile)}
            >
              {tile.text}
            </button>
          ))}
        </div>

        {status === 'right' && (
          <div className="nd-feedback good">
            <strong>Chính xác! 🎉</strong>
            <span>{phrase.en}</span>
          </div>
        )}

        {status === 'wrong' && (
          <div className="nd-feedback bad">
            <strong>Chưa đúng thứ tự rồi</strong>
            <span className="small">Đáp án: <strong>{phrase.en}</strong></span>
          </div>
        )}
      </div>

      <div className="nd-session-foot">
        {status === 'idle' && (
          <button
            type="button"
            className="btn primary block"
            disabled={placed.length === 0}
            onClick={check}
          >
            Kiểm tra
          </button>
        )}
        {status === 'wrong' && (
          <div className="row">
            <button type="button" className="btn grow" onClick={reset}>
              Xếp lại
            </button>
            <button type="button" className="btn primary grow" onClick={onNext}>
              Tiếp →
            </button>
          </div>
        )}
        {status === 'right' && (
          <button type="button" className="btn good block" onClick={onNext}>
            Tiếp →
          </button>
        )}
      </div>
    </>
  )
}

/* Step D: Nghe điền */
export function StepFill({ phrase, onNext }: { phrase: Phrase; onNext: () => void }) {
  const exercise = useMemo(() => makeBlankExercise(phrase), [phrase])
  const [answer, setAnswer] = useState('')
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle')
  const [shakeKey, setShakeKey] = useState(0)

  function handleCheck(e: React.FormEvent) {
    e.preventDefault()
    if (!answer.trim()) return
    if (checkBlank(answer, exercise.blank)) {
      setStatus('right')
    } else {
      setStatus('wrong')
      setShakeKey(k => k + 1)
    }
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">4. Nghe &amp; điền</span>

        <div className="card stack">
          <div className="row">
            <button
              type="button"
              className="btn primary grow"
              onClick={() => void speak(phrase.en, 1)}
            >
              🔊 Nghe câu
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void speak(phrase.en, 0.7)}
              aria-label="Nghe chậm"
            >
              🐢 Chậm
            </button>
          </div>

          <div key={shakeKey} className={`nd-blank-sentence ${status === 'wrong' ? 'nd-shake' : ''}`}>
            <span>{exercise.before}</span>
            <span className="nd-blank-slot">{answer.trim() || '_____'}</span>
            <span>{exercise.after}</span>
          </div>

          <p className="small muted" style={{ margin: 0 }}>
            {phrase.vi}
            {exercise.hintVi ? ` (Chỗ trống: ${exercise.hintVi})` : ''}
          </p>
        </div>

        <form id="fill-form" className="stack" onSubmit={handleCheck}>
          <input
            className="input"
            type="text"
            value={answer}
            onChange={e => {
              setAnswer(e.target.value)
              if (status !== 'idle') setStatus('idle')
            }}
            placeholder="Nhập phần còn thiếu…"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={status === 'right'}
          />
        </form>

        {status === 'right' && (
          <div className="nd-feedback good">
            <strong>Chuẩn xác! 👏</strong>
            <span>{phrase.en}</span>
          </div>
        )}

        {status === 'wrong' && (
          <div className="nd-feedback bad">
            <strong>Chưa khớp lắm</strong>
            <span>
              Chỗ trống là: <strong>{exercise.blank}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="nd-session-foot">
        {status === 'idle' && (
          <button
            type="submit"
            form="fill-form"
            className="btn primary block"
            disabled={!answer.trim()}
          >
            Kiểm tra
          </button>
        )}
        {status === 'wrong' && (
          <div className="row">
            <button
              type="button"
              className="btn grow"
              onClick={() => {
                setAnswer('')
                setStatus('idle')
              }}
            >
              Thử lại
            </button>
            <button type="button" className="btn primary grow" onClick={onNext}>
              Tiếp →
            </button>
          </div>
        )}
        {status === 'right' && (
          <button type="button" className="btn good block" onClick={onNext}>
            Tiếp →
          </button>
        )}
      </div>
    </>
  )
}

/* Step E: Việt -> Anh */
export function StepTranslate({
  phrase,
  onDone,
}: {
  phrase: Phrase
  onDone: (understood: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpeakCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attemptKey, setAttemptKey] = useState(0)

  async function handleSubmit(sub: SpeakSubmission) {
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(phrase.en, said, 'translate')
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kiểm tra được lúc này. Bạn thử lại nhé.')
    } finally {
      if (sub.kind === 'audio') URL.revokeObjectURL(sub.url)
      setBusy(false)
    }
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">5. Việt → Anh</span>

        <div className="card stack">
          <span className="small muted">Bạn sẽ nói câu này bằng tiếng Anh thế nào?</span>
          <div className="nd-phrase-en">{phrase.vi}</div>
        </div>

        {error && <div className="nd-feedback bad small">{error}</div>}

        {!result ? (
          <SpeakInput key={attemptKey} busy={busy} onSubmit={handleSubmit} />
        ) : (
          <div className="stack">
            <div className={`nd-feedback ${result.understood ? 'good' : 'bad'}`}>
              <strong>
                {result.understood
                  ? 'Tuyệt vời! Nói vậy là người bản xứ hiểu ngay 🎉'
                  : 'Chưa rõ lắm — xem câu mẫu bên dưới nhé'}
              </strong>
              <WordMarks target={phrase.en} result={result} />
            </div>

            <div className="card stack">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="grow">
                  <div className="small muted">Câu mục tiêu</div>
                  <div className="big">{phrase.en}</div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Nghe câu mẫu"
                  onClick={() => void speak(phrase.en, 1)}
                >
                  🔊
                </button>
              </div>

              {phrase.alt && phrase.alt.length > 0 && (
                <div className="nd-alt-list">
                  <span className="small muted" style={{ fontWeight: 700 }}>
                    Cách nói khác
                  </span>
                  {phrase.alt.map((alt, i) => (
                    <div key={i} className="nd-alt-item">
                      <span>{alt}</span>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Nghe câu ${alt}`}
                        onClick={() => void speak(alt, 1)}
                      >
                        🔊
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {result && (
        <div className="nd-session-foot">
          <div className="row">
            <button
              type="button"
              className="btn grow"
              onClick={() => {
                setResult(null)
                setError(null)
                setAttemptKey(k => k + 1)
              }}
            >
              Thử lại
            </button>
            <button
              type="button"
              className={`btn ${result.understood ? 'good' : 'primary'} grow`}
              onClick={() => onDone(result.understood)}
            >
              Tiếp →
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/* Step F: Thay từ (only when phrase.slots exists) */
export function StepSubstitute({ phrase, onDone }: { phrase: Phrase; onDone: () => void }) {
  const slot = phrase.slots?.[0]
  const [chosen, setChosen] = useState<string | null>(slot?.options[0] ?? null)
  const [practiced, setPracticed] = useState(false)
  const [saidText, setSaidText] = useState<string | null>(null)

  if (!slot) {
    return (
      <div className="nd-session-foot">
        <button type="button" className="btn primary block" onClick={onDone}>
          Tiếp →
        </button>
      </div>
    )
  }

  const fullSentence = chosen ? slot.pattern.replace('___', chosen) : slot.pattern
  const [before, after = ''] = slot.pattern.split('___')

  function handleSubmit(sub: SpeakSubmission) {
    if (sub.kind === 'audio') {
      URL.revokeObjectURL(sub.url)
      setSaidText(fullSentence)
    } else {
      setSaidText(sub.text)
    }
    setPracticed(true)
  }

  return (
    <>
      <div className="nd-session-body">
        <span className="nd-step-label">6. Thay từ &amp; nói thử</span>

        <div className="card stack">
          <div className="nd-phrase-en">
            {before}
            <span className="hl">{chosen ?? '___'}</span>
            {after}
          </div>
          <div className="row">
            <button
              type="button"
              className="btn grow"
              disabled={!chosen}
              onClick={() => void speak(fullSentence, 1)}
            >
              🔊 Nghe câu mới
            </button>
          </div>
        </div>

        <div className="stack">
          <span className="small muted">Chọn một cụm từ để ghép vào câu:</span>
          <div className="nd-chip-wrap">
            {slot.options.map(opt => (
              <button
                key={opt}
                type="button"
                className={`chip ${chosen === opt ? 'on' : ''}`}
                onClick={() => {
                  setChosen(opt)
                  setPracticed(false)
                  setSaidText(null)
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {!practiced ? (
          <SpeakInput
            key={chosen ?? 'none'}
            placeholder={fullSentence}
            onSubmit={handleSubmit}
          />
        ) : (
          <div className="nd-feedback good">
            <strong>Hay lắm! Bạn vừa biến tấu thêm một câu giao tiếp mới 🎉</strong>
            {saidText && <span className="small">“{saidText}”</span>}
          </div>
        )}
      </div>

      <div className="nd-session-foot">
        <button
          type="button"
          className={`btn ${practiced ? 'good' : 'ghost'} block`}
          onClick={onDone}
        >
          {practiced ? 'Hoàn thành câu →' : 'Bỏ qua bước này'}
        </button>
      </div>
    </>
  )
}
