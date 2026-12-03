import { useEffect, useRef, useState } from 'react'
import { startRecording, type Recording } from '../../core/speech'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

export type SpeakSubmission =
  | { kind: 'audio'; audio: Blob; url: string }
  | { kind: 'text'; text: string }

interface Props {
  busy?: boolean
  placeholder?: string
  defaultTyping?: boolean
  onSubmit: (sub: SpeakSubmission) => void
}

export default function SpeakInput({
  busy = false,
  placeholder = 'Gõ câu tiếng Anh…',
  defaultTyping = false,
  onSubmit,
}: Props) {
  const [typing, setTyping] = useState(defaultTyping)
  const [text, setText] = useState('')
  const [recording, setRecording] = useState(false)
  const [micError, setMicError] = useState<string | null>(null)
  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)

  useEffect(() => {
    return () => {
      const active = recorderRef.current
      if (active) {
        recorderRef.current = null
        void active.stop().then(r => URL.revokeObjectURL(r.url)).catch(() => {})
      }
    }
  }, [])

  async function toggleMic() {
    if (busy) return

    if (recording && recorderRef.current) {
      const active = recorderRef.current
      recorderRef.current = null
      setRecording(false)
      try {
        const rec = await active.stop()
        onSubmit({ kind: 'audio', audio: rec.blob, url: rec.url })
      } catch {
        setMicError('Không lưu được đoạn ghi âm. Bạn thử lại hoặc gõ phím thay nhé.')
      }
      return
    }

    setMicError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Trình duyệt không hỗ trợ ghi âm. Bạn dùng gõ phím thay nhé.')
      setTyping(true)
      return
    }

    try {
      const rec = await startRecording()
      recorderRef.current = rec
      setRecording(true)
    } catch (err) {
      const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      setMicError(
        denied
          ? 'Chưa được cấp quyền micro. Bạn bật quyền micro trong cài đặt hoặc gõ phím thay nhé.'
          : 'Không mở được micro lúc này. Bạn gõ phím thay nhé.',
      )
      setTyping(true)
    }
  }

  function submitText(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || busy) return
    onSubmit({ kind: 'text', text: trimmed })
  }

  return (
    <div className="stack">
      {micError && (
        <div className="nd-feedback bad small" role="alert">
          {micError}
        </div>
      )}

      {!typing ? (
        <div className="nd-mic-area">
          <button
            type="button"
            className={`btn primary speak-mic-btn ${recording ? 'recording' : ''}`}
            onClick={toggleMic}
            disabled={busy}
            aria-label={recording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
          >
            {recording ? (
              '⏹'
            ) : (
              <img src={iconSrc('mic')} width={32} height={32} alt="" draggable={false} />
            )}
          </button>
          <span className="caption">
            {busy
              ? 'Đang chấm câu bạn nói…'
              : recording
                ? 'Đang ghi âm… chạm để dừng'
                : 'Chạm micro để nói'}
          </span>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setTyping(true)}
            disabled={recording || busy}
          >
            Gõ phím thay
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submitText}>
          <input
            className="input"
            type="text"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={busy}
          />
          <div className="row">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setMicError(null)
                setTyping(false)
              }}
              disabled={busy}
            >
              <img src={iconSrc('mic')} width={18} height={18} alt="" draggable={false} />
              <span>Nói</span>
            </button>
            <button
              type="submit"
              className="btn primary grow"
              disabled={!text.trim() || busy}
            >
              {busy ? 'Đang kiểm tra…' : 'Kiểm tra'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
