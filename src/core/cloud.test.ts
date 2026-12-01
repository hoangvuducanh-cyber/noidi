import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, deleteCard } from './db'
import { applyRemote, collectLocal } from './cloud'
import { newCard } from './srs'

const card = (id: string, updatedAt: number, level = 1) => ({ ...newCard({ id, en: id, vi: id, source: 'lesson' as const }, 0), level, updatedAt })
const row = (c: ReturnType<typeof card>, deleted = false) => ({ kind: 'card' as const, id: c.id, data: deleted ? null : c, updated_at: c.updatedAt, deleted })

beforeEach(async () => { await Promise.all([db.cards.clear(), db.stats.clear(), db.kv.clear(), db.tomb.clear()]) })

describe('sync merge', () => {
  it('newer remote card wins, older remote card is ignored', async () => {
    await db.cards.put(card('a', 100, 2))
    await db.cards.put(card('b', 300, 4))
    await applyRemote([row(card('a', 200, 3)), row(card('b', 250, 1))])
    expect((await db.cards.get('a'))!.level).toBe(3)
    expect((await db.cards.get('b'))!.level).toBe(4)
  })
  it('remote delete removes an older local card but not a newer one', async () => {
    await db.cards.put(card('a', 100)); await db.cards.put(card('b', 500))
    await applyRemote([row(card('a', 200), true), row(card('b', 200), true)])
    expect(await db.cards.get('a')).toBeUndefined()
    expect(await db.cards.get('b')).toBeDefined()
  })
  it('a local delete is not undone by an older remote copy, and is pushed', async () => {
    await db.cards.put(card('a', 100))
    await deleteCard('a')
    await applyRemote([row(card('a', 150))])
    expect(await db.cards.get('a')).toBeUndefined()
    const out = await collectLocal(0)
    expect(out.find(r => r.id === 'a')).toMatchObject({ deleted: true })
  })
  it('day stats merge by max so two devices never lose XP', async () => {
    await db.stats.put({ day: 'd', xp: 30, learned: 5, reviewed: 0, spoken: 1, minutes: 0, at: 10 })
    await applyRemote([{ kind: 'stat', id: 'd', data: { day: 'd', xp: 20, learned: 8, reviewed: 3, spoken: 0, minutes: 0, at: 20 }, updated_at: 20, deleted: false }])
    expect(await db.stats.get('d')).toMatchObject({ xp: 30, learned: 8, reviewed: 3, spoken: 1, at: 20 })
  })
  it('collectLocal only returns changes after the cursor', async () => {
    await db.cards.put(card('old', 100)); await db.cards.put(card('new', 900))
    expect((await collectLocal(500)).map(r => r.id)).toEqual(['new'])
  })
})
