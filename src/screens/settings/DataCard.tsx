import { useRef, useState, type ChangeEvent } from 'react'
import { sync } from '../../core/cloud'
import { exportBackup, importBackup } from '../../core/db'
import { today } from '../../core/text'
import { downloadFile, parseBackupPreview, type BackupPreview } from './helpers'

export default function DataCard() {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ raw: string; preview: BackupPreview } | null>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const fail = (err: unknown) => setNote({ ok: false, text: err instanceof Error ? err.message : 'Có lỗi, thử lại nhé.' })
  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setNote(null)
    try { const raw = await f.text(); setPending({ raw, preview: parseBackupPreview(raw) }) } catch (err) { fail(err) }
  }
  async function restore() {
    if (!pending) return
    try {
      await importBackup(pending.raw); void sync()
      setNote({ ok: true, text: `Đã khôi phục ${pending.preview.cardCount} thẻ.` }); setPending(null)
    } catch (err) { fail(err) }
  }
  return (
    <section className="st-card">
      <h2>Dữ liệu</h2>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => void pick(e)} />
      {pending ? <>
        <p className="nd-sub">File có {pending.preview.cardCount} thẻ và {pending.preview.statCount} ngày học. Thẻ trùng trên máy sẽ được thay bằng bản trong file.</p>
        <div className="row"><button type="button" className="btn grow" onClick={() => setPending(null)}>Thôi</button><button type="button" className="btn primary grow" onClick={() => void restore()}>Khôi phục</button></div>
      </> : (
        <div className="row"><button type="button" className="btn grow" onClick={() => void exportBackup().then(j => downloadFile(j, `noi-di-backup-${today()}.json`)).catch(fail)}>Tải bản sao lưu</button><button type="button" className="btn grow" onClick={() => file.current?.click()}>Khôi phục</button></div>
      )}
      {note && <p className={note.ok ? 'fin-note' : 'sp-error'} role="status" style={{ margin: 0 }}>{note.text}</p>}
    </section>
  )
}
