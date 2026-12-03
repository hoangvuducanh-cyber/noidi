import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { mascotSrc } from '../core/Mascot'
import { getSession, onAuth } from '../core/cloud'
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../core/db'
import type { Settings as AppSettings } from '../core/types'
import AccountCard from './settings/AccountCard'
import DataCard from './settings/DataCard'
import ReminderCard from './settings/ReminderCard'
import SoundCard from './settings/SoundCard'
import StudyCard from './settings/StudyCard'
import { BUILD_DATE } from './settings/helpers'
import './settings/settings.css'

const SettingsHero = memo(function SettingsHero({ onBack }: { onBack: () => void }) {
  return (
    <header className="st-hero" aria-label="Cài đặt">
      <div className="st-hero-blob" aria-hidden="true" />
      <div className="st-hero-top">
        <button
          type="button"
          className="icon-btn st-back-btn"
          aria-label="Quay lại Hôm nay"
          onClick={onBack}
        >
          ←
        </button>
        <div className="grow">
          <span className="label">TÙY CHỈNH</span>
          <h1 className="st-hero-title">Cài đặt</h1>
          <p className="st-hero-sub">Âm thanh, đồng bộ, nhắc giờ vàng &amp; nhịp học mỗi ngày</p>
        </div>
        <img
          className="sticker st-hero-sticker"
          src={mascotSrc('cat')}
          width={64}
          height={64}
          alt=""
          draggable={false}
        />
      </div>
    </header>
  )
})

export default function Settings() {
  const navigate = useNavigate()
  const liveSettings = useLiveQuery(() => getSettings(), [])
  const [draft, setDraft] = useState<{ base: AppSettings | undefined; patch: Partial<AppSettings> }>({
    base: undefined,
    patch: {},
  })
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const [session, setSession] = useState<Session | null>(null)
  const [sessionReady, setSessionReady] = useState(false)

  useEffect(() => {
    let active = true
    void getSession()
      .then(s => {
        if (active) {
          setSession(s)
          setSessionReady(true)
        }
      })
      .catch(() => {
        if (active) setSessionReady(true)
      })
    const sub = onAuth(s => {
      if (active) {
        setSession(s)
        setSessionReady(true)
      }
    })
    return () => {
      active = false
      sub?.unsubscribe()
    }
  }, [])

  const activePatch = draft.base === liveSettings ? draft.patch : {}
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...liveSettings,
    ...activePatch,
  }

  const handleSave = useCallback(
    (patch: Partial<AppSettings>) => {
      setDraft(prev => ({
        base: liveSettings,
        patch: prev.base === liveSettings ? { ...prev.patch, ...patch } : patch,
      }))
      const next = saveQueueRef.current.then(() => saveSettings(patch))
      saveQueueRef.current = next.catch(() => {})
      return next
    },
    [liveSettings],
  )

  const handleRestored = useCallback(async () => {
    const fresh = await getSettings()
    setDraft({ base: liveSettings, patch: fresh })
  }, [liveSettings])

  const goHome = useCallback(() => navigate('/'), [navigate])

  return (
    <main className="page full st-page">
      <SettingsHero onBack={goHome} />

      <SoundCard />

      <AccountCard session={session} sessionReady={sessionReady} />

      <ReminderCard
        session={session}
        remindAt={settings.remindAt || '20:00'}
        onSaveRemindAt={remindAt => handleSave({ remindAt })}
      />

      <StudyCard
        newPerDay={settings.newPerDay || 5}
        minutesPerDay={settings.minutesPerDay || 15}
        onSave={handleSave}
      />

      <DataCard onRestored={handleRestored} />

      <footer className="st-footer">
        <div>
          Nói Đi · Bản {import.meta.env.MODE} · {BUILD_DATE}
        </div>
        <div>Bộ sticker gốc: Tiểu Vân &amp; Sư phụ Hạc</div>
      </footer>
    </main>
  )
}
