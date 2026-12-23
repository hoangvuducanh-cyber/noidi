import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadVideoIndex } from '../../core/content'
import type { VideoIndex } from '../../core/types'
import { categoryLabel } from '../learn/categories'
import './listen.css'

export default function VideoList() {
  const [videos, setVideos] = useState<VideoIndex['videos'] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    loadVideoIndex().then(d => setVideos(d.videos ?? []), () => setFailed(true))
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  if (failed) return <div className="card stack"><p style={{ margin: 0 }}>Không tải được danh sách. Kiểm tra mạng rồi thử lại nhé.</p><button type="button" className="btn" onClick={load}>Thử lại</button></div>
  if (!videos) return <div className="skeletons" aria-label="Đang tải"><i /><i /></div>
  return (
    <>
      <p className="nd-sub" style={{ marginBottom: 16 }}>Nghe người thật nói, chép lại từng câu rồi nói theo.</p>
      <div className="video-list">
        {videos.map(v => (
          <Link key={v.id} to={`/listen/${v.id}`} className="video-card">
            <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} width={320} height={180} alt="" loading="lazy" />
            <span className="video-info"><span className="grow"><strong lang="en">{v.title}</strong><span>{categoryLabel(v.category)}</span></span><span className="lvl">{v.level}</span></span>
          </Link>
        ))}
      </div>
    </>
  )
}
