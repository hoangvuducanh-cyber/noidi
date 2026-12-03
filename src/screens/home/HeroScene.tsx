import { mascotSrc } from '../../core/Mascot'

export type HeroVariant = 'cafe' | 'airport' | 'bookshop' | 'market'

interface HeroSceneProps {
  variant?: HeroVariant
  className?: string
}

const base = import.meta.env.BASE_URL

export default function HeroScene({ variant = 'cafe', className = '' }: HeroSceneProps) {
  const cloudUrl = `${base}hero/cloud.png`

  return (
    <div
      className={`hs-svg hs-scene hs-mochi hs-v-${variant} ${className}`.trim()}
      data-variant={variant}
      aria-hidden="true"
    >
      <div className="hs-blob hs-blob-a" />
      <div className="hs-blob hs-blob-b" />

      <img className="hs-cloud hs-cloud-far" src={cloudUrl} alt="" decoding="async" draggable={false} />
      <img className="hs-cloud hs-cloud-mid" src={cloudUrl} alt="" decoding="async" draggable={false} />

      <div className="hs-cast">
        <img
          className="hs-master"
          src={mascotSrc('dog-full')}
          width={92}
          height={92}
          alt=""
          decoding="async"
          draggable={false}
        />
        <img
          className="hs-buddy"
          src={mascotSrc('cat-full')}
          width={86}
          height={86}
          alt=""
          decoding="async"
          draggable={false}
        />
      </div>
    </div>
  )
}
