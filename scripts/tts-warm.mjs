// Pre-generate natural-voice clips for all lesson sentences and vocab words (skips ones already cached).
// Run: node scripts/tts-warm.mjs   (reads .env.local for the Supabase URL/key)
import { readdirSync, readFileSync } from 'node:fs'

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n').filter(Boolean).map(l => l.split('=')))
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY
const pub = new URL('../public/', import.meta.url)
const read = (dir, f) => JSON.parse(readFileSync(new URL(`${dir}/${f}`, pub), 'utf8'))

const texts = new Set()
for (const f of readdirSync(new URL('decks', pub)).filter(f => f.endsWith('.json') && f !== 'index.json'))
  for (const p of read('decks', f).phrases) texts.add(p.en.trim())
for (const f of readdirSync(new URL('vocab', pub)).filter(f => f.endsWith('.json')))
  for (const w of read('vocab', f).words) texts.add(w.word.trim())

let made = 0, cached = 0, failed = 0
for (const text of texts) {
  const r = await fetch(`${URL_}/functions/v1/tts`, {
    method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY, authorization: `Bearer ${KEY}` }, body: JSON.stringify({ text }),
  }).then(r => r.json()).catch(e => ({ error: String(e) }))
  if (r.cached) cached++
  else if (r.url) { made++; await new Promise(s => setTimeout(s, 1500)) }
  else { failed++; console.error('FAIL', text, r.error); if (/429|quota|Hết lượt/i.test(r.error ?? '')) break }
  if ((made + cached + failed) % 50 === 0) console.log(`${made + cached + failed}/${texts.size} (new ${made}, cached ${cached}, failed ${failed})`)
}
console.log(`done: new ${made}, cached ${cached}, failed ${failed}, total ${texts.size}`)
