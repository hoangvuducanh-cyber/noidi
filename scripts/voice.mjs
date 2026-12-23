/**
 * Natural voice clips for every English line in the app (Kokoro, voice af_heart), as small MP3 files.
 *
 *   node scripts/voice.mjs missing                 how many lines have no clip yet
 *   node scripts/voice.mjs make <shard> <shards>   generate the missing ones into voice-out/tts/  (needs: npm i --no-save kokoro-js, ffmpeg)
 *   node scripts/voice.mjs index <folder>          add the clips in <folder> to public/voice.json
 *
 * Usually run by .github/workflows/voice.yml. Clips are then uploaded to the public bucket `tts` as <hash>.mp3.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const INDEX = 'public/voice.json'
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'))
const folder = d => fs.readdirSync(`public/${d}`).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => json(`public/${d}/${f}`))
export const key = text => createHash('sha256').update(`v1|Kore|${text}`).digest('hex') // must match src/core/speech.ts

export function lines() {
  const out = new Set()
  const add = t => { if (t?.trim()) out.add(t.trim()) }
  for (const s of folder('decks')) {
    add(s.roleplay.opener)
    for (const p of s.phrases) {
      add(p.en); p.alt?.forEach(add)
      for (const slot of p.slots?.slice(0, 1) ?? []) for (const o of slot.options) add(slot.pattern.replace('___', o))
    }
  }
  for (const v of folder('vocab')) for (const w of v.words) { add(w.word); add(w.example) }
  for (const a of folder('reading')) { a.paragraphs.forEach(p => add(p.en)); a.terms.forEach(t => add(t.term)) }
  return [...out]
}

const known = () => new Set(fs.existsSync(INDEX) ? json(INDEX).mp3.match(/.{8}/g) ?? [] : [])
const missing = () => { const have = known(); return lines().filter(t => !have.has(key(t).slice(0, 8))) }

async function make(shard, shards) {
  const todo = missing().filter((_, i) => i % shards === shard)
  const { KokoroTTS } = await import('kokoro-js')
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })
  fs.mkdirSync('voice-out/tts', { recursive: true })
  let n = 0
  for (const text of todo) {
    const out = `voice-out/tts/${key(text)}.mp3`
    if (fs.existsSync(out)) continue
    await (await tts.generate(text, { voice: 'af_heart', speed: 0.92 })).save('voice-out/tmp.wav')
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', 'voice-out/tmp.wav', '-ac', '1', '-ar', '24000', '-b:a', '48k', out], { stdio: 'inherit' })
    if (r.status) throw new Error(`ffmpeg failed: ${text}`)
    if (++n % 20 === 0) console.log(`${n}/${todo.length}`)
  }
  fs.rmSync('voice-out/tmp.wav', { force: true })
  console.log(`done: ${n} clips`)
}

const [cmd, a, b] = process.argv.slice(2)
if (cmd === 'missing') console.log(missing().length, 'of', lines().length)
if (cmd === 'make') await make(Number(a), Number(b))
if (cmd === 'index') {
  const all = known()
  for (const f of fs.readdirSync(a)) if (f.endsWith('.mp3') && fs.statSync(path.join(a, f)).size > 500) all.add(f.slice(0, 8))
  fs.writeFileSync(INDEX, JSON.stringify({ mp3: [...all].sort().join('') }))
  console.log(all.size, 'clips indexed')
}
