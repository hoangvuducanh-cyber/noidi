import { useState } from 'react'
import { saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { newCard } from '../../core/srs'

interface Props {
  onClose: () => void
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export default function AddCardSheet({ onClose }: Props) {
  const [en, setEn] = useState('')
  const [vi, setVi] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!en.trim() || !vi.trim() || saving) return
    setSaving(true)
    try {
      const card = newCard({
        id: 'u:' + makeUuid(),
        en: en.trim(),
        vi: vi.trim(),
        source: 'manual',
      })
      if (note.trim()) card.note = note.trim()
      await saveCard(card)
      sfx.correct()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="nb-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Thêm câu mới"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form className="nb-sheet" onSubmit={handleSubmit}>
        <div className="nb-sheet-head">
          <h2 style={{ margin: 0 }}>Thêm câu của bạn</h2>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <label htmlFor="add-en" className="small muted" style={{ fontWeight: 700 }}>
            Câu tiếng Anh
          </label>
          <input
            id="add-en"
            className="input"
            type="text"
            value={en}
            onChange={e => setEn(e.target.value)}
            placeholder="Ví dụ: Could I get the bill, please?"
            autoFocus
            required
          />
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <label htmlFor="add-vi" className="small muted" style={{ fontWeight: 700 }}>
            Nghĩa tiếng Việt
          </label>
          <input
            id="add-vi"
            className="input"
            type="text"
            value={vi}
            onChange={e => setVi(e.target.value)}
            placeholder="Ví dụ: Cho mình tính tiền nhé."
            required
          />
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <label htmlFor="add-note" className="small muted" style={{ fontWeight: 700 }}>
            Ghi chú (tuỳ chọn)
          </label>
          <textarea
            id="add-note"
            className="input"
            rows={2}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Mẹo nhớ hoặc tình huống dùng…"
          />
        </div>

        <button
          type="submit"
          className="btn primary block"
          disabled={!en.trim() || !vi.trim() || saving}
        >
          {saving ? 'Đang lưu…' : 'Lưu vào sổ tay'}
        </button>
      </form>
    </div>
  )
}
