import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { loadArticle, loadReadingIndex } from '../../core/content'
import { bump, db } from '../../core/db'
import { sfx } from '../../core/fx'
import { prefetchSpeech, speak, stopSpeaking } from '../../core/speech'
import type { Article, ArticleMeta, ArticleTerm } from '../../core/types'
import { ChoiceExercise } from '../../ui/Exercises'
import Icon from '../../ui/Icon'
import { FeedbackSheet, FinishCard, SessionShell, SpeakerButton } from '../../ui/Session'
import Sheet from '../../ui/Sheet'
import { POS_LABEL } from '../vocab/vocabHelpers'
import './read.css'
import { MAX_READ_FONT, MIN_READ_FONT, buildReadingWordCard, extractSentenceForTerm, groupArticlesBySubject, loadReadFontSize, readingTermId, saveReadFontSize, splitParagraphByTerms } from './readHelpers'

export default function ArticleReader() {
  const { id = '' } = useParams()
  return <Reader key={id} id={id} />
}

/** The sheet for a highlighted term. */
function TermSheet({ term, paragraph, saved, onSave, onClose }: { term: ArticleTerm; paragraph: string; saved: boolean; onSave: () => void; onClose: () => void }) {
  const example = extractSentenceForTerm(paragraph, term.term)
  return (
    <Sheet title={term.term} onClose={onClose}>
      <div className="row"><p className="nd-sub grow">{[term.ipa, term.pos && (POS_LABEL[term.pos] ?? term.pos)].filter(Boolean).join('  ')}</p><SpeakerButton text={term.term} /></div>
      <p className="nd-prompt">{term.vi}</p>
      {term.note && <p className="nd-gloss" style={{ margin: 0 }}>{term.note}</p>}
      {example && <p className="fb-example" style={{ margin: 0 }} lang="en">{example}</p>}
      <button type="button" className={`btn block ${saved ? 'good' : 'primary'}`} disabled={saved} onClick={onSave}>{saved ? <><Icon name="check" /> Đã lưu để ôn</> : 'Lưu để ôn'}</button>
    </Sheet>
  )
}

function Reader({ id }: { id: string }) {
  const navigate = useNavigate()
  const [article, setArticle] = useState<Article | null>(null)
  const [next, setNext] = useState<ArticleMeta | null>(null)
  const [failed, setFailed] = useState(false)
  const [font, setFont] = useState(() => loadReadFontSize())
  const [shown, setShown] = useState<Set<number>>(new Set())
  const [playing, setPlaying] = useState<number | null>(null)
  const [term, setTerm] = useState<{ term: ArticleTerm; paragraph: string } | null>(null)
  const [savedNow, setSavedNow] = useState(0)
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<'read' | 'quiz' | 'done'>('read')
  const [q, setQ] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [right, setRight] = useState(0)
  const [xp, setXp] = useState(0)
  const token = useRef(0)
  const saved = useLiveQuery(async () => new Set((await db.cards.toCollection().primaryKeys()) as string[]), [])

  useEffect(() => {
    let active = true
    loadArticle(id).then(a => { if (active) { setArticle(a); prefetchSpeech([a.paragraphs[0]?.en ?? '']) } }, () => { if (active) setFailed(true) })
    void loadReadingIndex().then(d => {
      const order = groupArticlesBySubject(d.articles).flatMap(g => g.articles)
      if (active) setNext(order[order.findIndex(a => a.id === id) + 1] ?? null)
    }, () => {})
    return () => { active = false }
  }, [id])

  useEffect(() => {
    if (!article || phase !== 'read') return
    const update = () => setProgress(Math.min(1, (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight))
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [article, phase])

  const paragraphs = useMemo(() => (article?.paragraphs ?? []).map(p => splitParagraphByTerms(p.en, article!.terms)), [article])
  const exit = () => navigate('/read')

  if (failed) return <SessionShell onClose={exit} foot={<button type="button" className="btn primary block" onClick={exit}>Quay lại</button>}><FinishCard art="cat-cry" celebrate={false} title="Chưa mở được bài" sub="Kiểm tra mạng rồi quay lại nhé." /></SessionShell>
  if (!article) return <SessionShell onClose={exit}><div className="skeletons" aria-label="Đang mở bài"><i /><i /><i /></div></SessionShell>

  const size = (d: number) => setFont(f => { const n = Math.max(MIN_READ_FONT, Math.min(MAX_READ_FONT, f + d)); saveReadFontSize(n); return n })
  async function listen(i: number, text: string) {
    const mine = ++token.current
    if (playing === i) { stopSpeaking(); return setPlaying(null) }
    setPlaying(i)
    try { await speak(text) } finally { if (token.current === mine) setPlaying(null) }
  }
  async function saveTerm(t: ArticleTerm, paragraph: string) {
    const stored = await db.cards.get(readingTermId(t.term))
    await db.cards.put(buildReadingWordCard(t, extractSentenceForTerm(paragraph, t.term), stored))
    if (!stored) setSavedNow(n => n + 1)
    sfx.correct()
  }
  async function finish(correct: number) {
    const again = await db.kv.get(`read:${id}`)
    const gained = again ? 5 : 10 + correct * 2
    setXp(gained); setPhase('done')
    await db.kv.put({ key: `read:${id}`, value: { done: true, at: Date.now() } })
    await bump({ xp: gained, minutes: article!.minutes })
  }

  if (phase === 'done') return (
    <SessionShell onClose={exit} foot={<>
      {next && <button type="button" className="btn primary block" onClick={() => navigate(`/read/${next.id}`)}>Bài tiếp: {next.titleVi}</button>}
      <button type="button" className={`btn block${next ? '' : ' primary'}`} onClick={exit}>Về danh sách bài</button>
    </>}>
      <FinishCard title="Đọc xong rồi!" sub={article.titleVi} stats={[{ value: `${right}/${article.questions.length}`, label: 'câu đúng' }, { value: savedNow, label: 'từ đã lưu' }, { value: `+${xp}`, label: 'XP' }]} />
    </SessionShell>
  )
  if (phase === 'quiz') {
    const ques = article.questions[q]
    const go = () => {
      setAnswer(null)
      if (q + 1 < article.questions.length) setQ(q + 1)
      else void finish(right)
    }
    return (
      <SessionShell progress={q / article.questions.length} label="Hiểu bài chưa?" counter={`${q + 1}/${article.questions.length}`} onClose={() => { setPhase('read'); setQ(0); setRight(0); setAnswer(null) }}>
        <ChoiceExercise key={q} choices={ques.options.map((text, i) => ({ text, correct: i === ques.answer }))} locked={answer !== null} prompt={<p className="nd-prompt">{ques.q}</p>}
          onResult={ok => { setAnswer(ok); if (ok) setRight(n => n + 1) }} />
        {answer !== null && <FeedbackSheet key={`fb-${q}`} ok={answer} onNext={go}><p className="sp-tip"><span>{ques.explainVi}</span></p></FeedbackSheet>}
      </SessionShell>
    )
  }
  return (
    <main className="rd">
      <header className="rd-bar">
        <div className="row">
          <button type="button" className="icon-btn" aria-label="Quay lại" onClick={exit}><Icon name="back" /></button>
          <span className="grow nd-sub">{article.minutes} phút đọc</span>
          <button type="button" className="icon-btn" aria-label="Chữ nhỏ hơn" disabled={font <= MIN_READ_FONT} onClick={() => size(-1)}><span style={{ fontSize: 15, fontWeight: 900 }}>A</span></button>
          <button type="button" className="icon-btn" aria-label="Chữ lớn hơn" disabled={font >= MAX_READ_FONT} onClick={() => size(1)}><span style={{ fontSize: 23, fontWeight: 900 }}>A</span></button>
        </div>
        <div className="nd-session-progress"><i style={{ transform: `scaleX(${progress})` }} /></div>
      </header>
      <div className="rd-title"><span aria-hidden="true">{article.emoji}</span><h1 lang="en">{article.title}</h1><p>{article.titleVi}</p></div>
      <p className="rd-sum">{article.summaryVi}</p>
      <article className="rd-text" style={{ fontSize: font }}>
        {article.paragraphs.map((p, i) => (
          <section key={i} className={playing === i ? 'on' : ''}>
            <p lang="en">{paragraphs[i].map((s, k) => s.kind === 'term' ? <button key={k} type="button" className="hl" onClick={() => setTerm({ term: s.term, paragraph: p.en })}>{s.text}</button> : <span key={k}>{s.text}</span>)}</p>
            {shown.has(i) && <p className="rd-vi">{p.vi}</p>}
            <div className="row">
              <button type="button" className={`chip${playing === i ? ' on' : ''}`} onClick={() => void listen(i, p.en)}><Icon name={playing === i ? 'stop' : 'speaker'} size={17} /> {playing === i ? 'Dừng' : 'Nghe'}</button>
              <button type="button" className={`chip${shown.has(i) ? ' on' : ''}`} aria-expanded={shown.has(i)} onClick={() => setShown(s => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n })}>Dịch</button>
            </div>
          </section>
        ))}
      </article>
      <div className="rd-end"><button type="button" className="btn primary block" onClick={() => { stopSpeaking(); window.scrollTo(0, 0); if (article.questions.length) setPhase('quiz'); else void finish(0) }}>{article.questions.length ? `Trả lời ${article.questions.length} câu hỏi` : 'Đọc xong'}</button></div>
      {term && <TermSheet term={term.term} paragraph={term.paragraph} saved={!!saved?.has(readingTermId(term.term.term))} onSave={() => void saveTerm(term.term, term.paragraph)} onClose={() => setTerm(null)} />}
    </main>
  )
}
