import { useEffect, useState } from 'react'
import { setMuted, sfx } from '../../core/fx'
import { musicOn, onMusicChange, setMusicOn } from '../../core/music'
import { isQuiet, setQuiet } from '../../ui/SpeakInput'
import Switch from './Switch'
import { readSfxEnabled } from './helpers'

export default function SoundCard() {
  const [music, setMusic] = useState(musicOn)
  const [effects, setEffects] = useState(readSfxEnabled)
  const [quiet, setQuietOn] = useState(isQuiet)
  useEffect(() => onMusicChange(() => setMusic(musicOn())), [])
  return (
    <section className="st-card">
      <h2>Âm thanh</h2>
      <Switch on={music} label="Nhạc nền cổ phong" note="Tự nhỏ lại khi đọc câu, tắt hẳn khi bạn nói" onToggle={() => setMusicOn(!music)} />
      <Switch on={effects} label="Tiếng đúng, sai" onToggle={() => { setEffects(!effects); setMuted(effects); if (!effects) sfx.flip() }} />
      <Switch on={quiet} label="Không tiện nói" note="Bật khi ở chỗ đông: bài học cho gõ phím thay vì nói" onToggle={() => { setQuiet(!quiet); setQuietOn(!quiet) }} />
      <p className="nd-sub">Không nghe nhạc? Kiểm tra nút gạt im lặng ở cạnh iPhone.</p>
    </section>
  )
}
