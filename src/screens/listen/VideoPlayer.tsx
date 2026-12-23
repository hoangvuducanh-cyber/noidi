import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { define } from '../../core/ai'
import { loadVideo } from '../../core/content'
import { db, saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { hushMusic } from '../../core/music'
import { speak, stopSpeaking } from '../../core/speech'
import { newSavedCard } from '../../core/srs'
import type { Video } from '../../core/types'
import Icon from '../../ui/Icon'
import { FinishCard } from '../../ui/Session'
import WordSheet from '../../ui/WordSheet'
import LineDrill from './LineDrill'
import './listen.css'
import { YT_PLAYING, loadYouTubeApi, type YTPlayer } from './youtube'

type Mode = 'view' | 'dictation' | 'shadow'
const MODES: { id: Mode; label: string }[] = [{ id: 'view', label: 'Xem' }, { id: 'dictation', label: 'Chép lại' }, { id: 'shadow', label: 'Nói theo' }]
const SPEEDS = [0.5, 0.75, 1]
const words = (text: string) => text.split(/(\s+)/).map(raw => ({ raw, word: raw.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '') }))

export default function VideoPlayer() {
  const { id = '' } = useParams()
  return <Player key={id} id={id} />
}

function Player({ id }: { id: string }) {
  const navigate = useNavigate()
  const [video, setVideo] = useState<Video | null>(null)
  const [failed, setFailed] = useState(false)
  const [mode, setMode] = useState<Mode>('view')
  const [at, setAt] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [ready, setReady] = useState(false)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState<Set<number>>(new Set())
  const [pick, setPick] = useState<{ word: string; context: string } | null>(null)
  const mount = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const stopAt = useRef<number | null>(null)
  const rows = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    let active = true
    loadVideo(id).then(v => { if (active) setVideo(v) }, () => { if (active) setFailed(true) })
    void db.cards.where('id').startsWith(`v:${id}:`).primaryKeys().then(keys => { if (active) setSaved(new Set(keys.map(k => Number(String(k).split(':')[2])))) })
    return () => { active = false }
  }, [id])

  useEffect(() => hushMusic(), []) // no background music over real speech

  useEffect(() => {
    const host = mount.current
    if (!video || !host) return
    let gone = false
    const el = document.createElement('div')
    host.replaceChildren(el)
    loadYouTubeApi().then(YT => {
      if (gone) return
      player.current = new YT.Player(el, {
        videoId: video.youtubeId,
        playerVars: { playsinline: 1, rel: 0, enablejsapi: 1 },
        events: {
          onReady: e => { if (!gone) { player.current = e.target; setReady(true) } },
          onError: () => { if (!gone) { setReady(false); setNote('YouTube không mở được video này, app sẽ đọc từng câu thay.') } },
        },
      })
    }, () => { if (!gone) setNote('Không vào được YouTube, app sẽ đọc từng câu thay.') })
    return () => {
      gone = true
      try { player.current?.destroy() } catch { /* already gone */ }
      player.current = null
    }
  }, [video])

  // Stop at the end of a single line, or follow the current line while watching.
  useEffect(() => {
    if (!video || !ready) return
    const id = window.setInterval(() => {
      const p = player.current
      if (!p) return
      try {
        if (p.getPlayerState() !== YT_PLAYING) return
        const t = p.getCurrentTime()
        if (stopAt.current != null) {
          if (t >= stopAt.current) { p.pauseVideo(); stopAt.current = null }
          return
        }
        const i = video.lines.findIndex(l => t >= l.start && t < l.end)
        if (mode === 'view' && i >= 0) setAt(i)
      } catch { /* player is being torn down */ }
    }, 100)
    return () => window.clearInterval(id)
  }, [video, ready, mode])

  useEffect(() => { if (mode === 'view') rows.current[at]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [at, mode])

  const play = useCallback((index: number) => {
    if (!video) return
    const i = Math.max(0, Math.min(index, video.lines.length - 1))
    const line = video.lines[i]
    setAt(i)
    const p = player.current
    if (!p || !ready) return void speak(line.text, speed)
    stopSpeaking()
    stopAt.current = line.end
    try {
      p.setPlaybackRate(speed); p.seekTo(line.start, true); p.playVideo()
    } catch { return void speak(line.text, speed) }
    // iPhone only lets the video make sound after it was started by hand once.
    window.setTimeout(() => {
      try { if (player.current === p && p.getPlayerState() < 1) setNote('Chạm nút phát trên video một lần để bật tiếng, sau đó bấm từng câu là nghe được.') } catch { /* gone */ }
    }, 1800)
  }, [video, ready, speed])

  async function save(i: number) {
    if (!video || saved.has(i)) return
    const en = video.lines[i].text
    setSaved(s => new Set(s).add(i))
    const vi = await define(en).then(d => d.vi, () => '')
    if (!vi) {
      setSaved(s => { const n = new Set(s); n.delete(i); return n })
      return setNote('Chưa lấy được nghĩa tiếng Việt nên chưa lưu câu này. Có mạng rồi thử lại nhé.')
    }
    await saveCard(newSavedCard({ id: `v:${video.id}:${i}`, en, vi, source: 'video' }))
    sfx.correct()
  }
  const exit = () => navigate('/listen')

  if (failed) return <main className="page full"><FinishCard art="cat-cry" celebrate={false} title="Chưa mở được video" sub="Kiểm tra mạng rồi quay lại nhé." /><button type="button" className="btn primary block" onClick={exit}>Quay lại</button></main>
  return (
    <main className="vp">
      <div className="vp-top">
        <header className="vp-head"><button type="button" className="icon-btn" aria-label="Quay lại" onClick={exit}><Icon name="back" /></button><h1 lang="en">{video?.title ?? 'Đang mở…'}</h1></header>
        <div className="vp-frame" ref={mount} />
        <div className="tabs" role="tablist" aria-label="Cách học">
          {MODES.map(m => <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => { stopAt.current = null; setMode(m.id); window.scrollTo(0, 0) }}>{m.label}</button>)}
        </div>
      </div>
      {note && <div className="chat-error vp-note" role="status"><span className="grow">{note}</span><button type="button" className="icon-btn sm" aria-label="Đóng" onClick={() => setNote('')}><Icon name="close" /></button></div>}
      <section className="vp-body">
        {!video ? <div className="skeletons" aria-label="Đang tải"><i /><i /></div>
          : mode !== 'view' ? <LineDrill key={mode} mode={mode} lines={video.lines} at={at} onPlay={play} onExit={exit} />
            : <ol className="vp-lines">
              {video.lines.map((l, i) => (
                <li key={i} ref={el => { rows.current[i] = el }} className={i === at ? 'on' : ''}>
                  {i === at
                    ? <p lang="en">{words(l.text).map((w, k) => w.word ? <button key={k} type="button" onClick={() => setPick({ word: w.word, context: l.text })}>{w.raw}</button> : w.raw)}</p>
                    : <button type="button" className="vp-line" lang="en" onClick={() => play(i)}>{l.text}</button>}
                  {i === at && <div className="row">
                    <button type="button" className="chip" onClick={() => play(i)}><Icon name="repeat" size={17} /> Nghe lại</button>
                    <button type="button" className={`chip${saved.has(i) ? ' on' : ''}`} disabled={saved.has(i)} onClick={() => void save(i)}><Icon name={saved.has(i) ? 'check' : 'plus'} size={17} /> {saved.has(i) ? 'Đã lưu' : 'Lưu để ôn'}</button>
                  </div>}
                </li>
              ))}
            </ol>}
      </section>
      <div className="vp-dock" role="toolbar" aria-label="Điều khiển">
        <button type="button" className="icon-btn" aria-label="Câu trước" disabled={at <= 0} onClick={() => play(at - 1)}><Icon name="back" /></button>
        <button type="button" className="icon-btn send" aria-label="Nghe câu này" onClick={() => play(at)}><Icon name="play" size={24} /></button>
        <button type="button" className="icon-btn" aria-label="Câu sau" disabled={!video || at >= video.lines.length - 1} onClick={() => play(at + 1)}><Icon name="next" /></button>
        <div className="vp-speeds" role="group" aria-label="Tốc độ">
          {SPEEDS.map(s => <button key={s} type="button" className={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => { setSpeed(s); try { player.current?.setPlaybackRate(s) } catch { /* not ready */ } }}>{s}x</button>)}
        </div>
      </div>
      {pick && <WordSheet word={pick.word} context={pick.context} source="video" onClose={() => setPick(null)} />}
    </main>
  )
}
