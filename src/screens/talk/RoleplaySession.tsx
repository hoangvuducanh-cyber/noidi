import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { chatTurn, type Feedback, type Roleplay, type Turn } from '../../core/ai'
import { loadSituation } from '../../core/content'
import { bump, saveCard } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { mascotLine, mascotSrc } from '../../core/Mascot'
import { speak, startRecording, type Recording } from '../../core/speech'
import { newCard } from '../../core/srs'
import { diff } from '../../core/text'
import { getTopicOfTheDay } from './topics'

const base = import.meta.env.BASE_URL
const iconSrc = (name: string) => `${base}icons/${name}.png`
const stickerSrc = (name: string) => `${base}stickers/${name}.png`

const MAX_USER_TURNS = 8
const HOLD_THRESHOLD_MS = 450

interface ChatMessage {
  id: string
  role: 'ai' | 'user'
  text: string
  understood?: boolean
  better?: string
  tip?: string
}

interface SavedItem {
  en: string
  vi: string
}

interface SessionConfig {
  title: string
  rp: Roleplay
  opener: string
  initialHints: string[]
}

function normWord(tok: string): string {
  return tok.toLowerCase().replace(/[^a-z0-9']/g, '')
}

function HighlightedBetter({ said, better }: { said: string; better: string }) {
  const pool = new Map<string, number>()
  for (const raw of said.split(/\s+/)) {
    const w = normWord(raw)
    if (w) pool.set(w, (pool.get(w) ?? 0) + 1)
  }

  return (
    <>
      {better.split(/(\s+)/).map((part, idx) => {
        if (!part.trim()) return <span key={idx}>{part}</span>
        const w = normWord(part)
        const left = w ? (pool.get(w) ?? 0) : 0
        if (left > 0) {
          pool.set(w, left - 1)
          return <span key={idx}>{part}</span>
        }
        return (
          <span key={idx} className="hl">
            {part}
          </span>
        )
      })}
    </>
  )
}

function useCountUp(target: number, active: boolean) {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!active || target <= 0 || reduced) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 360)
      setVal(Math.round(target * t))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, active, reduced])
  return !active ? 0 : reduced || target <= 0 ? target : val
}

function buildFreeConfig(): SessionConfig {
  const topic = getTopicOfTheDay()
  return {
    title: `Nói tự do — ${topic.vi}`,
    rp: {
      aiRole: 'a friendly English-speaking friend',
      userRole: 'me',
      goal: topic.goal,
      targetPhrases: [],
    },
    opener: topic.opener,
    initialHints: topic.starters,
  }
}

export default function RoleplaySession() {
  const { situationId = 'free' } = useParams()
  return <RoleplayInner key={situationId} situationId={situationId} />
}

function RoleplayInner({ situationId }: { situationId: string }) {
  const navigate = useNavigate()
  const isFree = situationId === 'free'
  const [initialFree] = useState<SessionConfig | null>(() => (isFree ? buildFreeConfig() : null))

  const [config, setConfig] = useState<SessionConfig | null>(initialFree)
  const [loading, setLoading] = useState(!isFree)
  const [loadError, setLoadError] = useState('')

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialFree ? [{ id: 'opener', role: 'ai', text: initialFree.opener }] : [],
  )
  const [hideAiText, setHideAiText] = useState(false)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})
  const [showHints, setShowHints] = useState(false)
  const [hints, setHints] = useState<string[]>(() => initialFree?.initialHints ?? [])
  const [showType, setShowType] = useState(false)
  const [typed, setTyped] = useState('')
  const [recording, setRecording] = useState(false)
  const [sending, setSending] = useState(false)
  const [micError, setMicError] = useState('')
  const [savedMsgIds, setSavedMsgIds] = useState<Record<string, boolean>>({})
  const [savedSentences, setSavedSentences] = useState<SavedItem[]>([])
  const [done, setDone] = useState(false)
  const [doneLine] = useState(() => mascotLine('done'))
  const [toast, setToast] = useState('')

  const recorderRef = useRef<{ stop: () => Promise<Recording> } | null>(null)
  const pressStartRef = useRef<number>(0)
  const startedOnPressRef = useRef<boolean>(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const bumpedSummaryRef = useRef(false)

  const displayXp = useCountUp(20, done)

  useEffect(() => {
    if (done) sfx.done()
  }, [done])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (recorderRef.current) {
        void recorderRef.current.stop()
        recorderRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (isFree) {
      if (initialFree) void speak(initialFree.opener)
      return
    }
    let active = true
    loadSituation(situationId)
      .then(s => {
        if (!active) return
        const targetPhrases = s.phrases.map(p => p.en)
        const cfg: SessionConfig = {
          title: `${s.emoji} ${s.titleVi}`,
          rp: {
            aiRole: s.roleplay.aiRole,
            userRole: s.roleplay.userRole,
            goal: s.roleplay.goal,
            targetPhrases,
          },
          opener: s.roleplay.opener,
          initialHints: targetPhrases.slice(0, 3),
        }
        setConfig(cfg)
        setMessages([{ id: 'opener', role: 'ai', text: cfg.opener }])
        setHints(cfg.initialHints)
        setLoading(false)
        void speak(cfg.opener)
      })
      .catch(err => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Không tải được tình huống')
        setLoading(false)
      })

    return () => { active = false }
  }, [situationId, isFree, initialFree])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])

  const userMessages = messages.filter(m => m.role === 'user')
  const userTurnCount = userMessages.length

  const finishSession = useCallback((finalMessages: ChatMessage[]) => {
    setDone(true)
    if (!bumpedSummaryRef.current) {
      bumpedSummaryRef.current = true
      const understoodTurns = finalMessages.filter(m => m.role === 'user' && m.understood).length
      void bump({ xp: 20, spoken: understoodTurns })
    }
  }, [])

  async function sendTurn(said: { audio: Blob } | { text: string }) {
    if (!config || sending || done) return
    setSending(true)
    setMicError('')
    const history: Turn[] = messages.map(m => ({ role: m.role, text: m.text }))

    try {
      const fb: Feedback = await chatTurn(config.rp, history, said)
      if (fb.understood) sfx.correct()
      else sfx.wrong()
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: fb.heard,
        understood: fb.understood,
        better: fb.better,
        tip: fb.tip,
      }
      const aiMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: fb.reply,
      }
      const nextMessages = [...messages, userMsg, aiMsg]
      setMessages(nextMessages)
      if (fb.hints?.length) setHints(fb.hints)
      void speak(fb.reply)

      const nextUserCount = userTurnCount + 1
      if (fb.done || nextUserCount >= MAX_USER_TURNS) {
        finishSession(nextMessages)
      }
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Không gửi được lượt nói. Bạn thử lại hoặc gõ phím nhé.')
    } finally {
      setSending(false)
    }
  }

  async function beginRecording() {
    setMicError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ ghi âm.')
      }
      recorderRef.current = await startRecording()
      setRecording(true)
      return true
    } catch {
      setMicError('Không mở được micro (có thể bạn chưa cấp quyền). Dùng nút "⌨️" để gõ phím thay nhé.')
      setShowType(true)
      return false
    }
  }

  async function stopAndSendRecording() {
    const rec = recorderRef.current
    recorderRef.current = null
    setRecording(false)
    if (!rec) return
    const out = await rec.stop()
    URL.revokeObjectURL(out.url)
    await sendTurn({ audio: out.blob })
  }

  async function handleMicPointerDown() {
    if (sending || done) return
    pressStartRef.current = Date.now()
    if (recording) {
      startedOnPressRef.current = false
      return
    }
    startedOnPressRef.current = true
    await beginRecording()
  }

  async function handleMicPointerUp() {
    if (sending || done) return
    const heldMs = Date.now() - pressStartRef.current
    if (!startedOnPressRef.current) {
      if (recording) await stopAndSendRecording()
      return
    }
    if (heldMs >= HOLD_THRESHOLD_MS && recording) {
      await stopAndSendRecording()
    }
  }

  function handleMicKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (sending || done) return
    if (recording) void stopAndSendRecording()
    else void beginRecording()
  }

  async function handleTypeSubmit(e: FormEvent) {
    e.preventDefault()
    const text = typed.trim()
    if (!text) return
    setTyped('')
    await sendTurn({ text })
  }

  async function handleSaveBetter(msg: ChatMessage) {
    if (!msg.better || savedMsgIds[msg.id]) return
    const vi = msg.tip ?? ''
    await saveCard(newCard({ id: `u:${crypto.randomUUID()}`, en: msg.better, vi, source: 'ai' }))
    sfx.correct()
    setSavedMsgIds(prev => ({ ...prev, [msg.id]: true }))
    setSavedSentences(prev => [...prev, { en: msg.better!, vi }])
    showToast('Đã lưu vào Sổ tay')
  }

  function restart() {
    if (!config) return
    setDone(false)
    setMessages([{ id: 'opener', role: 'ai', text: config.opener }])
    setHints(config.initialHints)
    setSavedMsgIds({})
    setSavedSentences([])
    setRevealedIds({})
    setMicError('')
    bumpedSummaryRef.current = false
    void speak(config.opener)
  }

  if (loading) {
    return (
      <main className="page full">
        <div className="card muted">Đang chuẩn bị hội thoại…</div>
      </main>
    )
  }

  if (loadError || !config) {
    return (
      <main className="page full stack">
        <div className="card no">{loadError || 'Không tìm thấy tình huống'}</div>
        <button type="button" className="btn block" onClick={() => navigate('/talk')}>
          ← Quay lại mục Nói
        </button>
      </main>
    )
  }

  if (done) {
    const understoodCount = userMessages.filter(m => m.understood).length
    const phrasesUsed = config.rp.targetPhrases.filter(tp =>
      userMessages.some(u => diff(tp, u.text).score > 0.7),
    )
    const lastAi = [...messages].reverse().find(m => m.role === 'ai')
    const isPerfect = userTurnCount > 0 && understoodCount === userTurnCount

    return (
      <main className="page full stack" style={{ gap: 14 }}>
        <Confetti />
        <div className="row">
          <button
            type="button"
            className="icon-btn"
            aria-label="Quay lại mục Nói"
            onClick={() => navigate('/talk')}
          >
            ←
          </button>
          <h1 style={{ margin: 0, fontSize: 21 }}>Tổng kết hội thoại</h1>
        </div>

        <div className="mc-finish">
          <div className="mc-finish-inner">
            <img
              className="sticker mc-finish-sticker"
              src={mascotSrc(isPerfect ? 'party' : 'cat-happy')}
              width={112}
              height={112}
              alt=""
              draggable={false}
            />
            <span className="label">HOÀN THÀNH HỘI THOẠI</span>
            <h2 className="mc-finish-title">
              {isPerfect ? 'Nói quá tự nhiên!' : 'Hoàn thành hội thoại!'}
            </h2>
            <p className="mc-finish-sub">{config.title}</p>
            <div className="mascot-bubble">{doneLine}</div>
            {lastAi && (
              <p className="mc-finish-sub" style={{ fontStyle: 'italic' }}>
                Sư phụ Hạc: “{lastAi.text}”
              </p>
            )}
          </div>
        </div>

        <div className="mc-finish-stats">
          <div className="tile tile-sky mc-stat-chip">
            <div className="mc-stat-val">{userTurnCount}</div>
            <div className="mc-stat-lbl">Lượt nói</div>
          </div>
          <div className="tile tile-mint mc-stat-chip">
            <div className="mc-stat-val">{understoodCount}</div>
            <div className="mc-stat-lbl">Nghe hiểu</div>
          </div>
          <div className="tile tile-gold mc-stat-chip">
            <div className="mc-stat-val">+{displayXp}</div>
            <div className="mc-stat-lbl">XP</div>
          </div>
        </div>

        {config.rp.targetPhrases.length > 0 && (
          <div className="card stack">
            <h3>
              Câu mục tiêu đã dùng ({phrasesUsed.length}/{config.rp.targetPhrases.length})
            </h3>
            {phrasesUsed.length > 0 ? (
              <div className="stack" style={{ gap: 6 }}>
                {phrasesUsed.map(p => (
                  <div key={p} className="row">
                    <span className="ok">✓</span>
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted small" style={{ margin: 0 }}>
                Chưa khớp câu mẫu nào trong tình huống này — thử nói lại và dùng nút “Gợi ý” nhé!
              </p>
            )}
          </div>
        )}

        <div className="card stack">
          <h3>Câu đã lưu vào Sổ tay ({savedSentences.length})</h3>
          {savedSentences.length > 0 ? (
            <div className="stack" style={{ gap: 8 }}>
              {savedSentences.map((s, idx) => (
                <div key={`${s.en}-${idx}`}>
                  <div style={{ fontWeight: 800 }}>{s.en}</div>
                  {s.vi && <div className="muted small">{s.vi}</div>}
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small" style={{ margin: 0 }}>Chưa lưu câu nào trong buổi nói này.</p>
          )}
        </div>

        <div className="stack">
          <button type="button" className="btn primary block" onClick={restart}>
            Nói lại tình huống này
          </button>
          <button type="button" className="btn sun block" onClick={() => navigate('/talk')}>
            Về danh sách Nói
          </button>
        </div>
      </main>
    )
  }

  const turnPct = Math.max(8, Math.round((userTurnCount / MAX_USER_TURNS) * 100))

  return (
    <main className="chat-page">
      <header className="chat-header">
        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Quay lại mục Nói"
            onClick={() => navigate('/talk')}
          >
            ✕
          </button>
          <div className="grow stack" style={{ gap: 4, minWidth: 0 }}>
            <div
              className="display"
              style={{ fontWeight: 900, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {config.title}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <div className="chat-progress grow">
                <i style={{ width: `${turnPct}%` }} />
              </div>
              <span className="caption" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {userTurnCount}/{MAX_USER_TURNS}
              </span>
            </div>
          </div>
          <button
            type="button"
            className={`chip${hideAiText ? ' on' : ''}`}
            style={{ minHeight: 44, padding: '6px 12px', fontSize: 13 }}
            aria-pressed={hideAiText}
            onClick={() => setHideAiText(v => !v)}
          >
            {hideAiText ? 'Hiện' : 'Ẩn chữ'}
          </button>
          {userTurnCount > 0 && (
            <button
              type="button"
              className="btn sun small"
              style={{ minHeight: 44, padding: '0 14px' }}
              onClick={() => finishSession(messages)}
            >
              Xong
            </button>
          )}
        </div>

        <div className="chat-goal-bar">
          <strong>Mục tiêu:</strong> {config.rp.goal}
        </div>
      </header>

      <section className="chat-feed" aria-label="Hội thoại">
        {messages.map(msg => {
          if (msg.role === 'ai') {
            const hidden = hideAiText && !revealedIds[msg.id]
            return (
              <div key={msg.id} className="bubble-row ai">
                <div className="chat-ai-wrap">
                  <img
                    className="chat-avatar"
                    src={stickerSrc('master-teach')}
                    width={40}
                    height={40}
                    alt="Sư phụ Hạc"
                    draggable={false}
                  />
                  <div className="bubble ai">
                    {hidden ? (
                      <div className="stack" style={{ gap: 6 }}>
                        <span className="small muted">Đã ẩn chữ để luyện nghe. Bấm 🔊 để nghe lại.</span>
                        <button
                          type="button"
                          className="btn ghost small"
                          style={{ minHeight: 44, padding: '0 8px', alignSelf: 'flex-start' }}
                          onClick={() => setRevealedIds(prev => ({ ...prev, [msg.id]: true }))}
                        >
                          Hiện câu này
                        </button>
                      </div>
                    ) : (
                      msg.text
                    )}
                  </div>
                  <button
                    type="button"
                    className="bubble-speak"
                    aria-label="Nghe lại câu của AI"
                    onClick={() => void speak(msg.text)}
                  >
                    🔊
                  </button>
                </div>
              </div>
            )
          }

          const hasFeedback = Boolean(msg.better || msg.tip)
          const isSaved = !!savedMsgIds[msg.id]

          return (
            <div key={msg.id} className="bubble-row user">
              <div className="bubble user">
                <div>{msg.text}</div>
                {msg.understood === false && (
                  <div className="bubble-user-warn">
                    Hơi lệch xíu — xem gợi ý bên dưới nhé!
                  </div>
                )}
              </div>

              {hasFeedback && (
                <div className="tile tile-gold feedback-card">
                  {msg.better && (
                    <div className="row" style={{ alignItems: 'flex-start' }}>
                      <div className="grow">
                        <div className="feedback-label">Người bản xứ hay nói</div>
                        <div style={{ fontWeight: 800, fontSize: 15.5, lineHeight: 1.48 }}>
                          <HighlightedBetter said={msg.text} better={msg.better} />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Nghe câu bản xứ"
                        onClick={() => void speak(msg.better!)}
                      >
                        🔊
                      </button>
                    </div>
                  )}
                  {msg.tip && <div className="feedback-tip">💡 {msg.tip}</div>}
                  {msg.better && (
                    <button
                      type="button"
                      className={`btn ${isSaved ? 'good' : 'primary'}`}
                      style={{ minHeight: 44, alignSelf: 'flex-start', padding: '0 16px', fontSize: 13.5 }}
                      disabled={isSaved}
                      onClick={() => void handleSaveBetter(msg)}
                    >
                      {isSaved ? '✓ Đã lưu vào Sổ tay' : '+ Lưu câu này'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {sending && (
          <div className="bubble-row ai">
            <div className="chat-ai-wrap">
              <img
                className="chat-avatar"
                src={stickerSrc('master-teach')}
                width={40}
                height={40}
                alt=""
                draggable={false}
              />
              <div className="bubble ai" style={{ opacity: 0.85 }}>Đang nghe và phản hồi…</div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </section>

      <div className="chat-dock-wrap">
        {showHints && hints.length > 0 && (
          <div className="hints-bar" aria-label="Gợi ý câu trả lời">
            {hints.map((h, i) => (
              <button
                key={`${h}-${i}`}
                type="button"
                className="chip"
                onClick={() => void speak(h)}
              >
                🔊 {h}
              </button>
            ))}
          </div>
        )}

        {micError && (
          <div className="small no" style={{ padding: '8px 14px 0', fontWeight: 700 }}>
            {micError}
          </div>
        )}

        {showType && (
          <form className="chat-type-form" onSubmit={e => void handleTypeSubmit(e)}>
            <input
              type="text"
              className="input grow"
              value={typed}
              onChange={e => setTyped(e.target.value)}
              placeholder="Gõ câu trả lời tiếng Anh của bạn…"
              aria-label="Gõ câu trả lời thay cho micro"
              disabled={sending}
            />
            <button type="submit" className="btn primary" disabled={!typed.trim() || sending}>
              Gửi
            </button>
          </form>
        )}

        <div className="chat-dock">
          <button
            type="button"
            className={`chip${showHints ? ' on' : ''}`}
            style={{ minHeight: 46 }}
            disabled={hints.length === 0}
            aria-expanded={showHints}
            onClick={() => {
              sfx.flip()
              setShowHints(v => !v)
            }}
          >
            Gợi ý
          </button>

          <button
            type="button"
            className={`btn primary speak-mic-btn talk-mic-btn${recording ? ' recording' : ''}`}
            disabled={sending}
            aria-label={recording ? 'Dừng ghi âm và gửi' : 'Giữ hoặc chạm để nói'}
            onPointerDown={() => void handleMicPointerDown()}
            onPointerUp={() => void handleMicPointerUp()}
            onKeyDown={handleMicKeyDown}
          >
            {recording ? (
              '⏹'
            ) : (
              <img src={iconSrc('mic')} width={30} height={30} alt="" draggable={false} />
            )}
          </button>

          <button
            type="button"
            className={`chip${showType ? ' on' : ''}`}
            style={{ minHeight: 46 }}
            aria-label="Gõ phím thay"
            aria-pressed={showType}
            onClick={() => {
              sfx.flip()
              setShowType(v => !v)
            }}
          >
            ⌨️
          </button>
        </div>

        <div className="chat-status">
          {sending
            ? 'AI đang nghe và trả lời…'
            : recording
              ? 'Đang thu âm — thả tay hoặc bấm lại để gửi'
              : 'Giữ hoặc chạm micro đỏ để nói • chạm ⌨️ để gõ thay'}
        </div>
      </div>

      {toast && (
        <div className="talk-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  )
}
