import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { loadReadingIndex } from '../../core/content'
import { db } from '../../core/db'
import type { ArticleMeta } from '../../core/types'
import Icon from '../../ui/Icon'
import { groupArticlesBySubject } from './readHelpers'

export default function ReadingList() {
  const [articles, setArticles] = useState<ArticleMeta[] | null>(null)
  const [failed, setFailed] = useState(false)
  const rows = useLiveQuery(() => db.kv.where('key').startsWith('read:').toArray(), [])
  const done = useMemo(() => new Set((rows ?? []).filter(r => (r.value as { done?: boolean } | undefined)?.done).map(r => r.key.slice(5))), [rows])
  const load = useCallback(() => {
    setFailed(false)
    loadReadingIndex().then(d => setArticles(d.articles ?? []), () => setFailed(true))
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  if (failed) return <div className="card stack"><p style={{ margin: 0 }}>Không tải được danh sách. Kiểm tra mạng rồi thử lại nhé.</p><button type="button" className="btn" onClick={load}>Thử lại</button></div>
  if (!articles) return <div className="skeletons" aria-label="Đang tải"><i /><i /><i /></div>
  return (
    <>
      <p className="nd-sub">Bài ngắn bằng tiếng Anh cho các môn đang học. Chạm từ tô vàng là ra nghĩa.</p>
      {groupArticlesBySubject(articles).map(g => (
        <section key={g.subject} className="shelf">
          <h2>{g.label}</h2>
          <ul className="sit-list">
            {g.articles.map(a => (
              <li key={a.id}>
                <Link to={`/read/${a.id}`} className={done.has(a.id) ? 'done' : ''}>
                  <span className="sit-emoji tile-sky" aria-hidden="true">{a.emoji}</span>
                  <span className="grow"><strong>{a.titleVi}</strong><span className="sit-note" lang="en">{a.title}</span></span>
                  {done.has(a.id) ? <span className="tick" aria-label="Đã đọc"><Icon name="check" size={18} /></span> : <span className="lvl">{a.minutes} phút</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
