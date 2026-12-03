import { describe, expect, it } from 'vitest'
import { BARS_PER_SECTION, BEATS_PER_BAR, SCALE, composeSection, mulberry32 } from './music'

const pc = (m: number) => ((m % 12) + 12) % 12
const scalePcs = new Set(SCALE.map(pc))

describe('composeSection', () => {
  it('is deterministic for a seed and stays inside the section', () => {
    const a = composeSection(mulberry32(7), 0), b = composeSection(mulberry32(7), 0)
    expect(a).toEqual(b)
    const len = BARS_PER_SECTION * BEATS_PER_BAR
    for (const e of a) { expect(e.beat).toBeGreaterThanOrEqual(0); expect(e.beat).toBeLessThan(len) }
  })

  it('only uses pentatonic pitches in a playable range', () => {
    for (let s = 0; s < 40; s++) for (const e of composeSection(mulberry32(s * 31 + 1), s)) {
      expect(scalePcs.has(pc(e.midi))).toBe(true)
      expect(e.midi).toBeGreaterThanOrEqual(43)
      expect(e.midi).toBeLessThanOrEqual(96)
      expect(e.vel).toBeGreaterThan(0); expect(e.vel).toBeLessThanOrEqual(1)
    }
  })

  it('alternates the lead between guzheng and xiao', () => {
    const lead = (s: number) => new Set(composeSection(mulberry32(3), s).map(e => e.inst))
    expect(lead(0).has('xiao')).toBe(false)
    expect(lead(1).has('xiao')).toBe(true)
  })
})
