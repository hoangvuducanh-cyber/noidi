import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { getSession, onAuth, sync } from '../core/cloud'
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../core/db'
import type { Settings as Prefs } from '../core/types'
import Icon from '../ui/Icon'
import AccountCard from './settings/AccountCard'
import DataCard from './settings/DataCard'
import ReminderCard from './settings/ReminderCard'
import SoundCard from './settings/SoundCard'
import StudyCard from './settings/StudyCard'
import { BUILD_DATE } from './settings/helpers'
import './settings/settings.css'

export default function Settings() {
  const navigate = useNavigate()
  const saved = useLiveQuery(() => getSettings(), [])
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const queue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let active = true
    const got = (s: Session | null) => { if (active) { setSession(s); setReady(true) } }
    void getSession().then(got, () => got(null))
    const sub = onAuth(got)
    return () => { active = false; sub?.unsubscribe() }
  }, [])

  // One write at a time: every save reads the row, merges and writes it back.
  const save = useCallback((patch: Partial<Prefs>) => {
    const next = queue.current.then(() => saveSettings(patch))
    queue.current = next.catch(() => {})
    void next.then(() => sync(), () => {})
    return next
  }, [])
  const prefs = { ...DEFAULT_SETTINGS, ...saved }
  return (
    <main className="page full st">
      <header className="bar-head"><button type="button" className="icon-btn" aria-label="Quay lại" onClick={() => navigate('/')}><Icon name="back" /></button><h1>Cài đặt</h1></header>
      <StudyCard prefs={prefs} onSave={save} />
      <SoundCard />
      <ReminderCard session={session} remindAt={prefs.remindAt} onSaveRemindAt={remindAt => save({ remindAt })} />
      <AccountCard session={session} sessionReady={ready} />
      <DataCard />
      <p className="nd-sub" style={{ textAlign: 'center' }}>Nói Đi, bản {BUILD_DATE}</p>
    </main>
  )
}
