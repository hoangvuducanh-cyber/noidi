// Validate public/vocab/<situationId>.json (key words of each situation). Run: node scripts/vocab.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('../public/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const POS = ['n', 'v', 'adj', 'adv', 'phr', 'prep', 'pron', 'conj', 'interj', 'det']
export const slug = w => 'w-' + w.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function validateVocab(d, file) {
  const errs = [], e = m => errs.push(`${file}: ${m}`)
  if (`${d.situationId}.json` !== file) e('situationId must match file name')
  if (!existsSync(join(ROOT, 'decks', file))) e('no matching deck in public/decks')
  if (!Array.isArray(d.words) || d.words.length < 6 || d.words.length > 14) e('need 6-14 words')
  const seen = new Set()
  for (const [i, w] of (d.words ?? []).entries()) {
    const at = `word ${i + 1} (${w.word})`
    for (const k of ['word', 'ipa', 'pos', 'vi', 'emoji', 'example', 'exampleVi']) if (typeof w[k] !== 'string' || !w[k].trim()) e(`${at}: missing ${k}`)
    if (w.id !== slug(w.word ?? '')) e(`${at}: id must be ${slug(w.word ?? '')}`)
    if (!POS.includes(w.pos)) e(`${at}: pos must be one of ${POS.join('/')}`)
    if (w.ipa && !/^\/.+\/$/.test(w.ipa)) e(`${at}: ipa must look like /.../`)
    if (w.example && !w.example.toLowerCase().includes(String(w.word).toLowerCase().split(' ')[0])) e(`${at}: example must contain the word`)
    if (seen.has(w.id)) e(`${at}: duplicate`); seen.add(w.id)
  }
  return errs
}

if (process.argv[1]?.endsWith('vocab.mjs')) {
  const dir = join(ROOT, 'vocab'), errs = []; let n = 0, files = 0
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    files++
    try { const d = JSON.parse(readFileSync(join(dir, f), 'utf8')); errs.push(...validateVocab(d, f)); n += d.words?.length ?? 0 }
    catch (x) { errs.push(`${f}: invalid JSON ${x.message}`) }
  }
  if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
  console.log(`OK ${files} vocab sets, ${n} words`)
}
