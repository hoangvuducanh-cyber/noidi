// Validate every public/decks/<id>.json and rebuild public/decks/index.json.
// Run: node scripts/decks.mjs   (fails with a list of problems; agy-generated content must pass this)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = new URL('../public/decks/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const LEVELS = ['A2', 'B1', 'B2']
const CATS = ['work', 'travel', 'food', 'social', 'interview', 'online', 'daily', 'shopping', 'health', 'it-work', 'it-school', 'it-friends']

export function validate(d, file) {
  const errs = []
  const e = m => errs.push(`${file}: ${m}`)
  const str = (v, k) => (typeof v === 'string' && v.trim() ? true : (e(`missing ${k}`), false))
  if (`${d.id}.json` !== file) e(`id "${d.id}" must match file name`)
  ;['title', 'titleVi', 'emoji'].forEach(k => str(d[k], k))
  if (!LEVELS.includes(d.level)) e(`bad level ${d.level}`)
  if (!CATS.includes(d.category)) e(`bad category ${d.category}`)
  if (d.order !== undefined && !(Number.isInteger(d.order) && d.order > 0)) e('order must be a positive integer (1 = learn first)')
  ;['aiRole', 'userRole', 'goal', 'goalVi', 'opener'].forEach(k => str(d.roleplay?.[k], `roleplay.${k}`))
  if (!Array.isArray(d.phrases) || d.phrases.length < 6) e('need >= 6 phrases')
  const seen = new Set()
  ;(d.phrases ?? []).forEach((p, i) => {
    const at = `phrase ${i + 1}`
    if (p.id !== `${d.id}-${i + 1}`) e(`${at}: id must be ${d.id}-${i + 1}`)
    if (!str(p.en, `${at}.en`) || !str(p.vi, `${at}.vi`)) return
    const key = p.en.toLowerCase()
    if (seen.has(key)) e(`${at}: duplicate sentence`); seen.add(key)
    if (p.en.split(/\s+/).length > 16) e(`${at}: too long for a speakable sentence`)
    if (!Array.isArray(p.chunks) || !p.chunks.length) e(`${at}: needs chunks`)
    for (const c of p.chunks ?? []) if (!p.en.toLowerCase().includes(String(c.text).toLowerCase())) e(`${at}: chunk "${c.text}" not in sentence`)
    for (const s of p.slots ?? []) if (!s.pattern?.includes('___') || !s.options?.length) e(`${at}: slot needs ___ and options`)
  })
  return errs
}

if (process.argv[1]?.endsWith('decks.mjs')) {
  const files = readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json').sort()
  const errs = [], situations = []
  for (const f of files) {
    let d
    try { d = JSON.parse(readFileSync(join(DIR, f), 'utf8')) } catch (x) { errs.push(`${f}: invalid JSON ${x.message}`); continue }
    errs.push(...validate(d, f))
    situations.push({ id: d.id, title: d.title, titleVi: d.titleVi, emoji: d.emoji, level: d.level, category: d.category, ...(d.order ? { order: d.order } : {}), count: d.phrases?.length ?? 0 })
  }
  if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
  // Priority first (lower order = more useful), then alphabetical.
  situations.sort((a, b) => (a.order ?? 1000) - (b.order ?? 1000) || a.id.localeCompare(b.id))
  writeFileSync(join(DIR, 'index.json'), JSON.stringify({ situations }, null, 1))
  console.log(`OK ${situations.length} situations, ${situations.reduce((a, s) => a + s.count, 0)} phrases`)
}
