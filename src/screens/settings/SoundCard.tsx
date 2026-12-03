import { useEffect, useState } from 'react'
import { setMuted, sfx } from '../../core/fx'
import { musicOn, onMusicChange, setMusicOn } from '../../core/music'
import { readSfxEnabled } from './helpers'

const base = import.meta.env.BASE_URL
const stickerSrc = (name: string) => `${base}stickers/${name}.png`
const iconSrc = (name: string) => `${base}icons/${name}.png`

export default function SoundCard() {
  const [bgmOn, setBgmOn] = useState(() => musicOn())
  const [soundOn, setSoundOn] = useState(() => readSfxEnabled())

  useEffect(() => {
    return onMusicChange(() => setBgmOn(musicOn()))
  }, [])

  function toggleMusic() {
    setMusicOn(!bgmOn)
  }

  function toggleSfx() {
    const next = !soundOn
    setSoundOn(next)
    setMuted(!next)
    if (next) sfx.flip()
  }

  return (
    <section className="card st-card st-sound-card" aria-label="Âm thanh">
      <div className="st-sound-head">
        <div className="grow">
          <span className="label">NHẠC &amp; HIỆU ỨNG</span>
          <h2 className="st-card-title">Âm thanh</h2>
          <p className="st-card-sub">
            Tiếng cổ cầm êm dịu cùng hiệu ứng phản hồi khi luyện tập
          </p>
        </div>
        <img
          className="sticker st-sound-sticker"
          src={stickerSrc('master-music')}
          width={76}
          height={76}
          alt=""
          draggable={false}
        />
      </div>

      <div className="st-switch-row">
        <span className="st-row-ico" aria-hidden="true">
          <img src={iconSrc(bgmOn ? 'music' : 'music-off')} width={22} height={22} alt="" draggable={false} />
        </span>
        <div className="grow">
          <div style={{ fontWeight: 800, lineHeight: 1.3 }}>Nhạc nền cổ phong</div>
          <div className="small muted">
            {bgmOn ? 'Đang bật — tự nhỏ tiếng khi nghe đọc hoặc mở mic' : 'Đang tắt nhạc nền'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={bgmOn}
          aria-label="Nhạc nền cổ phong"
          className="st-switch-btn"
          onClick={toggleMusic}
        >
          <span className="st-switch-track">
            <span className="st-switch-thumb" />
          </span>
        </button>
      </div>

      <div className="st-switch-row">
        <span className="st-row-ico" aria-hidden="true">
          <img src={iconSrc('sparkle')} width={22} height={22} alt="" draggable={false} />
        </span>
        <div className="grow">
          <div style={{ fontWeight: 800, lineHeight: 1.3 }}>Âm thanh hiệu ứng</div>
          <div className="small muted">
            {soundOn ? 'Đang bật tiếng ting khi trả lời đúng/lên cấp' : 'Đang tắt âm thanh hiệu ứng'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={soundOn}
          aria-label="Âm thanh hiệu ứng"
          className="st-switch-btn"
          onClick={toggleSfx}
        >
          <span className="st-switch-track">
            <span className="st-switch-thumb" />
          </span>
        </button>
      </div>

      <div className="st-sound-note">
        Gạt nút im lặng trên iPhone sẽ tắt nhạc
      </div>
    </section>
  )
}
