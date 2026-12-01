// Natural voice: Gemini TTS -> WAV in the public `tts` bucket, cached forever by content hash.
// The client computes the same hash and plays the public URL directly when it already exists.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { cors, json, underLimit } from '../_shared/gemini.ts'

const KEY = Deno.env.get('GEMINI_API_KEY')!
const MODELS = (Deno.env.get('GEMINI_TTS_MODELS') ?? 'gemini-2.5-flash-preview-tts,gemini-2.5-pro-preview-tts').split(',')
export const VOICE = 'Kore'
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

/** Must match src/core/speech.ts ttsKey(). */
async function key(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`v1|${VOICE}|${text}`))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function wav(pcm: Uint8Array, rate = 24000) {
  const h = new DataView(new ArrayBuffer(44))
  const w = (o: number, s: string) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ')
  h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true)
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true)
  w(36, 'data'); h.setUint32(40, pcm.length, true)
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer)); out.set(pcm, 44)
  return out
}

async function synth(text: string): Promise<Uint8Array> {
  const prompt = `Read this aloud like a friendly native American English speaker in a relaxed everyday conversation, natural rhythm, clear and a little slower than normal: ${text}`
  let last = ''
  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.trim()}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      }),
      signal: AbortSignal.timeout(25_000),
    }).catch(e => { last = `${model}: ${e}`; return null })
    if (!r) continue
    if (!r.ok) { last = `${model} ${r.status}: ${(await r.text()).slice(0, 200)}`; continue }
    const data = (await r.json())?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData)?.inlineData
    if (!data?.data) { last = `${model}: no audio`; continue }
    const rate = Number(/rate=(\d+)/.exec(data.mimeType ?? '')?.[1] ?? 24000)
    return wav(Uint8Array.from(atob(data.data), c => c.charCodeAt(0)), rate)
  }
  throw new Error(`TTS lỗi: ${last}`)
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { text } = await req.json()
    const t = String(text ?? '').trim().slice(0, 400)
    if (!t) return json({ error: 'Thiếu text' }, 400)
    const path = `${await key(t)}.wav`
    const url = sb.storage.from('tts').getPublicUrl(path).data.publicUrl
    if ((await fetch(url, { method: 'HEAD' })).ok) return json({ url, cached: true })
    if (!(await underLimit(req))) return json({ error: 'Hết lượt AI hôm nay' }, 429)
    const { error } = await sb.storage.from('tts').upload(path, await synth(t), { contentType: 'audio/wav', upsert: true, cacheControl: '31536000' })
    if (error) throw error
    return json({ url, cached: false })
  } catch (e) {
    console.error(e)
    return json({ error: e instanceof Error ? e.message : String(e) }, 400)
  }
})
