/**
 * Account, cloud sync and push reminders (Supabase). Everything works offline; sync is best-effort.
 * Conflict rule: per item, the newer client timestamp wins (cards: updatedAt, stats: at, settings: _at).
 */
import { createClient, type Session } from '@supabase/supabase-js'
import { db } from './db'
import { nextGolden, dueQueue } from './srs'
import { today } from './text'
import type { Card, DayStat } from './types'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
export const cloudEnabled = !!(URL_ && KEY)
export const sb = cloudEnabled ? createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true } }) : null

// ---------- auth ----------
export async function getSession(): Promise<Session | null> {
  return sb ? (await sb.auth.getSession()).data.session : null
}
export function onAuth(cb: (s: Session | null) => void) {
  return sb?.auth.onAuthStateChange((_e, s) => cb(s)).data.subscription
}
const authError = (m: string) => {
  if (/invalid login/i.test(m)) return 'Sai email hoặc mật khẩu'
  if (/not confirmed/i.test(m)) return 'Email chưa xác nhận. Mở thư được gửi tới và bấm link xác nhận nhé'
  if (/already registered/i.test(m)) return 'Email này đã có tài khoản, đăng nhập luôn nhé'
  if (/at least/i.test(m)) return 'Mật khẩu cần ít nhất 6 ký tự'
  if (/rate limit/i.test(m)) return 'Gửi email quá nhiều lần, đợi một lúc rồi thử lại'
  return m
}
export async function signUp(email: string, password: string) {
  if (!sb) throw new Error('Chưa bật đồng bộ')
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
  if (error) throw new Error(authError(error.message))
  return { needsConfirm: !data.session }
}
export async function signIn(email: string, password: string) {
  if (!sb) throw new Error('Chưa bật đồng bộ')
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error) throw new Error(authError(error.message))
  await sync()
}
export async function signOut() {
  await sb?.auth.signOut()
  await db.kv.bulkDelete(['sync:pull', 'sync:push'])
}

// ---------- sync ----------
type Row = { kind: 'card' | 'stat' | 'kv'; id: string; data: unknown; updated_at: number; deleted: boolean; server_at?: string }
export type SyncState = { at: number | null; busy: boolean; error: string | null }
let state: SyncState = { at: null, busy: false, error: null }
const listeners = new Set<(s: SyncState) => void>()
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; listeners.forEach(l => l(state)) }
export const syncState = () => state
export function onSync(l: (s: SyncState) => void) { listeners.add(l); return () => { listeners.delete(l) } }

const kvGet = async <T,>(k: string) => (await db.kv.get(k))?.value as T | undefined
const kvSet = (k: string, value: unknown) => db.kv.put({ key: k, value })

const maxStat = (a: DayStat, b: DayStat): DayStat => ({
  day: a.day, xp: Math.max(a.xp, b.xp), learned: Math.max(a.learned, b.learned), reviewed: Math.max(a.reviewed, b.reviewed),
  spoken: Math.max(a.spoken, b.spoken), minutes: Math.max(a.minutes, b.minutes), at: Math.max(a.at ?? 0, b.at ?? 0),
})

/** Apply rows pulled from the server. Exported for tests. */
export async function applyRemote(rows: Row[]) {
  await db.transaction('rw', db.cards, db.stats, db.kv, db.tomb, async () => {
    for (const r of rows) {
      if (r.kind === 'card') {
        const local = await db.cards.get(r.id)
        if (local && local.updatedAt > r.updated_at) continue
        if (r.deleted) { await db.cards.delete(r.id); continue }
        const tomb = await db.tomb.get(r.id)
        if (tomb && tomb.at > r.updated_at) continue
        await db.cards.put(r.data as Card)
      } else if (r.kind === 'stat') {
        const remote = r.data as DayStat, local = await db.stats.get(r.id)
        await db.stats.put(local ? maxStat(local, remote) : remote)
      } else if (r.kind === 'kv' && r.id === 'settings') {
        const local = await kvGet<{ _at?: number }>('settings')
        if ((local?._at ?? 0) < r.updated_at) await kvSet('settings', r.data)
      } else if (r.kind === 'kv' && r.id.startsWith('read:')) await kvSet(r.id, r.data)
    }
  })
}

/** What this device must push: changes since `since`. Exported for tests. */
export async function collectLocal(since: number): Promise<Row[]> {
  const cards = await db.cards.where('updatedAt').above(since).toArray()
  const tombs = (await db.tomb.toArray()).filter(t => t.at > since)
  const stats = (await db.stats.toArray()).filter(s => (s.at ?? 0) > since)
  const settings = await kvGet<{ _at?: number }>('settings')
  const read = (await db.kv.where('key').startsWith('read:').toArray()).map(k => ({ id: k.key, value: k.value as { at?: number } })).filter(k => (k.value.at ?? 0) > since)
  return [
    ...read.map(k => ({ kind: 'kv' as const, id: k.id, data: k.value, updated_at: k.value.at!, deleted: false })),
    ...cards.map(c => ({ kind: 'card' as const, id: c.id, data: c, updated_at: c.updatedAt, deleted: false })),
    ...tombs.map(t => ({ kind: 'card' as const, id: t.id, data: null, updated_at: t.at, deleted: true })),
    ...stats.map(s => ({ kind: 'stat' as const, id: s.day, data: s, updated_at: s.at ?? 0, deleted: false })),
    ...(settings && (settings._at ?? 0) > since ? [{ kind: 'kv' as const, id: 'settings', data: settings, updated_at: settings._at!, deleted: false }] : []),
  ]
}

let running: Promise<void> | null = null
/** Pull then push. Safe to call often; concurrent calls share one run. */
export function sync(): Promise<void> {
  running ??= (async () => {
    if (!sb || !(await getSession())) return
    set({ busy: true, error: null })
    try {
      const started = Date.now()
      let cursor = (await kvGet<string>('sync:pull')) ?? '1970-01-01T00:00:00Z'
      for (let page = 0; ; page++) {
        // Rows pushed together share one server_at, so later pages start *at* the last one seen (re-applying is harmless).
        const q = sb.from('sync_items').select('kind,id,data,updated_at,deleted,server_at')
        const { data, error } = await (page ? q.gte('server_at', cursor) : q.gt('server_at', cursor)).order('server_at').limit(500)
        if (error) throw error
        if (!data.length) break
        await applyRemote(data as Row[])
        cursor = data[data.length - 1].server_at
        await kvSet('sync:pull', cursor)
        if (data.length < 500) break
      }
      const since = (await kvGet<number>('sync:push')) ?? 0
      const rows = await collectLocal(since)
      for (let i = 0; i < rows.length; i += 300) {
        const { error } = await sb.rpc('sync_push', { items: rows.slice(i, i + 300) })
        if (error) throw error
      }
      await kvSet('sync:push', started)
      await kvSet('sync:pull', cursor) // our own pushes come back on next pull; harmless (same timestamps)
      await updatePushSchedule()
      set({ busy: false, at: Date.now() })
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : String(e) })
    }
  })().finally(() => { running = null })
  return running
}

/** Sync on start, when the app is hidden/resumed, and shortly after local changes. */
export function startAutoSync() {
  if (!sb) return
  let t: ReturnType<typeof setTimeout> | undefined
  const soon = () => { clearTimeout(t); t = setTimeout(() => void sync(), 4000) }
  db.cards.hook('creating', soon); db.cards.hook('updating', soon); db.stats.hook('updating', soon); db.stats.hook('creating', soon)
  document.addEventListener('visibilitychange', () => void sync())
  window.addEventListener('online', () => void sync())
  void sync()
}

// ---------- push reminders ----------
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!VAPID
/** iOS only allows push for apps added to the home screen. */
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, c => c.charCodeAt(0))
}

/** Ask permission (must be called from a tap) and register this device for reminders. */
export async function enablePush(): Promise<void> {
  if (!sb || !(await getSession())) throw new Error('Đăng nhập trước để bật nhắc học')
  if (!pushSupported()) throw new Error(isStandalone() ? 'Máy này chưa hỗ trợ thông báo' : 'Trên iPhone: Thêm vào Màn hình chính rồi mở app từ đó để bật thông báo')
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Thông báo đang bị chặn. Vào Cài đặt > Thông báo > Nói Đi để bật lại')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID!) })
  const j = sub.toJSON()
  await kvSet('push:endpoint', j.endpoint)
  const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth })
  if (error) throw error
  await updatePushSchedule()
}
export async function disablePush() {
  const reg = await navigator.serviceWorker?.ready
  const sub = await reg?.pushManager.getSubscription()
  if (sub) { await sb?.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
  await db.kv.delete('push:endpoint')
}
export const pushEnabled = async () => !!(await kvGet<string>('push:endpoint')) && Notification?.permission === 'granted'

/** Tell the server when the next golden time is, so the cron can remind at the right moment. */
async function updatePushSchedule() {
  const endpoint = await kvGet<string>('push:endpoint')
  if (!sb || !endpoint) return
  const cards = await db.cards.toArray()
  const now = Date.now()
  const dueNow = dueQueue(cards, now).length
  const next = dueNow ? { at: now, count: dueNow } : nextGolden(cards, now)
  const settings = await kvGet<{ remindAt?: string }>('settings')
  const studied = (await db.stats.get(today()))?.xp ? today() : null
  await sb.from('push_subs').update({
    next_due: next?.at ?? null, due_count: next ? (dueNow || next.count) : 0,
    tz_offset: -new Date().getTimezoneOffset(), remind_at: settings?.remindAt ?? '20:00',
    ...(studied ? { last_study_day: studied } : {}), updated_at: new Date().toISOString(),
  }).eq('endpoint', endpoint)
}
