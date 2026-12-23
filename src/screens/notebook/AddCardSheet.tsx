import { useState, type FormEvent } from 'react'
import { AiError, aiEnabled, define } from '../../core/ai'
import { saveCard } from '../../core/db'
import { sfx } from '../../core/fx'
import { newSavedCard } from '../../core/srs'
import Sheet from '../../ui/Sheet'

export default function AddCardSheet({ onClose }: { onClose: () => void }) {
  const [en, setEn] = useState('')
  const [vi, setVi] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function translate() {
    setBusy(true); setError('')
    try { setVi((await define(en.trim())).vi) } catch (err) { setError(err instanceof AiError ? err.message : 'Chưa dịch được, bạn tự gõ nghĩa nhé.') } finally { setBusy(false) }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!en.trim() || !vi.trim() || busy) return
    setBusy(true)
    await saveCard(newSavedCard({ id: `u:${crypto.randomUUID()}`, en: en.trim(), vi: vi.trim(), source: 'manual' }))
    sfx.correct()
    onClose()
  }
  return (
    <Sheet title="Thêm câu của bạn" onClose={onClose}>
      <form className="stack" onSubmit={e => void submit(e)}>
        <label className="field">Câu tiếng Anh<input className="input" value={en} onChange={e => setEn(e.target.value)} placeholder="Could I get the bill, please?" autoCapitalize="sentences" /></label>
        <label className="field">Nghĩa tiếng Việt<input className="input" value={vi} onChange={e => setVi(e.target.value)} placeholder="Cho mình tính tiền nhé" /></label>
        {aiEnabled && en.trim() && !vi.trim() && <button type="button" className="btn" disabled={busy} onClick={() => void translate()}>{busy ? 'Đang dịch…' : 'Dịch giúp mình'}</button>}
        {error && <p className="sp-error" role="alert">{error}</p>}
        <button type="submit" className="btn primary block" disabled={!en.trim() || !vi.trim() || busy}>Lưu và đưa vào lịch ôn</button>
      </form>
    </Sheet>
  )
}
