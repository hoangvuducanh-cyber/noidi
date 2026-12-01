// Pure WebVTT parser: strips tags/duplicates, merges cues into sentence-sized lines (<= ~20 words).

const MAX_WORDS = 20
const MAX_GAP_SEC = 2.0
const ABBREV = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K|a\.m|p\.m)\.$/i

function parseTime(raw) {
  const clean = raw.trim().replace(',', '.')
  const parts = clean.split(':').map(Number)
  if (parts.some(Number.isNaN)) return NaN
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return NaN
}

const round2 = n => Math.round(n * 100) / 100

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

function cleanCueText(raw) {
  const noTags = raw
    .replace(/<[^>]+>/g, '')
    .replace(/♪/g, '')
  const decoded = decodeEntities(noTags)
    .replace(/\s+/g, ' ')
    .trim()
  // Drop pure stage directions like "[Music]" or "(laughter)"
  if (/^(\[[^\]]*\]|\([^)]*\))(\s*(\[[^\]]*\]|\([^)]*\)))*$/.test(decoded)) return ''
  return decoded.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
}

/** Deduplicate rolling/overlapping captions against the previous cue text. */
function trimOverlap(prevText, nextText) {
  if (!prevText || !nextText) return nextText
  if (nextText === prevText) return ''
  if (nextText.startsWith(prevText + ' ')) return nextText.slice(prevText.length).trim()
  const prevWords = prevText.split(' ')
  const nextWords = nextText.split(' ')
  const maxOverlap = Math.min(prevWords.length, nextWords.length)
  for (let k = maxOverlap; k >= 2; k--) {
    const tail = prevWords.slice(-k).join(' ').toLowerCase()
    const head = nextWords.slice(0, k).join(' ').toLowerCase()
    if (tail === head) return nextWords.slice(k).join(' ').trim()
  }
  return nextText
}

/** Split text at sentence boundaries (. ! ?) while ignoring abbreviations and decimals. */
function splitSentences(text) {
  const out = []
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch !== '.' && ch !== '!' && ch !== '?') continue
    // Skip decimals like 4.50 or ellipsis middle dots
    if (ch === '.' && i > 0 && /\d/.test(text[i - 1]) && i + 1 < text.length && /\d/.test(text[i + 1])) continue
    while (i + 1 < text.length && /[.!?"'”’)\]]/.test(text[i + 1])) i++
    const atEnd = i + 1 >= text.length
    const nextIsSpace = !atEnd && /\s/.test(text[i + 1])
    if (!atEnd && !nextIsSpace) continue
    const candidate = text.slice(start, i + 1).trim()
    if (ch === '.' && ABBREV.test(candidate)) continue
    if (candidate) out.push(candidate)
    start = i + 1
  }
  const rest = text.slice(start).trim()
  if (rest) out.push(rest)
  return out
}

function endsWithSentence(text) {
  const t = text.trim()
  if (!/[.!?]["'”’)\]]*$/.test(t)) return false
  return !ABBREV.test(t)
}

function wordCount(s) {
  return s ? s.trim().split(/\s+/).filter(Boolean).length : 0
}

/** Split an overlong chunk (> MAX_WORDS) at a clause break or MAX_WORDS boundary with interpolated times. */
function splitLongLine(start, end, text) {
  const ws = text.trim().split(/\s+/).filter(Boolean)
  if (ws.length <= MAX_WORDS) return [{ start: round2(start), end: round2(end), text: ws.join(' ') }]
  const chunks = []
  let i = 0
  while (i < ws.length) {
    if (ws.length - i <= MAX_WORDS) {
      chunks.push(ws.slice(i).join(' '))
      break
    }
    let cut = i + MAX_WORDS
    for (let k = i + MAX_WORDS; k >= i + Math.floor(MAX_WORDS * 0.5); k--) {
      if (/[,;:\u2014-]$/.test(ws[k - 1])) {
        cut = k
        break
      }
    }
    chunks.push(ws.slice(i, cut).join(' '))
    i = cut
  }
  return interpolateTimes(start, end, chunks)
}

function interpolateTimes(start, end, parts) {
  const totalChars = parts.reduce((acc, p) => acc + p.length, 0) || 1
  const dur = Math.max(0, end - start)
  let cur = start
  return parts.map((text, idx) => {
    const share = (text.length / totalChars) * dur
    const next = idx === parts.length - 1 ? end : cur + share
    const item = { start: round2(cur), end: round2(Math.max(cur, next)), text }
    cur = next
    return item
  })
}

function parseRawCues(vtt) {
  const blocks = vtt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)
  const cues = []
  let prevRawText = ''

  for (const block of blocks) {
    const rawLines = block.split('\n').map(l => l.trim()).filter(Boolean)
    if (!rawLines.length) continue
    const first = rawLines[0]
    if (first.startsWith('WEBVTT') || first.startsWith('NOTE') || first.startsWith('STYLE') || first.startsWith('REGION')) continue

    const tsIndex = rawLines.findIndex(l => l.includes('-->'))
    if (tsIndex === -1) continue

    const [startRaw, restRaw] = rawLines[tsIndex].split('-->')
    if (!startRaw || !restRaw) continue
    const endRaw = restRaw.trim().split(/\s+/)[0]
    const start = parseTime(startRaw)
    const end = parseTime(endRaw)
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) continue

    const cleaned = cleanCueText(rawLines.slice(tsIndex + 1).join(' '))
    if (!cleaned) continue

    if (cleaned === prevRawText && cues.length) {
      cues[cues.length - 1].end = Math.max(cues[cues.length - 1].end, end)
      continue
    }

    const deduped = trimOverlap(prevRawText, cleaned)
    prevRawText = cleaned
    if (!deduped) continue

    cues.push({ start, end, text: deduped })
  }
  return cues
}

/**
 * Parse WebVTT subtitle text into sentence-sized lines of <= ~20 words.
 * @param {string} vtt
 * @returns {{ start: number, end: number, text: string }[]}
 */
export function parseVtt(vtt) {
  if (typeof vtt !== 'string' || !vtt.trim()) return []
  const cues = parseRawCues(vtt)
  if (!cues.length) return []

  // First break any multi-sentence single cues into sentence-level atoms
  const atoms = []
  for (const cue of cues) {
    const sentences = splitSentences(cue.text)
    if (sentences.length <= 1) atoms.push(cue)
    else atoms.push(...interpolateTimes(cue.start, cue.end, sentences))
  }

  // Merge fragments into sentence-sized lines <= MAX_WORDS
  const result = []
  let buf = null

  const flush = () => {
    if (!buf) return
    result.push(...splitLongLine(buf.start, buf.end, buf.text))
    buf = null
  }

  for (const atom of atoms) {
    if (!buf) {
      buf = { start: atom.start, end: atom.end, text: atom.text }
      if (endsWithSentence(buf.text) || wordCount(buf.text) >= MAX_WORDS) flush()
      continue
    }

    const gap = atom.start - buf.end
    const combined = `${buf.text} ${atom.text}`
    if (gap > MAX_GAP_SEC || wordCount(combined) > MAX_WORDS) {
      flush()
      buf = { start: atom.start, end: atom.end, text: atom.text }
    } else {
      buf = { start: buf.start, end: Math.max(buf.end, atom.end), text: combined }
    }

    if (endsWithSentence(buf.text) || wordCount(buf.text) >= MAX_WORDS) flush()
  }
  flush()

  return result
}
