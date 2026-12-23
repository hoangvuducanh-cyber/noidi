import { useEffect, useState } from 'react'
import { mascotSrc } from '../../core/Mascot'
import { saveSettings } from '../../core/db'
import { CATEGORY_EMOJI, CATEGORY_ORDER, categoryLabel } from '../learn/categories'
import { PACES } from '../settings/helpers'

/** Three short questions, one screen each. */
export default function Onboarding() {
  const [page, setPage] = useState(0)
  const [topics, setTopics] = useState<string[]>([])
  const [pace, setPace] = useState(5)
  const [saving, setSaving] = useState(false)
  // Each page, and the home screen after the last one, starts at the top.
  useEffect(() => { window.scrollTo(0, 0); return () => window.scrollTo(0, 0) }, [page])
  const toggle = (c: string) => setTopics(t => (t.includes(c) ? t.filter(x => x !== c) : [...t, c]))
  async function start() {
    setSaving(true)
    try { await saveSettings({ onboarded: true, categories: topics, newPerDay: pace }) } finally { setSaving(false) }
  }
  return (
    <main className="ob">
      <div className="ob-dots" role="img" aria-label={`Bước ${page + 1} trên 3`}>{[0, 1, 2].map(i => <i key={i} className={i <= page ? 'on' : ''} />)}</div>
      <div className="ob-body" key={page}>
        {page === 0 && <>
          <img className="sticker" src={mascotSrc('cat-full')} width={236} height={236} alt="" draggable={false} />
          <h1>Mở miệng ra là nói được</h1>
          <p>Mỗi ngày vài câu tiếng Anh dùng được ngay: nghe, nói theo, rồi đem ra trò chuyện với AI. Tiểu Vân nhắc bạn ôn đúng lúc sắp quên.</p>
        </>}
        {page === 1 && <>
          <img className="sticker" src={mascotSrc('brain')} width={132} height={132} alt="" draggable={false} />
          <h1>Bạn cần tiếng Anh để làm gì?</h1>
          <p>Chọn vài chủ đề, app xếp chúng lên đầu lộ trình.</p>
          <div className="nd-chip-wrap center">
            {CATEGORY_ORDER.map(c => <button key={c} type="button" className={`chip${topics.includes(c) ? ' on' : ''}`} aria-pressed={topics.includes(c)} onClick={() => toggle(c)}><span aria-hidden="true">{CATEGORY_EMOJI[c]}</span> {categoryLabel(c)}</button>)}
          </div>
        </>}
        {page === 2 && <>
          <img className="sticker" src={mascotSrc('dog-full')} width={152} height={152} alt="" draggable={false} />
          <h1>Mỗi ngày học bao nhiêu?</h1>
          <p>Ít mà đều thì nhớ lâu hơn. Đổi lại lúc nào cũng được trong Cài đặt.</p>
          <div className="ob-paces" role="radiogroup" aria-label="Nhịp học">
            {PACES.map(p => (
              <button key={p.value} type="button" role="radio" aria-checked={pace === p.value} className={`ob-pace${pace === p.value ? ' on' : ''}`} onClick={() => setPace(p.value)}>
                <strong>{p.name}</strong><span>{p.value} câu mới, khoảng {p.minutes} phút</span>
              </button>
            ))}
          </div>
        </>}
      </div>
      <div className="ob-foot">
        <button type="button" className="btn primary block" disabled={saving || (page === 1 && !topics.length)} onClick={() => (page < 2 ? setPage(page + 1) : void start())}>
          {page === 0 ? 'Bắt đầu' : page === 1 ? (topics.length ? 'Tiếp tục' : 'Chọn ít nhất một chủ đề') : 'Vào học thôi'}
        </button>
        {page > 0 && <button type="button" className="link-btn" onClick={() => setPage(page - 1)}>Quay lại</button>}
      </div>
    </main>
  )
}
