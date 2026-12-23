import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AiError, chatTurn, define, type Roleplay } from '../../core/ai'
import { loadSituation } from '../../core/content'
import { bump, db, saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { mascotSrc } from '../../core/Mascot'
import { speak } from '../../core/speech'
import { markSpoken, newSavedCard } from '../../core/srs'
import { diff, today } from '../../core/text'
import Icon from '../../ui/Icon'
import { FinishCard, SessionShell, SpeakerButton } from '../../ui/Session'
import { Meter, isQuiet, useMic } from '../../ui/SpeakInput'
import { useBlocker } from '../../ui/useBlocker'
import { partnerArt } from './partner'
import { getTopicOfTheDay } from './topics'

const MAX_TURNS = 8

interface Msg {
  id: number
  role: 'ai' | 'user'
  text: string
  viaVoice?: boolean
  understood?: boolean
  better?: string
  betterVi?: string
  tip?: string
  saved?: boolean
}
interface Scene { title: string; goalVi: string; art: string; rp: Roleplay; opener: string; hints: string[] }
type Said = { audio: Blob } | { text: string }

/** Mark the words of `better` that the learner did not say. */
function Better({ said, better }: { said: string; better: string }) {
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '')
  const parts = useMemo(() => {
    const pool = new Map<string, number>()
    for (const w of said.split(/\s+/).map(norm)) if (w) pool.set(w, (pool.get(w) ?? 0) + 1)
    return better.split(/(\s+)/).map(text => {
      const w = norm(text), have = pool.get(w) ?? 0
      if (w && have) pool.set(w, have - 1)
      return { text, fresh: !!w && !have }
    })
  }, [said, better])
  return <strong lang="en">{parts.map((p, i) => p.fresh ? <span key={i} className="hl">{p.text}</span> : <span key={i}>{p.text}</span>)}</strong>
}

export default function RoleplaySession() {
  const { situationId = 'free' } = useParams()
  return <Chat key={situationId} situationId={situationId} />
}

function Chat({ situationId }: { situationId: string }) {
  const navigate = useNavigate()
  const [scene, setScene] = useState<Scene | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [hints, setHints] = useState<string[]>([])
  const [open, setOpen] = useState<'hints' | 'type' | null>(() => (isQuiet() ? 'type' : null))
  const [typed, setTyped] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [unsent, setUnsent] = useState<Said | null>(null)
  const [hideText, setHideText] = useState(false)
  const [shown, setShown] = useState<Set<number>>(new Set())
  const [over, setOver] = useState(false)
  const [done, setDone] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const nextId = useRef(1)
  const locked = useRef(false)
  const alive = useRef(true)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      let s: Scene
      if (situationId === 'free') {
        const t = getTopicOfTheDay()
        s = { title: t.vi, goalVi: 'Kể gì cũng được, bí thì chạm Gợi ý', art: partnerArt('free'), opener: t.opener, hints: t.starters, rp: { aiRole: 'a friendly English-speaking friend', userRole: 'me', goal: t.goal, targetPhrases: [] } }
      } else {
        const [sit, cards] = await Promise.all([loadSituation(situationId), db.cards.where('situationId').equals(situationId).toArray()])
        // Lead the conversation towards sentences the learner already studied.
        const known = new Set(cards.filter(c => c.level > 0).map(c => c.id))
        const target = [...sit.phrases].sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id))).map(p => p.en)
        s = { title: sit.titleVi, goalVi: sit.roleplay.goalVi, art: partnerArt(sit.category), opener: sit.roleplay.opener, hints: target.slice(0, 3), rp: { aiRole: sit.roleplay.aiRole, userRole: sit.roleplay.userRole, goal: sit.roleplay.goal, targetPhrases: target } }
      }
      if (!alive.current) return
      setScene(s); setHints(s.hints); setMsgs([{ id: 0, role: 'ai', text: s.opener }])
      setOver(false); setDone(false); setError(''); setUnsent(null); setShown(new Set())
      void speak(s.opener)
    } catch { if (alive.current) setLoadError(true) }
  }, [situationId])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs.length, sending, error])

  const mine = msgs.filter(m => m.role === 'user')

  const send = useCallback(async (said: Said) => {
    if (!scene || locked.current) return
    locked.current = true
    setSending(true); setError(''); setUnsent(said); setOpen(o => (o === 'hints' ? null : o))
    try {
      const fb = await chatTurn(scene.rp, msgs.map(m => ({ role: m.role, text: m.text })), said)
      if (!alive.current) return
      setUnsent(null)
      if (!fb.heard?.trim()) { setError('Mình chưa nghe rõ câu nào, bạn nói lại gần micro hơn nhé.'); return }
      const user: Msg = { id: nextId.current++, role: 'user', text: fb.heard, viaVoice: 'audio' in said, understood: fb.understood, better: fb.better?.trim() || undefined, betterVi: fb.betterVi?.trim() || undefined, tip: fb.tip?.trim() || undefined }
      setMsgs(list => [...list, user, { id: nextId.current++, role: 'ai', text: fb.reply }])
      if (fb.hints?.length) setHints(fb.hints)
      sfx.flip()
      void speak(fb.reply)
      if (fb.done || mine.length + 1 >= MAX_TURNS) setOver(true)
    } catch (err) {
      if (alive.current) setError(err instanceof AiError ? err.message : 'Chưa gửi được câu này.')
    } finally { locked.current = false; if (alive.current) setSending(false) }
  }, [scene, msgs, mine.length])

  const mic = useMic(
    useCallback((audio, url) => { URL.revokeObjectURL(url); void send({ audio }) }, [send]),
    useCallback(() => setOpen('type'), []),
  )

  const used = useMemo(() => {
    const said = msgs.filter(m => m.role === 'user')
    return (scene?.rp.targetPhrases ?? []).map(en => ({ en, by: said.find(m => diff(en, m.text).score > 0.7) })).filter(x => x.by)
  }, [msgs, scene])

  async function finish() {
    if (locked.current) return
    locked.current = true
    try {
      await bump({ xp: 20, spoken: mine.filter(m => m.understood && m.viaVoice).length })
      // A studied sentence used in a real conversation counts towards "nói được".
      const spoken = new Set(used.filter(u => u.by?.viaVoice).map(u => u.en))
      if (spoken.size) await db.cards.where('situationId').equals(situationId).filter(c => c.level > 0 && spoken.has(c.en)).modify(c => { Object.assign(c, markSpoken(c, today())) })
      setDone(true)
    } finally { locked.current = false }
  }

  async function save(m: Msg) {
    if (!m.better || m.saved) return
    setMsgs(list => list.map(x => (x.id === m.id ? { ...x, saved: true } : x)))
    const vi = m.betterVi ?? await define(m.better).then(d => d.vi, () => '')
    if (!vi) {
      setMsgs(list => list.map(x => (x.id === m.id ? { ...x, saved: false } : x)))
      return setError('Chưa lấy được nghĩa tiếng Việt nên chưa lưu, thử lại sau nhé.')
    }
    await saveCard(newSavedCard({ id: `u:${crypto.randomUUID()}`, en: m.better, vi, source: 'ai', note: m.tip }))
    sfx.correct()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = typed.trim()
    if (!text || sending) return
    setTyped(''); void send({ text })
  }
  const leave = () => navigate('/talk')
  useBlocker(mine.length > 0 && !done && !leaving, () => setLeaving(true))

  if (loadError) return (
    <SessionShell onClose={leave} foot={<button type="button" className="btn primary block" onClick={() => void load()}>Thử lại</button>}>
      <FinishCard art="cat-cry" celebrate={false} title="Chưa vào được" sub="Không tải được tình huống này. Kiểm tra mạng rồi thử lại nhé." />
    </SessionShell>
  )
  if (!scene) return <SessionShell onClose={leave}><p className="muted" style={{ textAlign: 'center' }}>Đang gọi bạn diễn…</p></SessionShell>

  if (done) {
    const fixes = mine.filter(m => m.better)
    return (
      <SessionShell onClose={leave} foot={<>
        <button type="button" className="btn primary block" onClick={leave}>Chọn tình huống khác</button>
        <button type="button" className="btn block" onClick={() => void load()}>Nói lại lần nữa</button>
      </>}>
        <FinishCard art={mine.every(m => m.understood) ? 'party' : 'cat-happy'} title="Nói chuyện xong!" sub={scene.title}
          stats={[{ value: mine.length, label: 'lượt nói' }, { value: mine.filter(m => m.understood).length, label: 'nghe hiểu' }, { value: '+20', label: 'XP' }]} />
        {used.length > 0 && <section className="fin-note"><strong>Bạn đã dùng được {used.length} câu trong bài</strong>{used.map(u => <span key={u.en} lang="en">{u.en}</span>)}</section>}
        {fixes.length > 0 && <>
          <h2 style={{ margin: 0 }}>Nói thế này tự nhiên hơn</h2>
          <ul className="fin-list">
            {fixes.map(m => (
              <li key={m.id}>
                <div className="grow"><Better said={m.text} better={m.better!} /><span>{m.betterVi ?? m.tip}</span></div>
                <button type="button" className="chip" disabled={m.saved} onClick={() => void save(m)}>{m.saved ? <><Icon name="check" size={16} /> Đã lưu</> : 'Lưu'}</button>
              </li>
            ))}
          </ul>
        </>}
      </SessionShell>
    )
  }

  const status = sending ? 'Đang nghe câu của bạn…' : mic.recorder ? `Nói xong thì chạm để gửi (${mic.seconds}s)` : 'Chạm micro rồi trả lời'
  return (
    <main className="chat-page">
      <header className="chat-header">
        <div className="row">
          <button type="button" className="icon-btn" aria-label="Thoát hội thoại" onClick={() => (mine.length ? setLeaving(true) : leave())}><Icon name="close" /></button>
          <div className="grow">
            <h1 className="chat-title">{scene.title}</h1>
            <div className="chat-progress" role="progressbar" aria-valuenow={mine.length} aria-valuemin={0} aria-valuemax={MAX_TURNS} aria-label="Số lượt đã nói"><i style={{ transform: `scaleX(${mine.length / MAX_TURNS})` }} /></div>
          </div>
          <button type="button" className={`icon-btn${hideText ? ' on' : ''}`} aria-pressed={hideText} aria-label="Ẩn chữ để luyện nghe" onClick={() => setHideText(h => !h)}><Icon name="eye" /></button>
        </div>
      </header>

      <section className="chat-feed" aria-label="Hội thoại" aria-live="polite">
        <div className="chat-stage">
          <img src={scene.art} width={132} height={132} alt="" draggable={false} />
          <p>{scene.goalVi}</p>
        </div>
        {msgs.map(m => m.role === 'ai' ? (
          <div key={m.id} className="bubble-row ai">
            <img className="chat-avatar" src={scene.art} width={44} height={44} alt="" draggable={false} />
            {hideText && !shown.has(m.id)
              ? <button type="button" className="bubble ai hidden-text" onClick={() => setShown(s => new Set(s).add(m.id))}>Nghe thử trước, chạm để hiện chữ</button>
              : <div className="bubble ai" lang="en">{m.text}</div>}
            <SpeakerButton text={m.text} label="Nghe lại" />
          </div>
        ) : (
          <div key={m.id} className="bubble-row user">
            <div className={`bubble user${m.understood === false ? ' unclear' : ''}`} lang="en">{m.text}</div>
            {(m.better || m.tip) && (
              <div className="coach">
                <img src={mascotSrc('dog')} width={48} height={48} alt="" draggable={false} />
                <div className="grow">
                  {m.better && <><span className="coach-lead">Nói thế này tự nhiên hơn</span><Better said={m.text} better={m.better} /></>}
                  {m.betterVi && <span className="nd-sub">{m.betterVi}</span>}
                  {m.tip && <p>{m.tip}</p>}
                  {m.better && (
                    <div className="row">
                      <button type="button" className="chip" onClick={() => void speak(m.better!)}><Icon name="speaker" size={18} /> Nghe</button>
                      <button type="button" className="chip" disabled={m.saved} onClick={() => void save(m)}>{m.saved ? <><Icon name="check" size={18} /> Đã lưu</> : <><Icon name="plus" size={18} /> Lưu để ôn</>}</button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        {sending && <div className="bubble-row ai"><img className="chat-avatar" src={scene.art} width={44} height={44} alt="" draggable={false} /><div className="bubble ai typing" aria-label="Đang trả lời"><i /><i /><i /></div></div>}
        <div ref={end} />
      </section>

      <footer className="chat-dock-wrap">
        {(error || mic.error) && (
          <div className="chat-error" role="alert"><span className="grow">{error || mic.error}</span>
            {unsent && !sending && <button type="button" className="chip" onClick={() => void send(unsent)}>Gửi lại</button>}
          </div>
        )}
        {over ? (
          <div className="chat-over"><button type="button" className="btn primary block" onClick={() => void finish()}>Xem tổng kết</button></div>
        ) : <>
          {open === 'hints' && (
            <div className="chat-hints">
              {hints.map(h => <button key={h} type="button" onClick={() => void speak(h)}><Icon name="speaker" size={18} /><span lang="en">{h}</span></button>)}
            </div>
          )}
          {open === 'type' && (
            <form className="chat-type" onSubmit={submit}>
              <input className="input" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Gõ câu tiếng Anh" aria-label="Câu trả lời" autoCapitalize="sentences" autoComplete="off" enterKeyHint="send" />
              <button type="submit" className="icon-btn send" aria-label="Gửi" disabled={!typed.trim() || sending}><Icon name="up" /></button>
            </form>
          )}
          <div className="chat-dock">
            <button type="button" className={`dock-side${open === 'hints' ? ' on' : ''}`} aria-expanded={open === 'hints'} disabled={!hints.length || !!mic.recorder} onClick={() => setOpen(o => (o === 'hints' ? null : 'hints'))}><Icon name="bulb" size={24} />Gợi ý</button>
            <div className="chat-mic">
              {mic.recorder && <Meter recorder={mic.recorder} />}
              <button type="button" className={`btn primary speak-mic-btn${mic.recorder ? ' recording' : ''}${sending ? ' busy' : ''}`} disabled={sending} aria-label={mic.recorder ? 'Dừng và gửi' : 'Bắt đầu nói'} onClick={() => { setError(''); void mic.toggle() }}><Icon name={mic.recorder ? 'stop' : 'mic'} size={32} /></button>
            </div>
            <button type="button" className={`dock-side${open === 'type' ? ' on' : ''}`} aria-expanded={open === 'type'} disabled={!!mic.recorder} onClick={() => setOpen(o => (o === 'type' ? null : 'type'))}><Icon name="keyboard" size={24} />Gõ phím</button>
          </div>
          <p className="chat-status" role="status">{status}</p>
          {mine.length >= 2 && !sending && !mic.recorder && <button type="button" className="link-btn" onClick={() => void finish()}>Kết thúc và xem tổng kết</button>}
        </>}
      </footer>

      {leaving && (
        <div className="nd-overlay" role="dialog" aria-modal="true" aria-label="Dừng hội thoại?">
          <div className="nd-dialog">
            <h2 style={{ margin: 0 }}>Dừng cuộc nói chuyện?</h2>
            <p className="muted" style={{ margin: 0 }}>Xem tổng kết để nhận XP và lưu lại câu hay trước khi đi.</p>
            <button type="button" className="btn primary block" onClick={() => { setLeaving(false); void finish() }}>Xem tổng kết</button>
            <div className="row">
              <button type="button" className="btn grow" onClick={leave}>Thoát</button>
              <button type="button" className="btn grow" onClick={() => setLeaving(false)}>Nói tiếp</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
