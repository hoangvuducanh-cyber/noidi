import Dexie, { type EntityTable } from 'dexie'
import type { Card, DayStat, Settings } from './types'
import { today } from './text'

export const db = new Dexie('noidi') as Dexie & {
  cards: EntityTable<Card, 'id'>
  stats: EntityTable<DayStat, 'day'>
  kv: EntityTable<{ key: string; value: unknown }, 'key'>
  tomb: EntityTable<{ id: string; at: number }, 'id'> // deleted card ids, so deletes sync too
}
db.version(1).stores({
  cards: 'id, level, due, source, situationId, updatedAt',
  stats: 'day',
  kv: 'key',
})
db.version(2).stores({ tomb: 'id' })

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false, categories: [], minutesPerDay: 15, remindAt: '20:00', newPerDay: 5, freezes: 0,
}

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get('settings')
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) }
}
export async function saveSettings(patch: Partial<Settings>) {
  await db.kv.put({ key: 'settings', value: { ...(await getSettings()), ...patch, _at: Date.now() } })
}

/** Add to today's counters; every learning action should call this. */
export async function bump(delta: Partial<Omit<DayStat, 'day'>>) {
  const day = today()
  await db.transaction('rw', db.stats, async () => {
    const s = (await db.stats.get(day)) ?? { day, xp: 0, learned: 0, reviewed: 0, spoken: 0, minutes: 0 }
    for (const k of Object.keys(delta) as (keyof typeof delta)[]) if (k !== 'at') s[k] += delta[k] ?? 0
    s.at = Date.now()
    await db.stats.put(s)
  })
}

export async function deleteCard(id: string) {
  await db.transaction('rw', db.cards, db.tomb, async () => { await db.cards.delete(id); await db.tomb.put({ id, at: Date.now() }) })
}

/** Upsert a card without wiping SRS progress if it already exists. */
export async function saveCard(c: Card) {
  const old = await db.cards.get(c.id)
  await db.cards.put(old ? { ...old, note: c.note ?? old.note, updatedAt: Date.now() } : c)
}

export async function exportBackup() {
  return JSON.stringify({ v: 1, cards: await db.cards.toArray(), stats: await db.stats.toArray(), kv: await db.kv.toArray() })
}
export async function importBackup(json: string) {
  const d = JSON.parse(json)
  if (d?.v !== 1 || !Array.isArray(d.cards)) throw new Error('File backup không hợp lệ')
  await db.transaction('rw', db.cards, db.stats, db.kv, async () => {
    await db.cards.bulkPut(d.cards); await db.stats.bulkPut(d.stats ?? []); await db.kv.bulkPut(d.kv ?? [])
  })
}
