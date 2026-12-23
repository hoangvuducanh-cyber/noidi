import { describe, expect, it } from 'vitest'
import { DAY, HOUR, KNOWN_WAIT, markKnown, unmarkKnown, dueQueue, grade, isDue, isSpeakable, levelCounts, markSpoken, newCard, nextGolden, untilText } from './srs'
import { diff, sameSentence, toTiles, words, markWords } from './text'
import { streak } from './streak'

describe('srs (thời điểm vàng)', () => {
  const c = newCard({ id: 'a', en: 'Hi', vi: 'Chào', source: 'lesson' }, 0)
  it('right answers climb levels with growing waits', () => {
    const l1 = grade(c, true, 0); expect(l1.level).toBe(1); expect(l1.due).toBe(4 * HOUR)
    const l2 = grade(l1, true, 0); expect(l2.level).toBe(2); expect(l2.due).toBe(DAY)
    let x = l2; for (let k = 0; k < 3; k++) x = grade(x, true, 0)
    expect(x.level).toBe(5); expect(x.due).toBe(21 * DAY)
  })
  it('mastered items double the survived wait, capped at 180 days', () => {
    const m = { ...c, level: 5, reviewedAt: 0 }
    expect(grade(m, true, 30 * DAY).due).toBe(30 * DAY + 60 * DAY)
    expect(grade(m, true, 400 * DAY).due).toBe(400 * DAY + 180 * DAY)
  })
  it('wrong drops two levels (min 1), comes back soon, counts the miss', () => {
    const w = grade({ ...c, level: 4 }, false, 0); expect(w.level).toBe(2); expect(w.wrong).toBe(1); expect(w.due).toBe(DAY)
    expect(grade({ ...c, level: 1 }, false, 0).level).toBe(1)
  })
  it('new cards are not due; queue is lowest level then most overdue', () => {
    expect(isDue(c, 10 * DAY)).toBe(false)
    const a = { ...c, id: 'a', level: 3, due: 1 }, b = { ...c, id: 'b', level: 1, due: 5 }, d = { ...c, id: 'd', level: 1, due: 2 }
    expect(dueQueue([a, b, d], 10).map(x => x.id)).toEqual(['d', 'b', 'a'])
  })
  it('next golden time groups cards due within an hour', () => {
    const at = (id: string, due: number) => ({ ...c, id, level: 1, due })
    expect(nextGolden([at('x', 5 * HOUR), at('y', 5.5 * HOUR), at('z', 9 * HOUR)], 0)).toEqual({ at: 5 * HOUR, count: 2 })
    expect(nextGolden([c], 0)).toBeNull()
  })
  it('level counts and wait text', () => {
    expect(levelCounts([{ ...c, level: 1 }, { ...c, level: 5 }, { ...c, level: 5 }, c])).toEqual([1, 0, 0, 0, 2])
    expect(untilText(2 * HOUR + 15 * 60_000, 0)).toBe('2 giờ 15 phút')
    expect(untilText(3 * DAY, 0)).toBe('3 ngày')
  })
  it('đã thuộc: top level, out of reviews for 60 days; a miss later clears the flag; undo resets', () => {
    const k = markKnown(c, 0)
    expect(k).toMatchObject({ level: 5, known: true, due: KNOWN_WAIT })
    expect(isDue(k, KNOWN_WAIT - 1)).toBe(false)
    const miss = grade(k, false, KNOWN_WAIT)
    expect(miss.level).toBe(3); expect(miss.known).toBeUndefined()
    expect(grade(k, true, KNOWN_WAIT).known).toBe(true)
    expect(unmarkKnown(k, 9)).toMatchObject({ level: 0, known: undefined, due: 9 })
  })
  it('speakable needs 3 distinct days', () => {
    let x = markSpoken(c, 'd1'); x = markSpoken(x, 'd1'); x = markSpoken(x, 'd2')
    expect(isSpeakable(x)).toBe(false); expect(isSpeakable(markSpoken(x, 'd3'))).toBe(true)
  })
})

describe('text', () => {
  it('normalizes contractions, case, punctuation', () => {
    expect(words("I'm fine, THANKS!")).toEqual(['i', 'am', 'fine', 'thanks'])
    expect(sameSentence('I’d like a latte.', 'i would like a latte')).toBe(true)
  })
  it('diff marks missing words', () => {
    const r = diff('Can I get the bill, please?', 'can i get bill please')
    expect(r.marks.filter(m => !m.ok).map(m => m.word)).toEqual(['the'])
    expect(r.score).toBeCloseTo(5 / 6)
  })
  it('shows marks on the words as written', () => {
    expect(markWords("Hey, how's it going?", 'hey how is going').map(m => `${m.word}:${m.ok}`)).toEqual(['Hey:true', "how's:true", 'it:false', 'going:true'])
  })
  it('diff penalizes extra words', () => {
    expect(diff('see you', 'okay see you').score).toBeCloseTo(2 / 3)
  })
  it('tiles rebuild the sentence', () => {
    const s = 'Could you tell me where the nearest station is?'
    expect(toTiles(s).join(' ')).toBe(s)
  })
})

describe('streak', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(streak(['2026-12-01', '2026-11-30', '2026-11-28'], '2026-12-01')).toBe(2)
    expect(streak(['2026-11-30', '2026-11-29'], '2026-12-01')).toBe(2)
    expect(streak(['2026-11-29'], '2026-12-01')).toBe(0)
    expect(streak([], '2026-12-01')).toBe(0)
  })
})
