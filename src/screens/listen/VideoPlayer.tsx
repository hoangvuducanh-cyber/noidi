import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { loadVideo } from '../../core/content'
import { saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { newCard } from '../../core/srs'
import type { Video } from '../../core/types'
import DictationMode from './DictationMode'
import ShadowingMode from './ShadowingMode'
import WordSheet from './WordSheet'
import { loadYouTubeApi, YT_PLAYING, type YTPlayer } from './youtube'

type Mode = 'view' | 'dictation' | 'shadow'
const SPEEDS = [0.5, 0.75, 1] as const

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function splitTokens(text: string): { raw: string; word: string | null }[] {
  return text.split(/(\s+)/).map(part => {
    const clean = part.replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '')
    return { raw: part, word: clean.length > 0 ? clean : null }
  })
}

export default function VideoPlayer() {
  const { id = '' } = useParams()
  return <VideoPlayerSession key={id} id={id} />
}

function VideoPlayerSession({ id }: { id: string }) {
  const navigate = useNavigate()

  const [video, setVideo] = useState<Video | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('view')
  const [activeIndex, setActiveIndex] = useState(0)
  const [speed, setSpeed] = useState<number>(1)
  const [ytReady, setYtReady] = useState(false)
  const [ytError, setYtError] = useState('')
  const [lineEndedTick, setLineEndedTick] = useState(0)
  const [savedIds, setSavedIds] = useState<Record<number, boolean>>({})
  const [toast, setToast] = useState('')
  const [wordPick, setWordPick] = useState<{ word: string; context: string } | null>(null)

  const mountRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const stopAtRef = useRef<number | null>(null)
  const lineRefs = useRef<(HTMLDivElement | null)[]>([])
  const toastTimerRef = useRef<number | null>(null)
  const videoRef = useRef<Video | null>(null)
  const modeRef = useRef<Mode>(mode)

  useEffect(() => {
    videoRef.current = video
    modeRef.current = mode
  }, [video, mode])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    loadVideo(id)
      .then(v => {
        if (!active) return
        setVideo(v)
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tải được video')
        setLoading(false)
      })
    return () => { active = false }
  }, [id])

  useEffect(() => {
    if (!video || !mountRef.current) return
    let cancelled = false

    const host = mountRef.current
    host.innerHTML = ''
    const el = document.createElement('div')
    el.className = 'yt-mount'
    host.appendChild(el)

    loadYouTubeApi()
      .then(YT => {
        if (cancelled) return
        playerRef.current = new YT.Player(el, {
          videoId: video.youtubeId,
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
          },
          events: {
            onReady: ev => {
              if (cancelled) return
              playerRef.current = ev.target
              setYtReady(true)
            },
            onError: () => {
              if (cancelled) return
              setYtError('Video YouTube không phát được — sẽ dùng giọng máy khi nghe từng câu.')
            },
          },
        })
      })
      .catch(() => {
        if (cancelled) return
        setYtError('Đang ngoại tuyến hoặc không tải được YouTube — sẽ dùng giọng máy thay thế.')
      })

    return () => {
      cancelled = true
      stopAtRef.current = null
      try { playerRef.current?.destroy() } catch { /* ignore */ }
      playerRef.current = null
    }
  }, [video])

  // 100ms interval check: pause at line.end and sync active line during free playback
  useEffect(() => {
    const timer = window.setInterval(() => {
      const p = playerRef.current
      const v = videoRef.current
      if (!p || !v || !v.lines.length) return
      let t: number
      let state: number
      try {
        t = p.getCurrentTime()
        state = p.getPlayerState()
      } catch {
        return
      }
      if (state !== YT_PLAYING) return

      if (stopAtRef.current !== null && t >= stopAtRef.current) {
        p.pauseVideo()
        stopAtRef.current = null
        setLineEndedTick(n => n + 1)
        return
      }

      if (modeRef.current === 'view' && stopAtRef.current === null) {
        const idx = v.lines.findIndex(l => t >= l.start && t < l.end)
        if (idx !== -1) setActiveIndex(prev => (prev === idx ? prev : idx))
      }
    }, 100)

    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (mode !== 'view') return
    const node = lineRefs.current[activeIndex]
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeIndex, mode])

  const playLine = useCallback((index: number) => {
    const v = videoRef.current
    if (!v || !v.lines.length) return
    const clamped = Math.max(0, Math.min(index, v.lines.length - 1))
    const line = v.lines[clamped]
    setActiveIndex(clamped)

    const p = playerRef.current
    if (p && ytReady && !ytError) {
      stopAtRef.current = line.end
      try {
        p.setPlaybackRate(speed)
        p.seekTo(line.start, true)
        p.playVideo()
        return
      } catch {
        // Fallback to speech synthesis below
      }
    }
    void speak(line.text, speed).then(() => {
      setLineEndedTick(n => n + 1)
    })
  }, [speed, ytReady, ytError])

  function handleSpeed(nextSpeed: number) {
    setSpeed(nextSpeed)
    try { playerRef.current?.setPlaybackRate(nextSpeed) } catch { /* ignore */ }
  }

  async function handleSaveLine(index: number) {
    if (!video) return
    const line = video.lines[index]
    if (!line) return
    await saveCard(newCard({ id: `v:${video.id}:${index}`, en: line.text, vi: '', source: 'video' }))
    sfx.flip()
    setSavedIds(prev => ({ ...prev, [index]: true }))
    showToast('Đã lưu vào Sổ tay')
  }

  if (loading) {
    return (
      <main className="page full">
        <div className="card muted">Đang tải video…</div>
      </main>
    )
  }

  if (error || !video) {
    return (
      <main className="page full stack">
        <div className="card no">{error || 'Không tìm thấy video'}</div>
        <button type="button" className="btn block" onClick={() => navigate('/listen')}>
          ← Quay lại danh sách
        </button>
      </main>
    )
  }

  return (
    <main className="player-page">
      <div className="player-sticky">
        <div className="player-topbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Quay lại danh sách video"
            onClick={() => navigate('/listen')}
          >
            ←
          </button>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="player-title">{video.title}</div>
          </div>
          <span className={`nd-level-badge lvl-${video.level}`}>{video.level}</span>
        </div>

        <div className="yt-frame">
          <div className="yt-box">
            <div ref={mountRef} className="yt-mount" />
            {ytError && (
              <div className="yt-fallback">
                <strong className="small">{ytError}</strong>
                <span className="small">Bấm 🔁 hoặc chạm câu bên dưới để nghe từng câu.</span>
              </div>
            )}
          </div>
        </div>

        <div className="seg" role="tablist" aria-label="Chế độ học">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'view'}
            className={mode === 'view' ? 'on' : ''}
            onClick={() => { setMode('view'); window.scrollTo({ top: 0 }) }}
          >
            Xem
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'dictation'}
            className={mode === 'dictation' ? 'on' : ''}
            onClick={() => { setMode('dictation'); window.scrollTo({ top: 0 }) }}
          >
            Chép chính tả
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'shadow'}
            className={mode === 'shadow' ? 'on' : ''}
            onClick={() => { setMode('shadow'); window.scrollTo({ top: 0 }) }}
          >
            Nói theo
          </button>
        </div>
      </div>

      <section className="player-body">
        {mode === 'view' && (
          <div className="stack">
            {video.lines.map((line, i) => {
              const active = i === activeIndex
              const isSaved = !!savedIds[i]
              return (
                <div
                  key={`${line.start}-${i}`}
                  ref={el => { lineRefs.current[i] = el }}
                  className={`line-item${active ? ' active' : ''}`}
                >
                  <button
                    type="button"
                    className="line-play-btn"
                    aria-label={`Phát câu ${i + 1} tại ${formatTime(line.start)}`}
                    onClick={() => playLine(i)}
                  >
                    <span aria-hidden>▶</span>
                    <span>{formatTime(line.start)}</span>
                  </button>

                  <div
                    className="line-text-wrap"
                    onClick={() => {
                      if (!active) playLine(i)
                    }}
                  >
                    <p className="line-text">
                      {active
                        ? splitTokens(line.text).map((tok, ti) =>
                          tok.word ? (
                            <button
                              key={ti}
                              type="button"
                              className="word-btn"
                              onClick={e => {
                                e.stopPropagation()
                                setWordPick({ word: tok.word!, context: line.text })
                              }}
                            >
                              {tok.raw}
                            </button>
                          ) : (
                            <span key={ti}>{tok.raw}</span>
                          ),
                        )
                        : line.text}
                    </p>
                    {active && <div className="line-hint-tip">Chạm từ bất kỳ để tra nghĩa</div>}
                  </div>

                  <button
                    type="button"
                    className={`line-save-btn${isSaved ? ' saved' : ''}`}
                    aria-label={isSaved ? 'Đã lưu câu vào Sổ tay' : 'Lưu câu vào Sổ tay'}
                    onClick={() => void handleSaveLine(i)}
                  >
                    {isSaved ? '✓' : '+'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {mode === 'dictation' && (
          <DictationMode
            lines={video.lines}
            activeIndex={activeIndex}
            savedIds={savedIds}
            onPlayLine={playLine}
            onSelectLine={setActiveIndex}
            onSaveLine={i => void handleSaveLine(i)}
            onBackToList={() => navigate('/listen')}
          />
        )}

        {mode === 'shadow' && (
          <ShadowingMode
            lines={video.lines}
            activeIndex={activeIndex}
            lineEndedTick={lineEndedTick}
            savedIds={savedIds}
            onPlayLine={playLine}
            onSaveLine={i => void handleSaveLine(i)}
            onBackToList={() => navigate('/listen')}
          />
        )}
      </section>

      <div className="player-dock" role="toolbar" aria-label="Điều khiển phát câu">
        <div className="dock-nav">
          <button
            type="button"
            className="dock-btn"
            aria-label="Câu trước"
            disabled={activeIndex <= 0}
            onClick={() => playLine(activeIndex - 1)}
          >
            ⏮
          </button>
          <button
            type="button"
            className="dock-btn primary"
            aria-label="Nghe lại câu này"
            style={{ fontSize: 21, fontWeight: 900 }}
            onClick={() => playLine(activeIndex)}
          >
            ↻
          </button>
          <button
            type="button"
            className="dock-btn"
            aria-label="Câu tiếp theo"
            disabled={activeIndex >= video.lines.length - 1}
            onClick={() => playLine(activeIndex + 1)}
          >
            ⏭
          </button>
        </div>

        <div className="dock-speeds" role="group" aria-label="Tốc độ phát">
          {SPEEDS.map(s => (
            <button
              key={s}
              type="button"
              className={`speed-chip${speed === s ? ' on' : ''}`}
              aria-pressed={speed === s}
              onClick={() => handleSpeed(s)}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {wordPick && (
        <WordSheet
          key={`${wordPick.word}:${wordPick.context}`}
          word={wordPick.word}
          context={wordPick.context}
          onClose={() => setWordPick(null)}
          onSaved={() => showToast('Đã lưu vào Sổ tay')}
        />
      )}

      {toast && (
        <div className="noidi-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  )
}
