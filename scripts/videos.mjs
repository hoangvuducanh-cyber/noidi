// Download manual English subtitles via yt-dlp -> public/videos/<id>.json + index.json.
// Run: node scripts/videos.mjs
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseVtt } from './vtt.mjs'

const SCRIPTS_DIR = fileURLToPath(new URL('.', import.meta.url))
const VIDEOS_DIR = fileURLToPath(new URL('../public/videos', import.meta.url))
const LIST_PATH = join(SCRIPTS_DIR, 'videos.txt')
const LEVELS = new Set(['A2', 'B1', 'B2'])

function checkYtDlp() {
  const r = spawnSync('yt-dlp', ['--version'], { stdio: 'ignore' })
  if (r.error || r.status !== 0) {
    console.error('Không tìm thấy yt-dlp trong PATH.')
    console.error('Cài đặt trên Windows: winget install yt-dlp')
    process.exit(1)
  }
}

export function parseList(text) {
  const entries = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const withoutComment = raw.replace(/(?:^|\s)#.*$/, '').trim()
    if (!withoutComment) continue
    const parts = withoutComment.split('|').map(s => s.trim())
    if (parts.length < 4) {
      console.warn(`Bỏ qua dòng sai định dạng: ${raw}`)
      continue
    }
    const [youtubeId, title, level, category] = parts
    if (!youtubeId || !title || !LEVELS.has(level) || !category) {
      console.warn(`Bỏ qua dòng thiếu thông tin hoặc level không hợp lệ (${level}): ${raw}`)
      continue
    }
    entries.push({ youtubeId, title, level, category })
  }
  return entries
}

function pickVttFile(dir, id) {
  const files = readdirSync(dir).filter(f => f.startsWith(id) && f.endsWith('.vtt'))
  if (!files.length) return null
  const preferred = [`${id}.en.vtt`, `${id}.en-US.vtt`, `${id}.en-GB.vtt`]
  for (const name of preferred) {
    if (files.includes(name)) return join(dir, name)
  }
  return join(dir, files[0])
}

export function rebuildIndex(dir = VIDEOS_DIR) {
  mkdirSync(dir, { recursive: true })
  const files = readdirSync(dir)
    .filter(f => f.endsWith('.json') && f !== 'index.json')
    .sort()
  const videos = []
  for (const f of files) {
    try {
      const data = JSON.parse(readFileSync(join(dir, f), 'utf8'))
      const { lines: _lines, ...meta } = data
      if (meta.id && meta.youtubeId && meta.title) videos.push(meta)
    } catch (err) {
      console.warn(`Bỏ qua file JSON lỗi ${f}: ${err.message}`)
    }
  }
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ videos }, null, 2) + '\n', 'utf8')
  return videos
}

function downloadOne(entry) {
  const tmp = mkdtempSync(join(tmpdir(), 'noidi-vtt-'))
  try {
    const outTpl = join(tmp, entry.youtubeId)
    const args = [
      '--skip-download',
      '--write-subs',
      '--no-write-auto-subs',
      '--sub-langs', 'en.*',
      '--sub-format', 'vtt',
      '-o', outTpl,
      `https://youtu.be/${entry.youtubeId}`,
    ]
    const r = spawnSync('yt-dlp', args, { encoding: 'utf8' })
    const vttPath = pickVttFile(tmp, entry.youtubeId)
    if (r.status !== 0 || !vttPath) {
      console.warn(`[Bỏ qua] ${entry.youtubeId} (${entry.title}): không có phụ đề tiếng Anh thủ công.`)
      return false
    }
    const rawVtt = readFileSync(vttPath, 'utf8')
    const lines = parseVtt(rawVtt)
    if (!lines.length) {
      console.warn(`[Bỏ qua] ${entry.youtubeId}: phụ đề rỗng sau khi xử lý.`)
      return false
    }
    const video = {
      id: entry.youtubeId,
      youtubeId: entry.youtubeId,
      title: entry.title,
      level: entry.level,
      category: entry.category,
      lines,
    }
    mkdirSync(VIDEOS_DIR, { recursive: true })
    writeFileSync(join(VIDEOS_DIR, `${entry.youtubeId}.json`), JSON.stringify(video, null, 2) + '\n', 'utf8')
    console.log(`[OK] ${entry.youtubeId} — ${lines.length} câu`)
    return true
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1]?.endsWith('videos.mjs')) {
  checkYtDlp()
  const listText = readFileSync(LIST_PATH, 'utf8')
  const entries = parseList(listText)
  let ok = 0
  for (const entry of entries) {
    if (downloadOne(entry)) ok++
  }
  const videos = rebuildIndex()
  console.log(`Xong: tải được ${ok}/${entries.length} video mới. Tổng trong index.json: ${videos.length} video.`)
}
