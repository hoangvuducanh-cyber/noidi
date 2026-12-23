import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { tidyCheck } from './ai'
import { applyRemote, collectLocal } from './cloud'
import { db, exportBackup, importBackup } from './db'
import { HOUR, dueQueue, newCard, newSavedCard } from './srs'

beforeEach(async () => { await Promise.all([db.cards.clear(), db.stats.clear(), db.kv.clear(), db.tomb.clear()]) })

describe('saving', () => {
  it('a sentence saved from a chat or video comes up for review', () => {
    const c = newSavedCard({ id: 'u:1', en: 'Sounds good.', vi: 'Nghe ổn đó.', source: 'ai' }, 0)
    expect(dueQueue([c], 4 * HOUR)).toHaveLength(1)
    expect(dueQueue([c], HOUR)).toHaveLength(0)
  })
  it('a restored backup is pushed to the cloud and leaves the sync cursors alone', async () => {
    await db.cards.put({ ...newCard({ id: 'a', en: 'a', vi: 'a', source: 'manual' }, 0), updatedAt: 5 })
    await db.kv.put({ key: 'sync:push', value: 1 })
    const json = await exportBackup()
    await db.cards.clear(); await db.kv.put({ key: 'sync:push', value: 777 })
    const before = Date.now() - 1
    await importBackup(json)
    expect((await db.kv.get('sync:push'))!.value).toBe(777)
    expect((await collectLocal(before)).map(r => r.id)).toContain('a')
  })
  it('finished articles sync both ways', async () => {
    await db.kv.put({ key: 'read:cpu', value: { done: true, at: 50 } })
    expect((await collectLocal(10)).find(r => r.id === 'read:cpu')).toMatchObject({ kind: 'kv', updated_at: 50 })
    await applyRemote([{ kind: 'kv', id: 'read:ram', data: { done: true, at: 9 }, updated_at: 9, deleted: false }])
    expect((await db.kv.get('read:ram'))?.value).toMatchObject({ done: true })
  })
})

describe('AI answers are tidied', () => {
  it('clamps scores and never calls silence understood', () => {
    expect(tidyCheck({ heard: ' hi ', score: 85, wrongWords: [], understood: true, tip: ' ' })).toEqual({ heard: 'hi', score: 0.85, wrongWords: [], understood: true, tip: undefined })
    expect(tidyCheck({ heard: '', score: 1, wrongWords: [], understood: true }).understood).toBe(false)
  })
})
