import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, exportBackup, importBackup } from '../core/db'
import { Mascot } from '../core/Mascot'
import { speak } from '../core/speech'
import { isSpeakable, MAX_LEVEL } from '../core/srs'
import { today } from '../core/text'
import type { Card } from '../core/types'
import './learn/learn.css'
import './notebook/notebook.css'
import { cardsToCsv } from './learn/lessonHelpers'
import AddCardSheet from './notebook/AddCardSheet'
import CardSheet from './notebook/CardSheet'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

type Segment = 'all' | 'hard' | 'speakable' | 'reading' | 'video' | 'ai'

const SEGMENTS: { key: Segment; label: string; icon: string }[] = [
  { key: 'all', label: 'Tất cả', icon: 'notebook' },
  { key: 'hard', label: 'Hay sai', icon: 'flame' },
  { key: 'speakable', label: 'Nói được', icon: 'sparkle' },
  { key: 'reading', label: 'Bài đọc', icon: 'read' },
  { key: 'video', label: 'Từ video', icon: 'play' },
  { key: 'ai', label: 'Từ AI', icon: 'chat' },
]

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Notebook() {
  const cards = useLiveQuery(() => db.cards.orderBy('updatedAt').reverse().toArray(), [])
  const [segment, setSegment] = useState<Segment>('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const list = useMemo(() => cards ?? [], [cards])

  const counts = useMemo<Record<Segment, number>>(
    () => ({
      all: list.length,
      hard: list.filter(c => c.wrong >= 2).length,
      speakable: list.filter(isSpeakable).length,
      reading: list.filter(c => c.source === 'reading').length,
      video: list.filter(c => c.source === 'video').length,
      ai: list.filter(c => c.source === 'ai').length,
    }),
    [list],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter(c => {
      if (segment === 'hard' && c.wrong < 2) return false
      if (segment === 'speakable' && !isSpeakable(c)) return false
      if (segment === 'reading' && c.source !== 'reading') return false
      if (segment === 'video' && c.source !== 'video') return false
      if (segment === 'ai' && c.source !== 'ai') return false
      if (q) {
        const hay = `${c.en} ${c.vi} ${c.note ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [list, segment, query])

  const selectedCard: Card | undefined = selectedId
    ? list.find(c => c.id === selectedId)
    : undefined

  function handleExportCsv() {
    const csv = cardsToCsv(list)
    downloadBlob(csv, `noi-di-so-tay-${today()}.csv`, 'text/csv;charset=utf-8')
    setShowMenu(false)
    setNotice({ kind: 'good', text: `Đã xuất ${list.length} câu ra file CSV (dùng được cho Anki).` })
  }

  async function handleBackup() {
    try {
      const json = await exportBackup()
      downloadBlob(json, `noi-di-backup-${today()}.json`, 'application/json')
      setShowMenu(false)
      setNotice({ kind: 'good', text: 'Đã tải file sao lưu về máy.' })
    } catch {
      setShowMenu(false)
      setNotice({ kind: 'bad', text: 'Không tạo được file sao lưu lúc này.' })
    }
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      await importBackup(text)
      setShowMenu(false)
      setNotice({ kind: 'good', text: 'Đã khôi phục dữ liệu thành công!' })
    } catch (err) {
      setShowMenu(false)
      setNotice({
        kind: 'bad',
        text: err instanceof Error ? err.message : 'File khôi phục không hợp lệ.',
      })
    }
  }

  return (
    <main className="page stack" style={{ gap: 16 }}>
      <header className="nb-hero">
        <div className="nb-hero-blob" aria-hidden="true" />
        <div className="nb-hero-top">
          <div className="grow" style={{ minWidth: 0 }}>
            <span className="label">BÍ KÍP ĐÃ LƯU</span>
            <h1 className="nb-hero-title">Sổ tay</h1>
            <p className="nb-hero-sub">
              {list.length} thẻ đã lưu · {counts.speakable} nói được
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              className="nb-action-btn primary"
              aria-label="Thêm câu mới"
              onClick={() => setShowAdd(true)}
            >
              ＋
            </button>
            <button
              type="button"
              className="nb-action-btn"
              aria-label="Mở menu xuất và sao lưu"
              onClick={() => setShowMenu(true)}
            >
              ⋯
            </button>
          </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={e => void handleRestoreFile(e)}
      />

      {notice && (
        <div className={`nb-notice ${notice.kind} small`} role="status">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>{notice.text}</span>
            <button
              type="button"
              className="btn ghost small"
              style={{ minHeight: 44, padding: '0 8px' }}
              onClick={() => setNotice(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="nb-segments" role="tablist" aria-label="Bộ lọc sổ tay">
        {SEGMENTS.map(seg => (
          <button
            key={seg.key}
            type="button"
            role="tab"
            aria-selected={segment === seg.key}
            className={`nb-seg-chip seg-${seg.key} ${segment === seg.key ? 'on' : ''}`}
            onClick={() => setSegment(seg.key)}
          >
            <img src={iconSrc(seg.icon)} width={16} height={16} alt="" draggable={false} />
            <span>{seg.label}</span>
            <span className="nb-seg-count">{counts[seg.key]}</span>
          </button>
        ))}
      </div>

      <input
        className="input"
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Tìm từ vựng, câu tiếng Anh hoặc nghĩa tiếng Việt…"
        aria-label="Tìm kiếm trong sổ tay"
      />

      {filtered.length === 0 ? (
        <div className="nb-empty">
          <Mascot
            mood="empty"
            size={84}
            line={
              list.length === 0
                ? 'Sổ tay trống trơn nè… học thêm vài câu hoặc bấm ＋ tự thêm nha!'
                : 'Không thấy thẻ nào khớp bộ lọc này hết á!'
            }
          />
          {list.length === 0 && (
            <button type="button" className="btn primary" onClick={() => setShowAdd(true)}>
              ＋ Thêm câu đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {filtered.map(card => {
            const speakable = isSpeakable(card)
            const isWord = card.kind === 'word'
            return (
              <div key={card.id} className={`nb-row${isWord ? ' is-word' : ''}`}>
                {isWord && (
                  <span className="nb-word-emoji" aria-hidden="true">
                    {card.emoji || '✨'}
                  </span>
                )}
                <button
                  type="button"
                  className="nb-row-main"
                  onClick={() => setSelectedId(card.id)}
                >
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <strong
                      className={isWord ? 'hl' : ''}
                      style={{ fontSize: 16, fontWeight: 800 }}
                    >
                      {card.en}
                    </strong>
                    {isWord && card.ipa && <span className="nb-ipa">{card.ipa}</span>}
                    {isWord && card.pos && <span className="nb-pos">{card.pos}</span>}
                  </div>
                  <span className="nb-row-vi">{card.vi}</span>
                  <span className="nb-dots" aria-label={`Cấp độ ${card.level} trên ${MAX_LEVEL}`}>
                    {Array.from({ length: MAX_LEVEL }, (_, i) => (
                      <span
                        key={i}
                        className={`nb-dot ${i < card.level ? (speakable ? 'speakable' : 'on') : ''}`}
                      />
                    ))}
                    {speakable && (
                      <span className="small ok" style={{ marginLeft: 4, fontWeight: 800 }}>
                        Nói được ✓
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Nghe câu ${card.en}`}
                  onClick={() => void speak(card.en, 1)}
                >
                  🔊
                </button>
              </div>
            )
          })}
        </div>
      )}

      {selectedCard && (
        <CardSheet card={selectedCard} onClose={() => setSelectedId(null)} />
      )}

      {showAdd && <AddCardSheet onClose={() => setShowAdd(false)} />}

      {showMenu && (
        <div
          className="nb-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Menu sổ tay"
          onClick={e => {
            if (e.target === e.currentTarget) setShowMenu(false)
          }}
        >
          <div className="nb-sheet">
            <div className="nb-sheet-head">
              <h2 style={{ margin: 0 }}>Xuất &amp; sao lưu</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="Đóng menu"
                onClick={() => setShowMenu(false)}
              >
                ✕
              </button>
            </div>
            <button type="button" className="btn nb-menu-btn" onClick={handleExportCsv}>
              Xuất CSV (nhập vào Anki)
            </button>
            <button type="button" className="btn nb-menu-btn" onClick={() => void handleBackup()}>
              Sao lưu toàn bộ (.json)
            </button>
            <button
              type="button"
              className="btn nb-menu-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Khôi phục từ file sao lưu
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
