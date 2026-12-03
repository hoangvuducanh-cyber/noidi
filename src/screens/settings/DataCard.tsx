import { useRef, useState, type ChangeEvent } from 'react'
import { sync } from '../../core/cloud'
import { exportBackup, importBackup } from '../../core/db'
import { today } from '../../core/text'
import { downloadJson, parseBackupPreview, type BackupPreview } from './helpers'

interface Props {
  onRestored: () => Promise<void> | void
}

interface PendingRestore {
  fileName: string
  raw: string
  preview: BackupPreview
}

export default function DataCard({ onRestored }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [pending, setPending] = useState<PendingRestore | null>(null)
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null)

  async function handleBackup() {
    setBackingUp(true)
    setNotice(null)
    try {
      const json = await exportBackup()
      const fileName = `noi-di-backup-${today()}.json`
      downloadJson(json, fileName)
      setNotice({ kind: 'good', text: `Đã tải file sao lưu ${fileName} về máy.` })
    } catch (err) {
      setNotice({
        kind: 'bad',
        text: err instanceof Error ? err.message : 'Không tạo được file sao lưu lúc này.',
      })
    } finally {
      setBackingUp(false)
    }
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setNotice(null)
    try {
      const raw = await file.text()
      const preview = parseBackupPreview(raw)
      setPending({ fileName: file.name, raw, preview })
    } catch (err) {
      setPending(null)
      setNotice({
        kind: 'bad',
        text: err instanceof Error ? err.message : 'File sao lưu không hợp lệ.',
      })
    }
  }

  async function confirmRestore() {
    if (!pending) return
    setRestoring(true)
    setNotice(null)
    try {
      await importBackup(pending.raw)
      await onRestored()
      void sync()
      setNotice({
        kind: 'good',
        text: `Đã khôi phục thành công ${pending.preview.cardCount} thẻ từ file ${pending.fileName}!`,
      })
      setPending(null)
    } catch (err) {
      setNotice({
        kind: 'bad',
        text: err instanceof Error ? err.message : 'Khôi phục thất bại, kiểm tra lại file nhé.',
      })
    } finally {
      setRestoring(false)
    }
  }

  return (
    <section className="tile tile-mint st-card" aria-label="Quản lý dữ liệu">
      <div className="st-card-head">
        <span className="st-card-ico" aria-hidden>
          💾
        </span>
        <div className="grow">
          <h2 className="st-card-title">Dữ liệu</h2>
          <p className="st-card-sub">
            Tải bản sao lưu (.json) về máy hoặc khôi phục lại toàn bộ thẻ &amp; chuỗi ngày học
          </p>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        aria-label="Chọn file sao lưu JSON để khôi phục"
        onChange={e => void handleFileSelected(e)}
      />

      {pending ? (
        <div className="st-confirm-box" role="region" aria-label="Xác nhận khôi phục dữ liệu">
          <div style={{ fontWeight: 700 }}>Xác nhận khôi phục dữ liệu?</div>
          <p className="small muted" style={{ margin: 0 }}>
            File <strong>{pending.fileName}</strong> gồm{' '}
            <strong>{pending.preview.cardCount} thẻ</strong> và{' '}
            <strong>{pending.preview.statCount} ngày học</strong>. Dữ liệu sẽ được gộp vào tiến độ
            hiện tại trên máy.
          </p>
          <div className="st-actions-2">
            <button
              type="button"
              className="btn"
              disabled={restoring}
              onClick={() => setPending(null)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="btn sun"
              disabled={restoring}
              aria-busy={restoring}
              onClick={() => void confirmRestore()}
            >
              {restoring ? (
                <>
                  <span className="st-spinner" aria-hidden />
                  Đang khôi phục…
                </>
              ) : (
                'Khôi phục ngay'
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="st-actions-2">
          <button
            type="button"
            className="btn primary"
            style={{ padding: '0 14px', whiteSpace: 'nowrap' }}
            disabled={backingUp}
            aria-busy={backingUp}
            onClick={() => void handleBackup()}
          >
            {backingUp ? (
              <>
                <span className="st-spinner" aria-hidden />
                Đang xuất…
              </>
            ) : (
              'Sao lưu'
            )}
          </button>
          <button
            type="button"
            className="btn sun"
            style={{ padding: '0 14px', whiteSpace: 'nowrap' }}
            onClick={() => fileRef.current?.click()}
          >
            Khôi phục
          </button>
        </div>
      )}

      {notice && (
        <div className={`st-alert ${notice.kind}`} role={notice.kind === 'bad' ? 'alert' : 'status'}>
          {notice.text}
        </div>
      )}
    </section>
  )
}
