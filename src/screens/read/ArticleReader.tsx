import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { loadArticle } from '../../core/content'
import { bump, db } from '../../core/db'
import { Confetti, sfx } from '../../core/fx'
import { Mascot, mascotSrc } from '../../core/Mascot'
import { speak } from '../../core/speech'
import type { Article, ArticleTerm } from '../../core/types'
import { POS_LABEL } from '../vocab/vocabHelpers'
import {
  MAX_READ_FONT,
  MIN_READ_FONT,
  buildReadingWordCard,
  extractSentenceForTerm,
  loadReadFontSize,
  readingTermId,
  saveReadFontSize,
  splitParagraphByTerms,
  subjectLabel,
} from './readHelpers'
import './read.css'

const base = import.meta.env.BASE_URL
const stickerSrc = (name: string) => `${base}stickers/${name}.png`
const iconSrc = (name: string) => `${base}icons/${name}.png`

interface ActiveTermState {
  term: ArticleTerm
  paragraphEn: string
}

export default function ArticleReader() {
  const { id } = useParams<{ id: string }>()
  return <ArticleReaderInner key={id ?? ''} id={id ?? ''} />
}

function ArticleReaderInner({ id }: { id: string }) {
  const navigate = useNavigate()

  const [article, setArticle] = useState<Article | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(id ? null : 'Không tìm thấy bài đọc')

  const [fontSize, setFontSize] = useState<number>(() => loadReadFontSize())
  const [revealedVi, setRevealedVi] = useState<Record<number, boolean>>({})
  const [playingIdx, setPlayingIdx] = useState<number | null>(null)
  const playTokenRef = useRef(0)

  const [activeTerm, setActiveTerm] = useState<ActiveTermState | null>(null)
  const [savingTerm, setSavingTerm] = useState(false)
  const [savedInSession, setSavedInSession] = useState<Set<string>>(() => new Set())

  // Progress through paragraphs (tracks scroll)
  const [readProgress, setReadProgress] = useState(0)
  const paragraphRefs = useRef<Array<HTMLElement | null>>([])

  // Quiz & finish state
  const [phase, setPhase] = useState<'read' | 'quiz' | 'done'>('read')
  const [qIdx, setQIdx] = useState(0)
  const [pickedOption, setPickedOption] = useState<number | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const completedRef = useRef(false)

  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const savedCardIds = useMemo(() => new Set((cards ?? []).map(c => c.id)), [cards])

  useEffect(() => {
    let active = true
    if (!id) return

    loadArticle(id)
      .then(data => {
        if (!active) return
        setArticle(data)
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tải được bài đọc')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  // Track paragraph scroll progress while reading
  useEffect(() => {
    if (!article || phase !== 'read') return
    const total = article.paragraphs.length
    if (!total) return

    const update = () => {
      const vh = window.innerHeight || 800
      let furthest = 1
      for (let i = 0; i < total; i++) {
        const el = paragraphRefs.current[i]
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top < vh * 0.72) {
          furthest = i + 1
        }
      }
      setReadProgress(Math.round((furthest / total) * 100))
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [article, phase])

  // Close bottom sheet on Escape
  useEffect(() => {
    if (!activeTerm) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTerm(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeTerm])

  function changeFont(delta: number) {
    setFontSize(cur => {
      const next = Math.max(MIN_READ_FONT, Math.min(MAX_READ_FONT, cur + delta))
      saveReadFontSize(next)
      return next
    })
  }

  function toggleParagraphVi(idx: number) {
    setRevealedVi(cur => ({ ...cur, [idx]: !cur[idx] }))
  }

  async function handleSpeakParagraph(idx: number, text: string) {
    const token = ++playTokenRef.current
    setPlayingIdx(idx)
    try {
      await speak(text, 1)
    } finally {
      if (playTokenRef.current === token) {
        setPlayingIdx(null)
      }
    }
  }

  async function handleSaveTerm(term: ArticleTerm, paragraphEn: string) {
    if (savingTerm) return
    setSavingTerm(true)
    try {
      const cardId = readingTermId(term.term)
      const stored = await db.cards.get(cardId)
      const sentence = extractSentenceForTerm(paragraphEn, term.term)
      const card = buildReadingWordCard(term, sentence, stored)
      await db.cards.put(card)
      sfx.correct()
      if (!stored) {
        setSavedInSession(prev => {
          const next = new Set(prev)
          next.add(cardId)
          return next
        })
      }
    } finally {
      setSavingTerm(false)
    }
  }

  async function finishArticle(finalCorrect: number) {
    if (!article) return
    setPhase('done')
    sfx.done()
    if (!completedRef.current) {
      completedRef.current = true
      await db.kv.put({ key: `read:${article.id}`, value: { done: true, at: Date.now() } })
      await bump({ xp: 10 + finalCorrect * 2, minutes: article.minutes })
    }
  }

  function startQuiz() {
    if (!article) return
    if (!article.questions.length) {
      void finishArticle(0)
      return
    }
    setPhase('quiz')
    setQIdx(0)
    setPickedOption(null)
    setCorrectCount(0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function pickAnswer(optIdx: number) {
    if (!article || pickedOption !== null) return
    const q = article.questions[qIdx]
    const isRight = optIdx === q.answer
    setPickedOption(optIdx)
    if (isRight) {
      setCorrectCount(c => c + 1)
      sfx.correct()
    } else {
      sfx.wrong()
    }
  }

  function nextQuestion() {
    if (!article) return
    if (qIdx + 1 < article.questions.length) {
      setQIdx(i => i + 1)
      setPickedOption(null)
    } else {
      void finishArticle(correctCount)
    }
  }

  if (loading) {
    return (
      <main className="page full">
        <p className="muted">Đang mở bài đọc…</p>
      </main>
    )
  }

  if (error || !article) {
    return (
      <main className="page full stack">
        <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => navigate('/read')}>
          ← Quay lại
        </button>
        <div className="card stack">
          <p className="no" style={{ margin: 0, fontWeight: 700 }}>{error ?? 'Không tìm thấy bài đọc'}</p>
        </div>
      </main>
    )
  }

  const barPct =
    phase === 'done'
      ? 100
      : phase === 'quiz'
        ? Math.round(((qIdx + (pickedOption !== null ? 1 : 0)) / Math.max(1, article.questions.length)) * 100)
        : readProgress

  const activeTermId = activeTerm ? readingTermId(activeTerm.term.term) : null
  const activeTermSaved = activeTermId ? savedCardIds.has(activeTermId) : false
  const activeTermExample = activeTerm
    ? extractSentenceForTerm(activeTerm.paragraphEn, activeTerm.term.term)
    : ''

  return (
    <main className="page full rd-reader-page">
      {/* Sticky top bar */}
      <header className="rd-topbar">
        <div className="rd-topbar-row">
          <button
            type="button"
            className="icon-btn rd-back-btn"
            aria-label="Quay lại danh sách bài đọc"
            onClick={() => navigate(-1)}
          >
            ←
          </button>

          <div className="rd-topbar-title-wrap">
            <span className="label">{subjectLabel(article.subject)}</span>
            <strong className="rd-topbar-title">{article.title}</strong>
          </div>

          {phase === 'read' && (
            <div className="rd-font-controls" role="group" aria-label="Cỡ chữ">
              <button
                type="button"
                className="rd-font-btn"
                aria-label="Giảm cỡ chữ"
                disabled={fontSize <= MIN_READ_FONT}
                onClick={() => changeFont(-1)}
              >
                A-
              </button>
              <button
                type="button"
                className="rd-font-btn"
                aria-label="Tăng cỡ chữ"
                disabled={fontSize >= MAX_READ_FONT}
                onClick={() => changeFont(1)}
              >
                A+
              </button>
            </div>
          )}
        </div>

        <div className="progress rd-progress" aria-label={`Tiến độ ${barPct}%`}>
          <i style={{ width: `${Math.max(4, barPct)}%` }} />
        </div>
      </header>

      <div className="rd-reader-body">
        {phase === 'read' && (
          <>
            {/* Summary card */}
            <section className="rd-summary-card" aria-label="Tóm tắt bài đọc">
              <div className="rd-summary-head">
                <span className="rd-summary-emoji" aria-hidden="true">{article.emoji}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <h1 className="rd-article-h1">{article.title}</h1>
                  <p className="rd-article-h1-vi">{article.titleVi}</p>
                </div>
              </div>

              <div className="rd-summary-meta">
                <span className="rd-level-tag">{article.level}</span>
                <span className="rd-min-tag">
                  <img src={iconSrc('clock')} width={14} height={14} alt="" draggable={false} />
                  <span>{article.minutes} phút đọc</span>
                </span>
                <span className="rd-min-tag">
                  <img src={iconSrc('sparkle')} width={14} height={14} alt="" draggable={false} />
                  <span>{article.terms.length} thuật ngữ</span>
                </span>
              </div>

              <div className="rd-summary-box">
                <span className="label">TÓM TẮT NHANH</span>
                <p className="rd-summary-vi">{article.summaryVi}</p>
              </div>

              <p className="rd-hint-line">
                Chạm vào bất kỳ <span className="hl">từ màu vàng</span> nào để xem nghĩa và lưu vào sổ ôn tập.
              </p>
            </section>

            {/* Paragraphs */}
            <div className="stack" style={{ gap: 14 }}>
              {article.paragraphs.map((p, idx) => {
                const segs = splitParagraphByTerms(p.en, article.terms)
                const isPlaying = playingIdx === idx
                const showVi = Boolean(revealedVi[idx])

                return (
                  <article
                    key={idx}
                    ref={el => {
                      paragraphRefs.current[idx] = el
                    }}
                    className={`rd-para-card ${isPlaying ? 'playing' : ''}`}
                  >
                    <p
                      className="rd-para-en"
                      style={{ fontSize: `${fontSize}px` }}
                    >
                      {segs.map((seg, sIdx) =>
                        seg.kind === 'term' ? (
                          <button
                            key={sIdx}
                            type="button"
                            className="hl rd-term-btn"
                            onClick={() => setActiveTerm({ term: seg.term, paragraphEn: p.en })}
                          >
                            {seg.text}
                          </button>
                        ) : (
                          <span key={sIdx}>{seg.text}</span>
                        ),
                      )}
                    </p>

                    {showVi && (
                      <p className="rd-para-vi">{p.vi}</p>
                    )}

                    <div className="rd-para-actions">
                      <button
                        type="button"
                        className={`rd-para-btn ${isPlaying ? 'on' : ''}`}
                        aria-label={`Nghe đoạn ${idx + 1}`}
                        onClick={() => void handleSpeakParagraph(idx, p.en)}
                      >
                        <span aria-hidden="true">🔊</span>
                        <span>{isPlaying ? 'Đang đọc…' : 'Nghe'}</span>
                      </button>

                      <button
                        type="button"
                        className={`rd-para-btn ${showVi ? 'on' : ''}`}
                        aria-expanded={showVi}
                        onClick={() => toggleParagraphVi(idx)}
                      >
                        <span>{showVi ? 'Ẩn dịch' : 'Dịch'}</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Bottom CTA to Quiz */}
            <section className="rd-quiz-cta-card">
              <img
                className="sticker"
                src={stickerSrc('master-teach')}
                width={64}
                height={64}
                alt=""
                draggable={false}
              />
              <div className="grow">
                <strong className="rd-quiz-cta-title">Đọc xong rồi hả?</strong>
                <p className="small muted" style={{ margin: '2px 0 0' }}>
                  {article.questions.length > 0
                    ? `Làm nhanh ${article.questions.length} câu hỏi nhỏ để chốt kiến thức nhé!`
                    : 'Đánh dấu hoàn thành bài đọc này thôi!'}
                </p>
              </div>
              <button
                type="button"
                className="btn primary block"
                onClick={startQuiz}
              >
                {article.questions.length > 0
                  ? `Kiểm tra hiểu bài (${article.questions.length} câu) →`
                  : 'Hoàn thành bài đọc →'}
              </button>
            </section>
          </>
        )}

        {phase === 'quiz' && article.questions[qIdx] && (() => {
          const q = article.questions[qIdx]
          const answered = pickedOption !== null
          const isRight = pickedOption === q.answer

          return (
            <section className="card rd-quiz-card stack" style={{ gap: 16 }} aria-label="Câu hỏi kiểm tra">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="label">
                  CÂU HỎI {qIdx + 1} / {article.questions.length}
                </span>
                <span className="tag">Đúng {correctCount}</span>
              </div>

              <h2 className="rd-quiz-q">{q.q}</h2>

              <div className="stack" style={{ gap: 10 }}>
                {q.options.map((opt, idx) => {
                  let cls = 'rd-quiz-opt'
                  if (answered) {
                    if (idx === q.answer) cls += ' correct'
                    else if (idx === pickedOption) cls += ' wrong'
                    else cls += ' dim'
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={cls}
                      disabled={answered}
                      onClick={() => pickAnswer(idx)}
                    >
                      <span className="rd-opt-letter">{String.fromCharCode(65 + idx)}</span>
                      <span className="grow">{opt}</span>
                    </button>
                  )
                })}
              </div>

              {answered && (
                <div className={`rd-quiz-feedback ${isRight ? 'good' : 'bad'}`}>
                  <Mascot
                    mood={isRight ? 'correct' : 'wrong'}
                    size={54}
                    line={isRight ? 'Chuẩn bài rồi đạo hữu!' : 'Hơi lệch nhẹ xíu, xem giải thích nha!'}
                  />
                  <p className="rd-quiz-explain">{q.explainVi}</p>
                </div>
              )}

              {answered && (
                <button
                  type="button"
                  className={`btn ${isRight ? 'good' : 'primary'} block`}
                  onClick={nextQuestion}
                >
                  {qIdx + 1 < article.questions.length ? 'Câu tiếp theo →' : 'Xem kết quả →'}
                </button>
              )}
            </section>
          )
        })()}

        {phase === 'done' && (
          <section className="rd-finish-card" aria-label="Hoàn thành bài đọc">
            <Confetti />
            <img
              className="sticker rd-finish-sticker"
              src={mascotSrc('party')}
              width={118}
              height={118}
              alt=""
              draggable={false}
            />
            <span className="label">XUẤT QUAN THÀNH CÔNG</span>
            <h1 className="rd-finish-title">Đọc xong bài rồi!</h1>
            <p className="rd-finish-sub">{article.titleVi}</p>

            <div className="rd-finish-bento">
              {article.questions.length > 0 && (
                <div className="glass rd-finish-stat">
                  <span className="label">CÂU ĐÚNG</span>
                  <strong>
                    {correctCount}/{article.questions.length}
                  </strong>
                </div>
              )}
              <div className="glass rd-finish-stat">
                <span className="label">TỪ ĐÃ LƯU</span>
                <strong>+{savedInSession.size} từ đã lưu</strong>
              </div>
            </div>

            <div className="stack" style={{ gap: 10, width: '100%' }}>
              <button
                type="button"
                className="btn primary block"
                onClick={() => navigate('/read')}
              >
                Đọc bài tiếp theo →
              </button>
              <button
                type="button"
                className="btn block"
                onClick={() => navigate('/')}
              >
                Về trang Hôm nay
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Term Bottom Sheet */}
      {activeTerm && (
        <div
          className="rd-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Thuật ngữ ${activeTerm.term.term}`}
          onClick={e => {
            if (e.target === e.currentTarget) setActiveTerm(null)
          }}
        >
          <div className="rd-sheet">
            <div className="rd-sheet-head">
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <strong className="rd-sheet-term">{activeTerm.term.term}</strong>
                {activeTerm.term.pos && (
                  <span className="tag">
                    {POS_LABEL[activeTerm.term.pos] ?? activeTerm.term.pos}
                  </span>
                )}
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Nghe phát âm ${activeTerm.term.term}`}
                  onClick={() => void speak(activeTerm.term.term, 1)}
                >
                  🔊
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Đóng"
                  onClick={() => setActiveTerm(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            {activeTerm.term.ipa && (
              <div className="rd-sheet-ipa">{activeTerm.term.ipa}</div>
            )}

            <div className="rd-sheet-vi">{activeTerm.term.vi}</div>

            {activeTerm.term.note && (
              <div className="tile tile-sky rd-sheet-note">
                <span className="label" style={{ color: 'var(--t-sky-ink)' }}>GHI CHÚ</span>
                <p className="small" style={{ margin: '4px 0 0' }}>{activeTerm.term.note}</p>
              </div>
            )}

            {activeTermExample && (
              <div className="rd-sheet-example">
                <span className="label">TRONG BÀI</span>
                <p className="small" style={{ margin: '4px 0 0' }}>&ldquo;{activeTermExample}&rdquo;</p>
              </div>
            )}

            <button
              type="button"
              className={`btn ${activeTermSaved ? 'good' : 'primary'} block`}
              disabled={savingTerm}
              onClick={() => void handleSaveTerm(activeTerm.term, activeTerm.paragraphEn)}
            >
              {savingTerm
                ? 'Đang lưu…'
                : activeTermSaved
                  ? 'Đã lưu vào ôn tập ✓'
                  : 'Lưu vào ôn tập'}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
