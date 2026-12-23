/**
 * speak(): natural voice clips (Kokoro/Gemini, content-hashed in Supabase Storage) with the device voice as fallback.
 * rate < 1 plays slower (pitch preserved). Resolves when playback ends or is replaced by a newer speak().
 */
import { onFirstGesture } from './audio-unlock'
import { duckMusic } from './music'
const SB = import.meta.env.VITE_SUPABASE_URL as string | undefined
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const VOICE = 'Kore' // must match supabase/functions/tts VOICE
const hasDeviceVoice = typeof speechSynthesis !== 'undefined'

// ---------- device voice (fallback) ----------
let voice: SpeechSynthesisVoice | undefined
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'))
  // Prefer enhanced/premium/neural voices when the device has them.
  voice = vs.find(v => /premium|enhanced|natural|neural/i.test(v.name)) ?? vs.find(v => /Ava|Samantha|Google US/i.test(v.name)) ?? vs[0]
}
if (hasDeviceVoice) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice }

function deviceSpeak(text: string, rate: number): Promise<void> {
  return new Promise(resolve => {
    if (!hasDeviceVoice) return resolve()
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'; u.rate = 0.9 * rate; if (voice) u.voice = voice
    u.onend = () => resolve(); u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

// ---------- natural voice ----------
// One shared element, unlocked by the first real gesture, so iOS lets us play after an await.
const audio = typeof Audio !== 'undefined' ? new Audio() : undefined
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='
if (audio) {
  audio.preload = 'auto'
  onFirstGesture(async () => {
    if (!audio.paused) return true // already speaking, so already allowed
    if (!audio.src) audio.src = SILENCE
    await audio.play()
    return true
  })
}

export async function ttsKey(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`v1|${VOICE}|${text}`))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/** First 8 hex digits of every clip that exists as a small MP3 (public/voice.json, built by scripts/voice.mjs). */
let mp3Index: Promise<Set<string>> | undefined
const loadMp3Index = () => (mp3Index ??= fetch(`${import.meta.env.BASE_URL}voice.json`)
  .then(r => r.json() as Promise<{ mp3: string }>)
  .then(j => new Set(j.mp3.match(/.{8}/g) ?? []))
  .catch(() => { mp3Index = undefined; return new Set<string>() }))

const KEEP = 80
const clips = new Map<string, Promise<string>>() // text -> object URL, most recent last
let generatorOffUntil = 0 // the live generator has a small daily quota: back off after a refusal

async function fetchClip(text: string): Promise<string> {
  const hash = await ttsKey(text)
  const url = (ext: string) => `${SB}/storage/v1/object/public/tts/${hash}.${ext}`
  const small = (await loadMp3Index()).has(hash.slice(0, 8))
  let r = await fetch(url(small ? 'mp3' : 'wav'))
  if (!r.ok) {
    if (Date.now() < generatorOffUntil) throw new Error('no clip')
    const made = await fetch(`${SB}/functions/v1/tts`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ANON}`, apikey: ANON ?? '' },
      body: JSON.stringify({ text }), signal: AbortSignal.timeout(7000),
    }).catch(() => null)
    const j = made?.ok ? await made.json() as { url?: string } : null
    if (!j?.url) { generatorOffUntil = Date.now() + 20 * 60_000; throw new Error('no clip') }
    r = await fetch(j.url)
    if (!r.ok) throw new Error('no clip')
  }
  return URL.createObjectURL(await r.blob())
}

function clip(text: string): Promise<string> {
  let p = clips.get(text)
  if (p) clips.delete(text)
  else { p = fetchClip(text); p.catch(() => clips.delete(text)) }
  clips.set(text, p)
  if (clips.size > KEEP) {
    const [oldText, oldUrl] = clips.entries().next().value!
    clips.delete(oldText)
    void oldUrl.then(u => URL.revokeObjectURL(u)).catch(() => {})
  }
  return p
}

let token = 0
export async function speak(text: string, rate = 1): Promise<void> {
  const t = text.trim()
  if (!t) return
  const mine = ++token
  if (hasDeviceVoice) speechSynthesis.cancel()
  audio?.pause()
  if (audio && SB && localStorage.getItem('voice') !== 'device') {
    let url: string | null = null
    try { url = await clip(t) } catch { /* fall back to the device voice */ }
    if (mine !== token) return // a newer speak() started meanwhile
    if (url) {
      audio.src = url
      audio.playbackRate = rate
      duckMusic('speech')
      try {
        await audio.play()
        await new Promise<void>(res => { audio.onended = () => res(); audio.onerror = () => res(); audio.onpause = () => res() })
      } catch { /* not allowed before the first tap: stay silent, the button still works */ }
      finally { if (mine === token) duckMusic('normal') }
      return
    }
  }
  duckMusic('speech')
  try { await deviceSpeak(t, rate) } finally { if (mine === token) duckMusic('normal') }
}

/** Silence whatever speak() is playing (leaving a screen, opening the mic). */
export function stopSpeaking() {
  token++
  audio?.pause()
  if (hasDeviceVoice) speechSynthesis.cancel()
  duckMusic('normal')
}

/** Warm the cache for upcoming lines (e.g. the next sentences of a lesson). */
export function prefetchSpeech(texts: string[]) {
  if (!SB || localStorage.getItem('voice') === 'device') return
  for (const t of texts) void clip(t.trim()).catch(() => {})
}

/** Microphone recording. iOS Safari records audio/mp4; others webm. */
export interface Recording { blob: Blob; mime: string; url: string }
export interface Recorder {
  stop: () => Promise<Recording>
  /** Drop the recording and release the mic. */
  cancel: () => void
  /** Loudness right now, 0..1, for the live meter. */
  level: () => number
}
export async function startRecording(): Promise<Recorder> {
  stopSpeaking()
  duckMusic('mute') // keep the music out of the recording
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch (e) { duckMusic('normal'); throw e }
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => MediaRecorder.isTypeSupported(m)) ?? ''
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const parts: Blob[] = []
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data) }

  let meter: AudioContext | undefined
  let analyser: AnalyserNode | undefined
  try {
    meter = new AudioContext()
    analyser = meter.createAnalyser(); analyser.fftSize = 512
    meter.createMediaStreamSource(stream).connect(analyser)
  } catch { /* the meter is only decoration */ }
  const buf = new Uint8Array(512)

  const release = () => {
    stream.getTracks().forEach(t => t.stop())
    void meter?.close().catch(() => {})
    duckMusic('normal')
  }
  rec.start()
  return {
    level: () => {
      if (!analyser) return 0
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += ((v - 128) / 128) ** 2
      return Math.min(1, Math.sqrt(sum / buf.length) * 5)
    },
    cancel: () => { if (rec.state !== 'inactive') rec.stop(); release() },
    stop: () => new Promise(resolve => {
      const finish = () => {
        release()
        const blob = new Blob(parts, { type: rec.mimeType || mime })
        resolve({ blob, mime: blob.type, url: URL.createObjectURL(blob) })
      }
      if (rec.state === 'inactive') return finish()
      rec.onstop = finish
      rec.stop()
    }),
  }
}
