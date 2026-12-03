import { useMemo, useState } from 'react'
import { checkSpeech, type SpeakCheck } from '../../core/ai'
import { mascotLine, mascotSrc } from '../../core/Mascot'
import { sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { sameSentence, toTiles } from '../../core/text'
import type { Chunk, Phrase } from '../../core/types'
import SpeakInput, { type SpeakSubmission } from './SpeakInput'
import WordMarks from './WordMarks'
import { checkBlank, makeBlankExercise, segmentChunks, shuffleDistinct } from './lessonHelpers'

function HighlightedPhrase({ phrase }: { phrase: Phrase }) {
  const segments = useMemo(() => segmentChunks(phrase.en, phrase.chunks), [phrase])
  return (
    <>
      {segments.map((seg, idx) =>
        seg.chunk ? (
          <span key={idx} className="hl">{seg.text}</span>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </>
  )
}

function MascotFeedback({
  ok,
  line,
  pose,
}: {
  ok: boolean
  line: string
  pose?: 'cat-happy' | 'cat-weary' | 'clown' | 'mindblown'
}) {
  const img = pose ?? (ok ? 'cat-happy' : 'cat-weary')
  return (
    <div className="nd-mascot-react">
      <img
        src={mascotSrc(img)}
        width={52}
        height={52}
        alt=""
        draggable={false}
      />
      <div className="mascot-bubble">{line}</div>
    </div>
  )
}

/* Step A: Nghe & hiểu */
export function StepListen({ phrase, onNext, onSkip }: { phrase: Phrase; onNext: () => void; onSkip?: () => void }) {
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
        <div className="nd-step-card">
          <div className="nd-phrase-en">
            {segments.map((seg, idx) =>
              seg.chunk ? (
                <button
                  key={idx}
                  type="button"
                  className={`nd-chunk-btn hl ${selectedChunk?.text === seg.chunk.text ? 'active' : ''}`}
                  onClick={() => {
                    sfx.flip()
                    setSelectedChunk(cur => (cur?.text === seg.chunk?.text ? null : seg.chunk ?? null))
                  }}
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
                <strong className="hl">{selectedChunk.text}</strong>
                <span> — {selectedChunk.vi}</span>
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
            <p className="caption" style={{ margin: 0 }}>
              Chạm vào cụm tô vàng để xem nghĩa nhanh
            </p>
          )}

          <p className="muted" style={{ fontSize: 16.5, fontWeight: 700, margin: 0 }}>
            {phrase.vi}
          </p>

          <div className="row" style={{ marginTop: 4 }}>
            <button type="button" className="btn sun grow" onClick={() => play(1)}>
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

          {phrase.alt && phrase.alt.length > 0 && (
            <div className="stack" style={{ gap: 8, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <span className="caption">Cách nói khác</span>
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
      </div>

      <div className="nd-session-foot">
        <button type="button" className="btn primary block" onClick={onNext}>
          Tiếp: Nói theo →
        </button>
        {onSkip && (
          <button type="button" className="btn nd-skip-btn block" onClick={onSkip}>
            ✅ Câu này nói được rồi, bỏ qua
          </button>
        )}
      </div>
    </>
  )
}

/* Step B: Nói theo (shadowing) */
export function StepShadow({
  phrase,
  onNext,
  onResult,
}: {
  phrase: Phrase
  onNext: () => void
  onResult?: (ok: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpeakCheck | null>(null)
  const [reactLine, setReactLine] = useState('')
  const [reactPose, setReactPose] = useState<'cat-happy' | 'cat-weary' | 'clown' | 'mindblown'>('cat-happy')
  const [animKey, setAnimKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [attemptKey, setAttemptKey] = useState(0)

  async function handleSubmit(sub: SpeakSubmission) {
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(phrase.en, said, 'repeat')
      setResult(res)
      setReactLine(mascotLine(res.understood ? 'correct' : 'wrong'))
      setReactPose(res.understood ? (res.score >= 0.95 ? 'mindblown' : 'cat-happy') : 'cat-weary')
      setAnimKey(k => k + 1)
      if (res.understood) sfx.correct()
      else sfx.wrong()
      onResult?.(res.understood)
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
        <div className="nd-step-card">
          <div className="nd-phrase-en">
            <HighlightedPhrase phrase={phrase} />
          </div>
          <p className="muted" style={{ margin: 0, fontWeight: 700 }}>{phrase.vi}</p>
          <div className="row">
            <button type="button" className="btn sun grow" onClick={() => void speak(phrase.en, 1)}>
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

          {error && <div className="nd-feedback bad small">{error}</div>}

          {!result && (
            <SpeakInput key={attemptKey} busy={busy} onSubmit={handleSubmit} />
          )}
        </div>

        {result && (
          <div
            key={animKey}
            className={`nd-feedback ${result.understood ? 'good nd-flash-good' : 'bad nd-shake'}`}
          >
            <MascotFeedback ok={result.understood} line={reactLine} pose={reactPose} />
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
            <button
              type="button"
              className={`btn ${result.understood ? 'good' : 'primary'} grow`}
              onClick={onNext}
            >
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

export function StepBuild({
  phrase,
  onNext,
  onResult,
}: {
  phrase: Phrase
  onNext: () => void
  onResult?: (ok: boolean) => void
}) {
  const initialTiles = useMemo<TileItem[]>(
    () => shuffleDistinct(toTiles(phrase.en).map((text, id) => ({ id, text }))),
    [phrase],
  )
  const [placed, setPlaced] = useState<TileItem[]>([])
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle')
  const [reactLine, setReactLine] = useState('')
  const [animKey, setAnimKey] = useState(0)

  const placedIds = new Set(placed.map(t => t.id))
  const remaining = initialTiles.filter(t => !placedIds.has(t.id))

  function addTile(tile: TileItem) {
    if (status === 'right') return
    sfx.flip()
    setStatus('idle')
    setPlaced(cur => [...cur, tile])
  }

  function removeTile(tile: TileItem) {
    if (status === 'right') return
    sfx.flip()
    setStatus('idle')
    setPlaced(cur => cur.filter(t => t.id !== tile.id))
  }

  function check() {
    const built = placed.map(t => t.text).join(' ')
    if (sameSentence(built, phrase.en)) {
      setStatus('right')
      setReactLine(mascotLine('correct'))
      setAnimKey(k => k + 1)
      sfx.correct()
      onResult?.(true)
      void speak(phrase.en, 1)
    } else {
      setStatus('wrong')
      setReactLine(mascotLine('wrong'))
      setAnimKey(k => k + 1)
      sfx.wrong()
      onResult?.(false)
    }
  }

  function reset() {
    setPlaced([])
    setStatus('idle')
  }

  return (
    <>
      <div className="nd-session-body">
        <div className="nd-step-card">
          <div className="stack" style={{ gap: 4 }}>
            <span className="caption">Ráp thành câu tiếng Anh</span>
            <div className="nd-phrase-en">{phrase.vi}</div>
          </div>

          <div
            key={animKey}
            className={`nd-build-zone ${
              status === 'wrong' ? 'bad nd-shake' : status === 'right' ? 'good nd-flash-good' : ''
            }`}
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
        </div>

        {status === 'right' && (
          <div className="nd-feedback good nd-flash-good">
            <MascotFeedback ok line={reactLine} pose="cat-happy" />
            <div style={{ fontWeight: 800 }}>
              <HighlightedPhrase phrase={phrase} />
            </div>
          </div>
        )}

        {status === 'wrong' && (
          <div className="nd-feedback bad nd-shake">
            <MascotFeedback ok={false} line={reactLine} pose="clown" />
            <span className="small">
              Đáp án: <strong>{phrase.en}</strong>
            </span>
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
export function StepFill({
  phrase,
  onNext,
  onResult,
}: {
  phrase: Phrase
  onNext: () => void
  onResult?: (ok: boolean) => void
}) {
  const exercise = useMemo(() => makeBlankExercise(phrase), [phrase])
  const [answer, setAnswer] = useState('')
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle')
  const [reactLine, setReactLine] = useState('')
  const [animKey, setAnimKey] = useState(0)

  function handleCheck(e: React.FormEvent) {
    e.preventDefault()
    if (!answer.trim()) return
    if (checkBlank(answer, exercise.blank)) {
      setStatus('right')
      setReactLine(mascotLine('correct'))
      setAnimKey(k => k + 1)
      sfx.correct()
      onResult?.(true)
    } else {
      setStatus('wrong')
      setReactLine(mascotLine('wrong'))
      setAnimKey(k => k + 1)
      sfx.wrong()
      onResult?.(false)
    }
  }

  return (
    <>
      <div className="nd-session-body">
        <div className="nd-step-card">
          <div className="row">
            <button
              type="button"
              className="btn sun grow"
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

          <div
            key={animKey}
            className={`nd-blank-sentence ${
              status === 'wrong' ? 'nd-shake' : status === 'right' ? 'nd-flash-good' : ''
            }`}
          >
            <span>{exercise.before}</span>
            <span className="nd-blank-slot">{answer.trim() || '_____'}</span>
            <span>{exercise.after}</span>
          </div>

          <p className="small muted" style={{ margin: 0, fontWeight: 700 }}>
            {phrase.vi}
            {exercise.hintVi ? (
              <>
                {' '}
                (Gợi ý: <span className="hl">{exercise.hintVi}</span>)
              </>
            ) : null}
          </p>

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
        </div>

        {status === 'right' && (
          <div className="nd-feedback good nd-flash-good">
            <MascotFeedback ok line={reactLine} pose="mindblown" />
            <div style={{ fontWeight: 800 }}>
              <HighlightedPhrase phrase={phrase} />
            </div>
          </div>
        )}

        {status === 'wrong' && (
          <div className="nd-feedback bad nd-shake">
            <MascotFeedback ok={false} line={reactLine} pose="cat-weary" />
            <span>
              Chỗ trống là: <strong className="hl">{exercise.blank}</strong>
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
  onResult,
}: {
  phrase: Phrase
  onDone: (understood: boolean) => void
  onResult?: (ok: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SpeakCheck | null>(null)
  const [reactLine, setReactLine] = useState('')
  const [reactPose, setReactPose] = useState<'cat-happy' | 'cat-weary' | 'clown' | 'mindblown'>('cat-happy')
  const [animKey, setAnimKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [attemptKey, setAttemptKey] = useState(0)

  async function handleSubmit(sub: SpeakSubmission) {
    setBusy(true)
    setError(null)
    try {
      const said = sub.kind === 'audio' ? { audio: sub.audio } : { text: sub.text }
      const res = await checkSpeech(phrase.en, said, 'translate')
      setResult(res)
      setReactLine(mascotLine(res.understood ? 'correct' : 'wrong'))
      setReactPose(res.understood ? (res.score >= 0.95 ? 'mindblown' : 'cat-happy') : 'clown')
      setAnimKey(k => k + 1)
      if (res.understood) sfx.correct()
      else sfx.wrong()
      onResult?.(res.understood)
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
        <div className="nd-step-card">
          <div className="stack" style={{ gap: 6 }}>
            <span className="caption">Bạn sẽ nói câu này bằng tiếng Anh thế nào?</span>
            <div className="nd-phrase-en">{phrase.vi}</div>
          </div>

          {error && <div className="nd-feedback bad small">{error}</div>}

          {!result && (
            <SpeakInput key={attemptKey} busy={busy} onSubmit={handleSubmit} />
          )}
        </div>

        {result && (
          <div className="stack">
            <div
              key={animKey}
              className={`nd-feedback ${result.understood ? 'good nd-flash-good' : 'bad nd-shake'}`}
            >
              <MascotFeedback ok={result.understood} line={reactLine} pose={reactPose} />
              <WordMarks target={phrase.en} result={result} />
            </div>

            <div className="card stack">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="grow">
                  <div className="caption">Câu mục tiêu</div>
                  <div className="big">
                    <HighlightedPhrase phrase={phrase} />
                  </div>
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
                  <span className="caption">Cách nói khác</span>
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
export function StepSubstitute({
  phrase,
  onDone,
  onResult,
}: {
  phrase: Phrase
  onDone: () => void
  onResult?: (ok: boolean) => void
}) {
  const slot = phrase.slots?.[0]
  const [chosen, setChosen] = useState<string | null>(slot?.options[0] ?? null)
  const [practiced, setPracticed] = useState(false)
  const [saidText, setSaidText] = useState<string | null>(null)
  const [reactLine, setReactLine] = useState('')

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
    setReactLine(mascotLine('correct'))
    sfx.correct()
    onResult?.(true)
  }

  return (
    <>
      <div className="nd-session-body">
        <div className="nd-step-card">
          <div className="nd-phrase-en">
            {before}
            <span className="hl">{chosen ?? '___'}</span>
            {after}
          </div>
          <div className="row">
            <button
              type="button"
              className="btn sun grow"
              disabled={!chosen}
              onClick={() => void speak(fullSentence, 1)}
            >
              🔊 Nghe câu mới
            </button>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="caption">Chọn một cụm từ để ghép vào câu:</span>
            <div className="nd-chip-wrap">
              {slot.options.map(opt => (
                <button
                  key={opt}
                  type="button"
                  className={`chip ${chosen === opt ? 'on' : ''}`}
                  onClick={() => {
                    sfx.flip()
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

          {!practiced && (
            <SpeakInput
              key={chosen ?? 'none'}
              placeholder={fullSentence}
              onSubmit={handleSubmit}
            />
          )}
        </div>

        {practiced && (
          <div className="nd-feedback good nd-flash-good">
            <MascotFeedback ok line={reactLine} pose="cat-happy" />
            {saidText && <span className="small">“{saidText}”</span>}
          </div>
        )}
      </div>

      <div className="nd-session-foot">
        <button
          type="button"
          className={`btn ${practiced ? 'good' : 'primary'} block`}
          onClick={onDone}
        >
          {practiced ? 'Hoàn thành câu →' : 'Bỏ qua & tiếp →'}
        </button>
      </div>
    </>
  )
}
