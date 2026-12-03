import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { loadReadingIndex } from '../../core/content'
import { db } from '../../core/db'
import { Mascot } from '../../core/Mascot'
import type { ArticleMeta } from '../../core/types'
import { groupArticlesBySubject } from './readHelpers'
import './read.css'

const base = import.meta.env.BASE_URL
const stickerSrc = (name: string) => `${base}stickers/${name}.png`
const iconSrc = (name: string) => `${base}icons/${name}.png`

export default function ReadingList({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate()
  const [articles, setArticles] = useState<ArticleMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const doneRows = useLiveQuery(() => db.kv.where('key').startsWith('read:').toArray(), [])

  useEffect(() => {
    let active = true
    loadReadingIndex()
      .then(idx => {
        if (!active) return
        setArticles(idx.articles ?? [])
        setLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Không tải được danh sách bài đọc')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const doneIds = useMemo(() => {
    const set = new Set<string>()
    for (const row of doneRows ?? []) {
      const val = row.value as { done?: boolean } | undefined
      if (val?.done) set.add(row.key.slice('read:'.length))
    }
    return set
  }, [doneRows])

  const groups = useMemo(() => groupArticlesBySubject(articles), [articles])
  const doneCount = useMemo(
    () => articles.filter(a => doneIds.has(a.id)).length,
    [articles, doneIds],
  )

  const content = (
    <div className="stack" style={{ gap: 18 }}>
      <section className="rd-hero" aria-label="Đọc hiểu chuyên ngành">
        <div className="rd-hero-blob" aria-hidden="true" />
        <div className="rd-hero-copy">
          <span className="label">ĐỌC GIÁO TRÌNH IT</span>
          <h2 className="rd-hero-title">Đọc hiểu</h2>
          <p className="rd-hero-pitch">
            Đọc giáo trình tiếng Anh không cần tra từ điển
          </p>
          {articles.length > 0 && (
            <span className="rd-hero-pill">
              <img src={iconSrc('read')} width={16} height={16} alt="" draggable={false} />
              <span>
                {doneCount}/{articles.length} bài đã đọc
              </span>
            </span>
          )}
        </div>
        <img
          className="sticker rd-hero-sticker"
          src={stickerSrc('master-teach')}
          width={104}
          height={104}
          alt=""
          draggable={false}
        />
      </section>

      {loading ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Đang tải kho bài đọc…</p>
        </div>
      ) : error ? (
        <div className="card stack">
          <p className="no" style={{ margin: 0, fontWeight: 700 }}>{error}</p>
        </div>
      ) : groups.length === 0 ? (
        <div className="card">
          <Mascot mood="empty" size={72} line="Sư phụ Hạc đang soạn thêm bài đọc mới cho đạo hữu nha!" />
        </div>
      ) : (
        groups.map(group => {
          const groupDone = group.articles.filter(a => doneIds.has(a.id)).length
          return (
            <section key={group.subject} className="stack" style={{ gap: 10 }} aria-label={group.label}>
              <div className="rd-group-head">
                <h3 className="rd-group-title">{group.label}</h3>
                <span className="tag">
                  {groupDone}/{group.articles.length} bài
                </span>
              </div>

              <div className="stack" style={{ gap: 10 }}>
                {group.articles.map(article => {
                  const done = doneIds.has(article.id)
                  return (
                    <button
                      key={article.id}
                      type="button"
                      className={`rd-article-row ${done ? 'done' : ''}`}
                      onClick={() => navigate(`/read/${article.id}`)}
                    >
                      <span className="rd-article-emoji" aria-hidden="true">
                        {article.emoji}
                      </span>

                      <span className="rd-article-copy">
                        <span className="rd-article-title">{article.title}</span>
                        <span className="rd-article-vi">{article.titleVi}</span>
                        <span className="rd-article-meta">
                          <span className="rd-level-tag">{article.level}</span>
                          <span className="rd-min-tag">
                            <img src={iconSrc('clock')} width={13} height={13} alt="" draggable={false} />
                            <span>{article.minutes} phút</span>
                          </span>
                        </span>
                      </span>

                      <span
                        className={`rd-done-check ${done ? 'done' : ''}`}
                        aria-label={done ? 'Đã đọc xong' : 'Chưa đọc'}
                      >
                        {done ? '✓' : '→'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })
      )}
    </div>
  )

  if (embedded) return content

  return <main className="page">{content}</main>
}
