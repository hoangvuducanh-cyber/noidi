// Validate every public/reading/<id>.json and rebuild public/reading/index.json.
// Run: node scripts/reading.mjs   (agy-generated articles must pass this)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = new URL('../public/reading/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
export const SUBJECTS = ['comp-arch', 'math-model', 'prob-stat', 'dsa', 'os', 'network', 'database', 'linear-algebra', 'discrete-math', 'software-eng']
const LEVELS = ['B1', 'B2', 'C1']
const words = s => s.trim().split(/\s+/).length

export function validateArticle(d, file) {
  const errs = [], e = m => errs.push(`${file}: ${m}`)
  const str = (v, k) => (typeof v === 'string' && v.trim() ? true : (e(`missing ${k}`), false))
  if (`${d.id}.json` !== file) e(`id "${d.id}" must match file name`)
  ;['title', 'titleVi', 'emoji', 'summaryVi'].forEach(k => str(d[k], k))
  if (!SUBJECTS.includes(d.subject)) e(`bad subject ${d.subject} (one of ${SUBJECTS.join(', ')})`)
  if (!LEVELS.includes(d.level)) e(`bad level ${d.level}`)
  if (!Number.isInteger(d.order) || d.order < 1) e('order must be a positive integer')
  if (!Number.isInteger(d.minutes) || d.minutes < 1 || d.minutes > 15) e('minutes must be 1-15')
  const paras = Array.isArray(d.paragraphs) ? d.paragraphs : (e('paragraphs must be an array'), [])
  if (paras.length < 3 || paras.length > 9) e('need 3-9 paragraphs')
  let total = 0
  paras.forEach((p, i) => {
    if (!str(p?.en, `paragraph ${i + 1}.en`) || !str(p?.vi, `paragraph ${i + 1}.vi`)) return
    total += words(p.en)
    if (words(p.en) > 120) e(`paragraph ${i + 1}: over 120 words, split it`)
  })
  if (total < 180 || total > 700) e(`article is ${total} words, keep it 180-700`)
  const text = paras.map(p => p?.en ?? '').join(' ').toLowerCase()
  const terms = Array.isArray(d.terms) ? d.terms : (e('terms must be an array'), [])
  if (terms.length < 5 || terms.length > 16) e('need 5-16 terms')
  const seen = new Set()
  terms.forEach((t, i) => {
    const at = `term ${i + 1} (${t?.term})`
    if (!str(t?.term, `${at}.term`) || !str(t?.vi, `${at}.vi`)) return
    if (!text.includes(t.term.toLowerCase())) e(`${at}: not found verbatim in the paragraphs`)
    if (t.ipa && !/^\/.+\/$/.test(t.ipa)) e(`${at}: ipa must look like /.../`)
    if (seen.has(t.term.toLowerCase())) e(`${at}: duplicate`); seen.add(t.term.toLowerCase())
  })
  const qs = Array.isArray(d.questions) ? d.questions : (e('questions must be an array'), [])
  if (qs.length < 2 || qs.length > 5) e('need 2-5 questions')
  qs.forEach((q, i) => {
    const at = `question ${i + 1}`
    str(q?.q, `${at}.q`); str(q?.explainVi, `${at}.explainVi`)
    if (!Array.isArray(q?.options) || q.options.length < 3 || q.options.length > 4) e(`${at}: needs 3-4 options`)
    else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) e(`${at}: answer must index an option`)
  })
  return errs
}

if (process.argv[1]?.endsWith('reading.mjs')) {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true })
  const files = readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json').sort()
  const errs = [], articles = []
  for (const f of files) {
    let d
    try { d = JSON.parse(readFileSync(join(DIR, f), 'utf8')) } catch (x) { errs.push(`${f}: invalid JSON ${x.message}`); continue }
    errs.push(...validateArticle(d, f))
    articles.push({ id: d.id, title: d.title, titleVi: d.titleVi, subject: d.subject, level: d.level, emoji: d.emoji, minutes: d.minutes, order: d.order })
  }
  if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
  articles.sort((a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject) || a.order - b.order || a.id.localeCompare(b.id))
  writeFileSync(join(DIR, 'index.json'), JSON.stringify({ articles }, null, 1))
  console.log(`OK ${articles.length} articles`)
}
