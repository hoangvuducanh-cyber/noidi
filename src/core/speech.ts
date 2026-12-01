/**
 * speak(): natural AI voice (Gemini TTS, cached as static WAV in Supabase Storage) with the device voice as fallback.
 * rate < 1 plays slower (pitch preserved). Resolves when playback ends.
 */
const SB = import.meta.env.VITE_SUPABASE_URL as string | undefined
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const VOICE = 'Kore' // must match supabase/functions/tts VOICE

// ---------- device voice (fallback) ----------
let voice: SpeechSynthesisVoice | undefined
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'))
  // Prefer enhanced/premium/neural voices when the device has them.
  voice = vs.find(v => /premium|enhanced|natural|neural/i.test(v.name)) ?? vs.find(v => /Ava|Samantha|Google US/i.test(v.name)) ?? vs[0]
}
if (typeof speechSynthesis !== 'undefined') { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice }

function deviceSpeak(text: string, rate: number): Promise<void> {
  return new Promise(resolve => {
    if (typeof speechSynthesis === 'undefined') return resolve()
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'; u.rate = 0.9 * rate; if (voice) u.voice = voice
    u.onend = () => resolve(); u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

// ---------- natural voice ----------
// One shared element, unlocked on the first tap, so iOS lets us play after an await.
const audio = typeof Audio !== 'undefined' ? new Audio() : undefined
if (audio) {
  audio.preload = 'auto'
  const unlock = () => {
    audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='
    audio.play().catch(() => {})
    removeEventListener('pointerdown', unlock)
  }
  addEventListener('pointerdown', unlock)
}

export async function ttsKey(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`v1|${VOICE}|${text}`))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const known = new Map<string, string>() // text -> playable URL
async function naturalUrl(text: string): Promise<string> {
  const hit = known.get(text)
  if (hit) return hit
  const direct = `${SB}/storage/v1/object/public/tts/${await ttsKey(text)}.wav`
  // Already generated (or in the offline cache)? Use it without calling the function.
  const head = await fetch(direct, { method: 'HEAD' }).catch(() => null)
  if (head?.ok) { known.set(text, direct); return direct }
  const r = await fetch(`${SB}/functions/v1/tts`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ANON}`, apikey: ANON ?? '' },
    body: JSON.stringify({ text }),
  })
  const j = await r.json()
  if (!r.ok || !j.url) throw new Error(j.error ?? 'tts failed')
  known.set(text, j.url)
  return j.url
}

let token = 0
export async function speak(text: string, rate = 1): Promise<void> {
  const t = text.trim()
  if (!t) return
  const mine = ++token
  speechSynthesis?.cancel()
  if (audio && SB && localStorage.getItem('voice') !== 'device') {
    try {
      const url = await naturalUrl(t)
      if (mine !== token) return // a newer speak() started meanwhile
      audio.pause()
      audio.src = url
      audio.playbackRate = rate
      await audio.play()
      await new Promise<void>(res => { audio.onended = () => res(); audio.onerror = () => res(); audio.onpause = () => res() })
      return
    } catch { /* fall back to the device voice */ }
  }
  if (mine === token) await deviceSpeak(t, rate)
}

/** Warm the cache for upcoming lines (e.g. the next sentences of a lesson). */
export function prefetchSpeech(texts: string[]) {
  if (!SB) return
  for (const t of texts) void naturalUrl(t.trim()).then(u => fetch(u)).catch(() => {})
}

/** Microphone recording. iOS Safari records audio/mp4; others webm. */
export interface Recording { blob: Blob; mime: string; url: string }
export async function startRecording(): Promise<{ stop: () => Promise<Recording> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => MediaRecorder.isTypeSupported(m)) ?? ''
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const parts: Blob[] = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  rec.start()
  return {
    stop: () => new Promise(resolve => {
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop())
        const blob = new Blob(parts, { type: rec.mimeType || mime })
        resolve({ blob, mime: blob.type, url: URL.createObjectURL(blob) })
      }
      rec.stop()
    }),
  }
}
