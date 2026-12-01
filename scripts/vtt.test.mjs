import { describe, expect, it } from 'vitest'
import { parseVtt } from './vtt.mjs'

const SAMPLE_VTT = `WEBVTT
Kind: captions
Language: en

NOTE
Intro music should be skipped

00:00:01.000 --> 00:00:03.000 align:start
[Music]

1
00:00:03.500 --> 00:00:05.500
<c>Hi there!</c> Welcome to our café.

2
00:00:05.600 --> 00:00:07.800
<i>What can I get</i>

3
00:00:07.800 --> 00:00:09.500
for you today?

4
00:00:09.500 --> 00:00:11.000
for you today?

5
00:00:11.500 --> 00:00:14.000
Can I get a medium latte &amp; an oat cookie, please?

6
00:00:14.200 --> 00:00:16.500
Can I get a medium latte &amp; an oat cookie, please? Sure, Mr. Smith!

7
00:00:20.000 --> 00:00:25.000
We open at 7 a.m. every single morning and we roast all of our coffee beans right here in the back room, so everything tastes fresh and warm.
`

describe('parseVtt', () => {
  it('strips headers, notes, tags, stage directions, and duplicates', () => {
    const lines = parseVtt(SAMPLE_VTT)
    expect(lines.length).toBeGreaterThanOrEqual(5)
    expect(lines[0]).toEqual({ start: 3.5, end: 4.12, text: 'Hi there!' })
    expect(lines[1]).toEqual({ start: 4.12, end: 5.5, text: 'Welcome to our café.' })
    expect(lines[2]).toEqual({ start: 5.6, end: 11, text: 'What can I get for you today?' })
    expect(lines[3].text).toBe('Can I get a medium latte & an oat cookie, please?')
    expect(lines[4].text).toBe('Sure, Mr. Smith!')
  })

  it('keeps long sentences <= ~20 words and preserves abbreviations', () => {
    const lines = parseVtt(SAMPLE_VTT)
    const lastLines = lines.slice(5)
    expect(lastLines.length).toBe(2)
    for (const l of lines) {
      expect(l.text.split(/\s+/).length).toBeLessThanOrEqual(20)
      expect(l.end).toBeGreaterThanOrEqual(l.start)
    }
    expect(lastLines[0].text).toContain('7 a.m.')
  })

  it('supports MM:SS.mmm timestamps and rolling overlaps', () => {
    const vtt = `WEBVTT

00:10.000 --> 00:12.000
Good morning everyone

00:12.000 --> 00:14.000
morning everyone how are you doing?
`
    const lines = parseVtt(vtt)
    expect(lines).toEqual([{ start: 10, end: 14, text: 'Good morning everyone how are you doing?' }])
  })

  it('returns empty array on empty or invalid input', () => {
    expect(parseVtt('')).toEqual([])
    expect(parseVtt('WEBVTT\n\n')).toEqual([])
  })
})
