import { describe, expect, it } from 'vitest'
import { DAY, grade, isDue, isSpeakable, markSpoken, newCard } from './srs'
import { diff, sameSentence, toTiles, words } from './text'
import { streak } from './streak'

describe('srs', () => {
  const c = newCard({ id: 'a', en: 'Hi', vi: 'Chào', source: 'lesson' }, 0)
  it('right answers climb levels with growing intervals', () => {
    const l1 = grade(c, true, 0); expect(l1.level).toBe(1); expect(l1.due).toBe(DAY)
    const l2 = grade(l1, true, 0); expect(l2.level).toBe(2); expect(l2.due).toBe(2 * DAY)
    let x = l2; for (let k = 0; k < 10; k++) x = grade(x, true, 0)
    expect(x.level).toBe(5); expect(x.due).toBe(16 * DAY)
  })
  it('wrong answer drops to level 1 and counts', () => {
    const w = grade({ ...c, level: 4 }, false, 0); expect(w.level).toBe(1); expect(w.wrong).toBe(1)
  })
  it('new cards are not in review; learned ones become due', () => {
    expect(isDue(c, 10 * DAY)).toBe(false)
    expect(isDue(grade(c, true, 0), DAY)).toBe(true)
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
