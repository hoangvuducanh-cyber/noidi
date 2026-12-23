// Shared helpers for the AI edge functions. GEMINI_API_KEY is a Supabase secret, never shipped to the client.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const KEY = Deno.env.get('GEMINI_API_KEY')!
// Fastest first: a learner is waiting. Overloaded (503/429) or slow models get backed up by the next one.
const MODELS = (Deno.env.get('GEMINI_MODELS') ?? 'gemini-flash-lite-latest,gemini-flash-latest,gemini-3.5-flash-lite,gemini-3.6-flash').split(',')
const DAILY_LIMIT = Number(Deno.env.get('AI_DAILY_LIMIT') ?? 300)

export const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
}
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })

/** Per-IP daily cap so a leaked URL cannot burn the free tier. */
export async function underLimit(req: Request): Promise<boolean> {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await sb.rpc('ai_hit', { p_ip: ip })
  if (error) { console.error(error); return true } // fail open: limit is a cost guard, not security
  return (data as number) <= DAILY_LIMIT
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } }

/**
 * Speaking practice cannot wait for one overloaded model: the next one starts as soon as the current one fails
 * or takes longer than SLOW ms, and the first good answer wins.
 */
const SLOW = 4_000
function firstGood(body: string): Promise<Response> {
  const stop = new AbortController()
  const errors: string[] = []
  return new Promise<Response>((resolve, reject) => {
    let next = 0, running = 0, won = false
    const start = () => {
      if (won) return
      if (next >= MODELS.length) { if (!running) reject(new Error(`AI đang bận, thử lại sau nhé (${errors.join(' | ')})`)); return }
      const model = MODELS[next++].trim()
      running++
      const slow = setTimeout(start, SLOW)
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body,
        signal: AbortSignal.any([stop.signal, AbortSignal.timeout(20_000)]),
      }).then(async r => {
        if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`)
        // Read the whole answer before stopping the others.
        const answer = new Response(await r.text())
        if (won) return
        won = true; clearTimeout(slow); stop.abort(); resolve(answer)
      }).catch(e => { errors.push(`${model}: ${e instanceof Error ? e.message : e}`); running--; clearTimeout(slow); if (!won) setTimeout(start, 300) })
    }
    start()
  })
}

/** Call Gemini and get JSON matching `schema` back. */
export async function gemini<T>(system: string, parts: Part[], schema: unknown): Promise<T> {
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature: 0.6, responseMimeType: 'application/json', responseSchema: schema, thinkingConfig: { thinkingLevel: 'low' } },
  })
  const r = await firstGood(body)
  const out = await r.json()
  const text = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new Error('Gemini returned no content')
  return JSON.parse(text) as T
}

/** The user's utterance as Gemini parts: recorded audio (base64) or typed text. */
export function said(body: { audio?: string; mime?: string; text?: string }): Part[] {
  if (body.audio) {
    if (body.audio.length > 4_000_000) throw new Error('Ghi âm quá dài')
    return [{ inline_data: { mime_type: (body.mime || 'audio/mp4').split(';')[0], data: body.audio } }]
  }
  if (typeof body.text === 'string' && body.text.trim()) return [{ text: `The learner typed: "${body.text.slice(0, 500)}"` }]
  throw new Error('Thiếu audio hoặc text')
}

/** Standard wrapper: CORS preflight, limit, errors -> JSON. */
export function serve(handler: (body: Record<string, unknown>) => Promise<unknown>) {
  Deno.serve(async req => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    try {
      if (!(await underLimit(req))) return json({ error: 'Hết lượt AI hôm nay, mai quay lại nhé!' }, 429)
      return json(await handler(await req.json()))
    } catch (e) {
      console.error(e)
      return json({ error: e instanceof Error ? e.message : String(e) }, 400)
    }
  })
}
