#!/usr/bin/env node
/**
 * Verifies every mascot, icon, and hero image path referenced in src/ exists in public/,
 * and checks that all Mascot LINES stay <= 60 characters.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const srcDir = path.join(root, 'src')
const pubDir = path.join(root, 'public')

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(p)
  }
  return out
}

const files = walk(srcDir)
const refs = new Set()

for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8')
  for (const m of txt.matchAll(/mascotSrc\(\s*['"]([a-z0-9-]+)['"]\s*\)/g)) {
    refs.add(`mascot/${m[1]}.png`)
  }
  for (const m of txt.matchAll(/iconSrc\(\s*['"]([a-z0-9-]+)['"]\s*\)/g)) {
    refs.add(`icons/${m[1]}.png`)
  }
  for (const m of txt.matchAll(/icons\/([a-z0-9-]+\.png)/g)) {
    refs.add(`icons/${m[1]}`)
  }
  for (const m of txt.matchAll(/hero\/([a-z0-9-]+\.(?:webp|png))/g)) {
    refs.add(`hero/${m[1]}`)
  }
}

// Parse ART map and DOCK ico + VARIANT_BG literals explicitly
const mascotSrcTxt = fs.readFileSync(path.join(srcDir, 'core/Mascot.tsx'), 'utf8')
const artBlock = mascotSrcTxt.match(/const ART[\s\S]*?\n\}/)?.[0] ?? ''
for (const m of artBlock.matchAll(/'([a-z0-9-]+)'/g)) {
  refs.add(`mascot/${m[1]}.png`)
}

const appTxt = fs.readFileSync(path.join(srcDir, 'App.tsx'), 'utf8')
const dockBlock = appTxt.match(/const DOCK = \[[\s\S]*?\n\]/)?.[0] ?? ''
for (const m of dockBlock.matchAll(/ico:\s*'([a-z0-9-]+)'/g)) {
  refs.add(`icons/${m[1]}.png`)
}

const heroTxt = fs.readFileSync(path.join(srcDir, 'screens/home/HeroScene.tsx'), 'utf8')
const varBlock = heroTxt.match(/const VARIANT_BG[\s\S]*?\n\}/)?.[0] ?? ''
for (const m of varBlock.matchAll(/'([a-z0-9-]+\.webp)'/g)) {
  refs.add(`hero/${m[1]}`)
}

let errors = 0
for (const rel of [...refs].sort()) {
  const full = path.join(pubDir, rel)
  if (!fs.existsSync(full)) {
    console.error(`MISSING: public/${rel}`)
    errors++
  } else {
    const kb = (fs.statSync(full).size / 1024).toFixed(1)
    console.log(`OK public/${rel} (${kb} KB)`)
  }
}

// Check Mascot.tsx LINES <= 60 chars
const linesBlock = mascotSrcTxt.match(/const LINES[\s\S]*?\n\}/)?.[0] ?? ''
for (const m of linesBlock.matchAll(/'([^']+)'/g)) {
  const s = m[1]
  if (s.length > 60) {
    console.error(`LINE TOO LONG (${s.length} > 60): ${s}`)
    errors++
  }
}

if (errors > 0) {
  console.error(`Failed with ${errors} error(s).`)
  process.exit(1)
}
console.log(`Verified ${refs.size} referenced art assets and all Mascot lines <= 60 chars.`)
