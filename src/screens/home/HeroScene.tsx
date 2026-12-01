import { mascotSrc } from '../../core/Mascot'

export type HeroVariant = 'cafe' | 'airport' | 'bookshop' | 'market'

interface HeroSceneProps {
  variant?: HeroVariant
  className?: string
}

const base = import.meta.env.BASE_URL

const VARIANT_BG: Record<HeroVariant, string> = {
  cafe: 'dusk.webp',
  bookshop: 'dawn.webp',
  market: 'night.webp',
  airport: 'city.webp',
}

interface SpiritParticle {
  left: string
  bottom: string
  size: number
  duration: string
  delay: string
  tone: 'gold' | 'jade' | 'sky'
}

const SPIRIT_PARTICLES: readonly SpiritParticle[] = [
  { left: '12%', bottom: '8%', size: 4, duration: '7.2s', delay: '0s', tone: 'gold' },
  { left: '24%', bottom: '4%', size: 3, duration: '8.4s', delay: '-2.1s', tone: 'sky' },
  { left: '36%', bottom: '12%', size: 5, duration: '6.8s', delay: '-4.2s', tone: 'jade' },
  { left: '47%', bottom: '6%', size: 3, duration: '9.0s', delay: '-1.3s', tone: 'gold' },
  { left: '55%', bottom: '14%', size: 4, duration: '7.6s', delay: '-5.0s', tone: 'sky' },
  { left: '62%', bottom: '4%', size: 5, duration: '6.4s', delay: '-0.8s', tone: 'gold' },
  { left: '68%', bottom: '18%', size: 3, duration: '8.2s', delay: '-3.6s', tone: 'jade' },
  { left: '74%', bottom: '10%', size: 4, duration: '7.0s', delay: '-2.7s', tone: 'gold' },
  { left: '80%', bottom: '6%', size: 5, duration: '8.8s', delay: '-6.1s', tone: 'sky' },
  { left: '86%', bottom: '16%', size: 3, duration: '6.6s', delay: '-1.9s', tone: 'jade' },
  { left: '91%', bottom: '8%', size: 4, duration: '7.8s', delay: '-4.5s', tone: 'gold' },
  { left: '95%', bottom: '14%', size: 3, duration: '8.6s', delay: '-3.1s', tone: 'sky' },
]

export default function HeroScene({ variant = 'cafe', className = '' }: HeroSceneProps) {
  const bgFile = VARIANT_BG[variant] ?? VARIANT_BG.cafe
  const cloudUrl = `${base}hero/cloud.png`

  return (
    <div className={`hs-svg hs-scene ${className}`.trim()} data-variant={variant} aria-hidden="true">
      {/* 1. Painted xianxia / twilight skyline background */}
      <img
        className="hs-bg"
        src={`${base}hero/${bgFile}`}
        alt=""
        decoding="async"
        draggable={false}
      />

      {/* 2. Drifting multi-speed cloud layers (transform only) */}
      <img className="hs-cloud hs-cloud-far" src={cloudUrl} alt="" decoding="async" draggable={false} />
      <img className="hs-cloud hs-cloud-mid" src={cloudUrl} alt="" decoding="async" draggable={false} />
      <img className="hs-cloud hs-cloud-near" src={cloudUrl} alt="" decoding="async" draggable={false} />

      {/* 3. Rising glowing spirit particles (transform + opacity only) */}
      <div className="hs-particles">
        {SPIRIT_PARTICLES.map((p, idx) => (
          <i
            key={idx}
            className={`hs-particle hs-p-${p.tone}`}
            style={{
              left: p.left,
              bottom: p.bottom,
              width: p.size,
              height: p.size,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* 4. Readability scrim on the left so white hero text stays crisp */}
      <div className="hs-scrim" />

      {/* 5. Floating xianxia cast on the right: Sư phụ Hạc & Tiểu Vân bobbing out of phase */}
      <div className="hs-cast">
        <img
          className="hs-master"
          src={mascotSrc('dog-full')}
          width={98}
          height={98}
          alt=""
          decoding="async"
          draggable={false}
        />
        <img
          className="hs-buddy"
          src={mascotSrc('cat-full')}
          width={92}
          height={92}
          alt=""
          decoding="async"
          draggable={false}
        />
      </div>
    </div>
  )
}
