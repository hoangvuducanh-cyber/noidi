import { mascotSrc } from '../../core/Mascot'

export type CustomerMood = 'normal' | 'urgent' | 'happy' | 'frown'

const LINE = '#33261f'

/** 5 original daytime sticker customers with thick brown outlines and reactive faces. */
export function CustomerSprite({
  variant,
  mood = 'normal',
}: {
  variant: number
  mood?: CustomerMood
}) {
  const v = ((variant % 5) + 5) % 5
  const jackets = ['#7bc4f2', '#f79cb3', '#6fd0a4', '#ffd65c', '#bfa6f2']
  const trims = ['#2f8fd8', '#d94872', '#2fa36b', '#d9a215', '#7e5ec9']
  const skins = ['#ffe6cc', '#fbd5b2', '#f7c9a3', '#ffe2c6', '#f0c19a']
  const hairs = ['#4a3428', '#6b3a1e', '#3d3054', '#7c3f1d', '#33261f']

  const jacket = jackets[v]
  const trim = trims[v]
  const skin = skins[v]
  const hair = hairs[v]

  return (
    <svg
      className="gm-cust-svg"
      viewBox="0 0 48 54"
      width="46"
      height="52"
      aria-hidden
    >
      {/* Soft warm ground shadow */}
      <ellipse cx="24" cy="50" rx="14" ry="3.5" fill="rgb(51 38 31 / .2)" />

      {/* Torso / bright jacket */}
      <rect x="13" y="30" width="22" height="17" rx="6" fill={jacket} stroke={LINE} strokeWidth="2.3" />
      <rect x="21" y="32" width="6" height="14" rx="2" fill={trim} opacity=".45" />
      {/* Arms */}
      <rect x="8" y="32" width="6" height="11" rx="3" fill={jacket} stroke={LINE} strokeWidth="2.2" />
      <rect x="34" y="32" width="6" height="11" rx="3" fill={jacket} stroke={LINE} strokeWidth="2.2" />

      {/* Scarf accent for variant 3 */}
      {v === 3 && (
        <path d="M14 31h20v5H28v5h-5v-5h-9z" fill="#ff7a8a" stroke={LINE} strokeWidth="1.9" strokeLinejoin="round" />
      )}

      {/* Head */}
      <rect x="12" y="10" width="24" height="21" rx="8" fill={skin} stroke={LINE} strokeWidth="2.3" />

      {/* Hair / headwear by variant */}
      {v === 0 && (
        /* Sunny knit beanie */
        <>
          <path d="M11 16c0-7 6-11 13-11s13 4 13 11z" fill="#f08a24" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="10" y="14" width="28" height="4.5" rx="2.2" fill="#ffd65c" stroke={LINE} strokeWidth="2" />
          <circle cx="24" cy="4.5" r="3" fill="#fff4cf" stroke={LINE} strokeWidth="1.8" />
        </>
      )}
      {v === 1 && (
        /* Bob hair */
        <path d="M11 18c0-7 5-12 13-12s13 5 13 12v6h-4v-6c-3 2-15 2-18 0v6h-4z" fill={hair} stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      )}
      {v === 2 && (
        /* Mint beret */
        <>
          <ellipse cx="25" cy="10" rx="14" ry="5.5" fill="#4cc491" stroke={LINE} strokeWidth="2.2" />
          <rect x="23" y="3" width="3.5" height="3.5" rx="1.2" fill={LINE} />
        </>
      )}
      {v === 3 && (
        /* Short spiky hair */
        <path d="M12 15l3-7 5 3 4-5 4 5 5-3 3 7z" fill={hair} stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      )}
      {v === 4 && (
        /* Sunny headphones */
        <>
          <path d="M11 19a13 13 0 0 1 26 0" fill="none" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
          <path d="M11 19a13 13 0 0 1 26 0" fill="none" stroke="#ffd65c" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="8.5" y="16" width="5" height="9" rx="2.5" fill="#ffd65c" stroke={LINE} strokeWidth="2" />
          <rect x="34.5" y="16" width="5" height="9" rx="2.5" fill="#ffd65c" stroke={LINE} strokeWidth="2" />
          <path d="M14 14c3-4 17-4 20 0v3H14z" fill={hair} />
        </>
      )}

      {/* Eyes & mouth based on mood */}
      {mood === 'happy' ? (
        <>
          <path d="M17 21c1-2 3-2 4 0M27 21c1-2 3-2 4 0" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 25c2 2.8 6 2.8 8 0" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
          <circle cx="15.5" cy="24" r="2.2" fill="#ff8ba0" opacity=".7" />
          <circle cx="32.5" cy="24" r="2.2" fill="#ff8ba0" opacity=".7" />
        </>
      ) : mood === 'frown' ? (
        <>
          <path d="M17 19l4 2M31 19l-4 2" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
          <circle cx="19" cy="22" r="1.7" fill={LINE} />
          <circle cx="29" cy="22" r="1.7" fill={LINE} />
          <path d="M20 27c2-2 6-2 8 0" fill="none" stroke="#ca0013" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : mood === 'urgent' ? (
        <>
          <circle cx="19" cy="21" r="2.2" fill={LINE} />
          <circle cx="29" cy="21" r="2.2" fill={LINE} />
          <circle cx="19.6" cy="20.4" r=".7" fill="#fff" />
          <circle cx="29.6" cy="20.4" r=".7" fill="#fff" />
          <ellipse cx="24" cy="26.5" rx="2.5" ry="2" fill={LINE} />
          {/* Sweat drop */}
          <path d="M35 16c2 2.5 2 5 0 5s-2-2.5 0-5z" fill="#5cc2f2" stroke={LINE} strokeWidth="1.2" />
        </>
      ) : (
        <>
          <circle cx="19" cy="21" r="1.9" fill={LINE} />
          <circle cx="29" cy="21" r="1.9" fill={LINE} />
          <circle cx="19.6" cy="20.3" r=".6" fill="#fff" />
          <circle cx="29.6" cy="20.3" r=".6" fill="#fff" />
          <path d="M21 25.5c1.5 1.3 4.5 1.3 6 0" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {/* Glasses overlay for variant 1 */}
      {v === 1 && (
        <g fill="none" stroke="#d98a12" strokeWidth="1.8">
          <circle cx="19" cy="21" r="3.6" />
          <circle cx="29" cy="21" r="3.6" />
          <line x1="22.6" y1="21" x2="25.4" y2="21" />
        </g>
      )}
    </svg>
  )
}

/** Bright sticker takeaway coffee cup (used for flying cup + cup button icon). */
export function CupSprite({
  size = 34,
  golden = false,
}: {
  size?: number
  golden?: boolean
}) {
  return (
    <svg viewBox="0 0 36 40" width={size} height={Math.round(size * 1.1)} aria-hidden>
      {/* Steam wisps */}
      <path
        d="M14 6c0-2 2-2 2-4M21 6c0-2 2-2 2-4"
        fill="none"
        stroke={golden ? '#f59e0b' : '#b78962'}
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".9"
      />
      {/* Cup body */}
      <path
        d="M8 14h20l-2.5 22a2.5 2.5 0 0 1-2.5 2H13a2.5 2.5 0 0 1-2.5-2z"
        fill={golden ? '#fff2a6' : '#ffffff'}
        stroke={LINE}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Sleeve */}
      <path
        d="M9.1 20h17.8l-1 9.5H10.1z"
        fill={golden ? '#f6c744' : '#f29f67'}
        stroke={LINE}
        strokeWidth="1.9"
      />
      {/* Coffee bean / emblem */}
      <circle cx="18" cy="24.8" r="2.8" fill={golden ? '#fff9db' : '#6f3e21'} />
      {/* Lid */}
      <rect x="6" y="10.5" width="24" height="4" rx="2" fill="#fff8ec" stroke={LINE} strokeWidth="2.1" />
      <path d="M10 10.5l1.5-3h13l1.5 3z" fill="#f3e5cf" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

/** Bright daytime sunny café backdrop with pastel street window, red-cream awning & warm wood lanes. */
export function CafeBackdrop() {
  return (
    <svg
      className="gm-cafe-bg-svg"
      viewBox="0 0 360 320"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="cafeSkyDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff7e2" />
          <stop offset="42%" stopColor="#fdf1d5" />
          <stop offset="100%" stopColor="#f5e2be" />
        </linearGradient>
        <linearGradient id="cafeWinSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#aee2ff" />
          <stop offset="100%" stopColor="#e8f7ff" />
        </linearGradient>
      </defs>

      {/* Warm cream café wall */}
      <rect width="360" height="320" fill="url(#cafeSkyDay)" />

      {/* Big sunny back window showing bright daytime sky & pastel street */}
      <rect x="18" y="24" width="324" height="64" rx="10" fill="url(#cafeWinSky)" stroke={LINE} strokeWidth="2.2" />
      {/* Fluffy clouds */}
      <g fill="#ffffff">
        <ellipse cx="64" cy="40" rx="16" ry="7" />
        <ellipse cx="76" cy="38" rx="11" ry="6" />
        <ellipse cx="272" cy="42" rx="18" ry="7" />
        <ellipse cx="286" cy="40" rx="12" ry="6" />
      </g>
      {/* Sunny yellow sun */}
      <circle cx="182" cy="40" r="10" fill="#ffd65c" stroke={LINE} strokeWidth="1.8" />
      {/* Pastel town buildings through window */}
      <rect x="26" y="56" width="30" height="31" fill="#ffe6ec" stroke={LINE} strokeWidth="1.6" />
      <rect x="64" y="48" width="34" height="39" fill="#e1f4ea" stroke={LINE} strokeWidth="1.6" />
      <rect x="108" y="60" width="28" height="27" fill="#fff3c9" stroke={LINE} strokeWidth="1.6" />
      <rect x="210" y="52" width="34" height="35" fill="#efe9fb" stroke={LINE} strokeWidth="1.6" />
      <rect x="254" y="58" width="36" height="29" fill="#ffeadf" stroke={LINE} strokeWidth="1.6" />
      <rect x="298" y="50" width="36" height="37" fill="#e2f1fb" stroke={LINE} strokeWidth="1.6" />

      {/* Bright cream & berry-red café awning */}
      <g>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <path
            key={i}
            d={`M${i * 40} 0h40v18c0 5-9 8-20 8s-20-3-20-8z`}
            fill={i % 2 === 0 ? '#e65c5c' : '#fffaf0'}
            stroke={LINE}
            strokeWidth="2"
          />
        ))}
      </g>

      {/* Sunlit honey wood floor & 3 clean lane dividers */}
      <rect x="0" y="96" width="360" height="224" fill="#faefd9" />
      <line x1="0" y1="96" x2="360" y2="96" stroke={LINE} strokeWidth="2" />
      <line x1="120" y1="98" x2="120" y2="320" stroke="#c89b6e" strokeOpacity=".5" strokeDasharray="7 7" strokeWidth="2" />
      <line x1="240" y1="98" x2="240" y2="320" stroke="#c89b6e" strokeOpacity=".5" strokeDasharray="7 7" strokeWidth="2" />

      {/* 3 cute hanging Mochi-yellow pendant lamps */}
      {[60, 180, 300].map(x => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="32" stroke={LINE} strokeWidth="2.2" />
          <path d={`M${x - 12} 35c0-6 5-9 12-9s12 3 12 9z`} fill="#ffd65c" stroke={LINE} strokeWidth="2" />
          <circle cx={x} cy="37" r="4" fill="#ffffff" stroke={LINE} strokeWidth="1.6" />
        </g>
      ))}
    </svg>
  )
}

/** Bright daytime coastal harbor backdrop: blue sky, sunny clouds, red-white lighthouse, turquoise sea & honey pier. */
export function HarborBackdrop({
  rodTip,
  castTarget,
  castState,
}: {
  rodTip: { x: number; y: number }
  castTarget: { x: number; y: number } | null
  castState: 'idle' | 'casting' | 'caught' | 'golden' | 'snapped'
}) {
  const lineEnd = castTarget ?? { x: rodTip.x + 18, y: rodTip.y + 42 }
  const midX = (rodTip.x + lineEnd.x) / 2
  const sag = castState === 'idle' ? 14 : castState === 'snapped' ? 28 : 8
  const midY = (rodTip.y + lineEnd.y) / 2 + sag

  return (
    <svg
      className="gm-harbor-bg-svg"
      viewBox="0 0 360 320"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="harborSkyDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9cdbff" />
          <stop offset="65%" stopColor="#d8f2ff" />
          <stop offset="100%" stopColor="#fff8e3" />
        </linearGradient>
        <linearGradient id="harborSeaDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65c5ec" />
          <stop offset="52%" stopColor="#46addb" />
          <stop offset="100%" stopColor="#3191c4" />
        </linearGradient>
      </defs>

      {/* Sunny sky */}
      <rect width="360" height="145" fill="url(#harborSkyDay)" />

      {/* Fluffy clouds */}
      <g fill="#ffffff" stroke={LINE} strokeWidth="1.6">
        <path d="M126 34a10 10 0 0 1 18-4 12 12 0 0 1 22 4 8 8 0 0 1 4 14h-46a8 8 0 0 1 2-14z" />
        <path d="M214 52a8 8 0 0 1 14-3 10 10 0 0 1 18 3 6 6 0 0 1 2 11h-36a6 6 0 0 1 2-11z" />
      </g>

      {/* Bright smiling sun */}
      <circle cx="304" cy="38" r="24" fill="#fff3c9" opacity=".75" />
      <circle cx="304" cy="38" r="15" fill="#ffd65c" stroke={LINE} strokeWidth="2.2" />

      {/* Mint-green headland & cute red-white lighthouse */}
      <path d="M180 134c30-16 68-14 102-8 28 5 52-4 78 2v12H180z" fill="#7bd3a5" stroke={LINE} strokeWidth="2" />
      <rect x="316" y="98" width="10" height="28" rx="2" fill="#ffffff" stroke={LINE} strokeWidth="2" />
      <rect x="316" y="106" width="10" height="6" fill="#e65c5c" />
      <rect x="316" y="118" width="10" height="5" fill="#e65c5c" />
      <path d="M314 98h14l-7-8z" fill="#e65c5c" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />

      {/* Bright coastal turquoise sea */}
      <rect x="0" y="132" width="360" height="188" fill="url(#harborSeaDay)" />
      <line x1="0" y1="132" x2="360" y2="132" stroke={LINE} strokeWidth="2" />

      {/* Sparkling sunlight shimmer on water */}
      <g fill="#ffffff" opacity=".42">
        <rect x="278" y="146" width="44" height="3" rx="1.5" />
        <rect x="285" y="158" width="30" height="2.5" rx="1.2" />
        <rect x="292" y="170" width="18" height="2.5" rx="1.2" />
      </g>

      {/* Crisp white wave crests */}
      <g className="gm-wave-layer" fill="none" stroke="#ffffff" strokeOpacity=".45" strokeWidth="2.2" strokeLinecap="round">
        <path d="M-10 164q24-6 48 0t48 0 48 0 48 0 48 0 48 0 48 0 48 0" />
        <path d="M-20 208q28-6 56 0t56 0 56 0 56 0 56 0 56 0 56 0" strokeOpacity=".34" />
        <path d="M-15 256q26-5 52 0t52 0 52 0 52 0 52 0 52 0 52 0" strokeOpacity=".38" />
        <path d="M-10 296q30-5 60 0t60 0 60 0 60 0 60 0 60 0 60 0" strokeOpacity=".28" />
      </g>

      {/* Honey-wood pier on the left */}
      <g>
        <rect x="22" y="118" width="12" height="58" rx="3" fill="#b97b49" stroke={LINE} strokeWidth="2.2" />
        <rect x="78" y="118" width="12" height="54" rx="3" fill="#b97b49" stroke={LINE} strokeWidth="2.2" />
        <rect x="128" y="118" width="11" height="48" rx="3" fill="#b97b49" stroke={LINE} strokeWidth="2.2" />
        <rect x="0" y="110" width="150" height="14" rx="4" fill="#e2a86f" stroke={LINE} strokeWidth="2.2" />
        <line x1="0" y1="117" x2="150" y2="117" stroke="#c0814c" strokeWidth="1.6" />
        {/* Pier post & hanging sun lantern */}
        <rect x="16" y="42" width="7" height="72" rx="2.5" fill="#b97b49" stroke={LINE} strokeWidth="2" />
        <path d="M22 46h24" stroke={LINE} strokeWidth="5.5" strokeLinecap="round" />
        <path d="M22 46h24" stroke="#b97b49" strokeWidth="2.5" strokeLinecap="round" />
        <g className="gm-lantern-sway" style={{ transformOrigin: '44px 46px' }}>
          <line x1="44" y1="46" x2="44" y2="54" stroke={LINE} strokeWidth="2" />
          <rect x="37" y="54" width="14" height="18" rx="4" fill="#fff4cf" stroke={LINE} strokeWidth="2" />
          <rect x="35.5" y="52" width="17" height="4" rx="2" fill="#e65c5c" stroke={LINE} strokeWidth="1.6" />
          <rect x="35.5" y="71" width="17" height="4" rx="2" fill="#e65c5c" stroke={LINE} strokeWidth="1.6" />
          <circle cx="44" cy="63" r="4" fill="#ffd65c" />
        </g>
      </g>

      {/* Cún / Sư phụ in Mochi-yellow raincoat holding fishing rod */}
      <g>
        <path
          d="M84 86c0-8 7-13 18-13s18 5 18 13l4 24H80z"
          fill="#ffd65c"
          stroke={LINE}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M92 80l10 7 10-7" fill="none" stroke={LINE} strokeWidth="2" strokeLinecap="round" />
        <circle cx="102" cy="92" r="1.8" fill={LINE} />
        <circle cx="102" cy="99" r="1.8" fill={LINE} />
        <rect x="88" y="108" width="9" height="6" rx="2.5" fill="#f08a24" stroke={LINE} strokeWidth="1.8" />
        <rect x="106" y="108" width="9" height="6" rx="2.5" fill="#f08a24" stroke={LINE} strokeWidth="1.8" />
        <circle cx="102" cy="65" r="18" fill="#f6c744" stroke={LINE} strokeWidth="2.3" />
        <image href={mascotSrc('dog')} x="87" y="50" width="30" height="30" />
        <path
          d={`M114 96 Q 152 72 ${rodTip.x} ${rodTip.y}`}
          fill="none"
          stroke={LINE}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <rect x="108" y="88" width="12" height="7" rx="3.5" fill="#ffe484" stroke={LINE} strokeWidth="2" />
      </g>

      {/* Dynamic fishing line */}
      {castState !== 'snapped' ? (
        <path
          d={`M${rodTip.x} ${rodTip.y} Q${midX} ${midY} ${lineEnd.x} ${lineEnd.y}`}
          fill="none"
          stroke={castState === 'golden' ? '#ffd65c' : LINE}
          strokeWidth={castState === 'golden' ? 2.6 : 1.8}
          strokeDasharray={castState === 'idle' ? '4 4' : undefined}
          opacity={castState === 'idle' ? 0.7 : 0.95}
        />
      ) : (
        <g stroke="#ca0013" strokeWidth="2.2" strokeLinecap="round">
          <path d={`M${rodTip.x} ${rodTip.y} Q${rodTip.x + 14} ${rodTip.y + 24} ${rodTip.x + 26} ${rodTip.y + 38}`} fill="none" />
          <path d={`M${rodTip.x + 22} ${rodTip.y + 42}l8 5M${rodTip.x + 30} ${rodTip.y + 42}l-8 5`} />
        </g>
      )}
    </svg>
  )
}

/** Bright sticker glass bottle with thick brown outline and warm note inside. */
export function BottleSprite({
  glow = 'amber',
}: {
  glow?: 'amber' | 'aqua' | 'golden'
}) {
  const core = glow === 'golden' ? '#ffd65c' : glow === 'aqua' ? '#6fd0a4' : '#f6c744'
  const glass = glow === 'golden' ? '#fff4cf' : '#e2f6ff'
  return (
    <svg viewBox="0 0 36 42" width="30" height="35" aria-hidden>
      {/* Cork */}
      <rect x="14.5" y="4" width="7" height="5" rx="1.8" fill="#d9965b" stroke={LINE} strokeWidth="2" />
      {/* Neck */}
      <rect x="14" y="8.5" width="8" height="6" rx="1.5" fill={glass} stroke={LINE} strokeWidth="2" />
      {/* Glass body */}
      <path
        d="M14 14.5c-4 1.5-6 4.5-6 9.5v8a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5v-8c0-5-2-8-6-9.5z"
        fill={glass}
        stroke={LINE}
        strokeWidth="2.2"
      />
      {/* Rolled golden message / gem inside */}
      <circle cx="18" cy="25" r="6" fill={core} stroke={LINE} strokeWidth="1.6" />
      <circle cx="16.5" cy="23.5" r="2" fill="#ffffff" />
      {/* Glass specular highlight */}
      <path d="M12 20v8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity=".85" />
    </svg>
  )
}

/** Golden sticker fish reward on voice Golden Catch. */
export function GoldenFishSprite() {
  return (
    <svg viewBox="0 0 64 44" width="58" height="40" aria-hidden>
      <defs>
        <linearGradient id="goldFishDay" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff4a3" />
          <stop offset="55%" stopColor="#ffd65c" />
          <stop offset="100%" stopColor="#f08a24" />
        </linearGradient>
      </defs>
      <path d="M14 22L3 12l3 10-3 10z" fill="#ffd65c" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M26 11c5-7 13-7 17 0" fill="#ffe680" stroke={LINE} strokeWidth="2.2" />
      <ellipse cx="35" cy="22" rx="20" ry="12" fill="url(#goldFishDay)" stroke={LINE} strokeWidth="2.4" />
      <path d="M28 19a4 4 0 0 1 0 6M35 18a4 4 0 0 1 0 8" fill="none" stroke="#fffbeb" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="46" cy="19.5" r="2.8" fill={LINE} />
      <circle cx="46.8" cy="18.7" r="1" fill="#ffffff" />
      <path d="M57 8l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#ffd65c" stroke={LINE} strokeWidth=".8" />
      <path d="M10 6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#ffd65c" stroke={LINE} strokeWidth=".8" />
    </svg>
  )
}

/** Perforated collectible postcard stamp for Harbor 3-star completion. */
export function PostcardStamp({
  emoji,
  title,
  unlocked,
  size = 'sm',
}: {
  emoji: string
  title: string
  unlocked: boolean
  size?: 'sm' | 'lg'
}) {
  return (
    <div className={`gm-stamp ${unlocked ? 'unlocked' : 'locked'} gm-stamp-${size}`}>
      <div className="gm-stamp-inner">
        <span className="gm-stamp-postmark" aria-hidden>
          <svg viewBox="0 0 44 20" width={size === 'lg' ? 42 : 28} height={size === 'lg' ? 18 : 12}>
            <path d="M2 5q5-3 10 0t10 0 10 0 10 0M2 11q5-3 10 0t10 0 10 0 10 0" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".45" />
          </svg>
        </span>
        <span className="gm-stamp-emoji" aria-hidden>{unlocked ? emoji : '⚓'}</span>
        <span className="gm-stamp-title">{title}</span>
      </div>
    </div>
  )
}

/** Bright daytime mini preview banner for the Café card on the Picker screen. */
export function CafePickerArt() {
  return (
    <div className="gm-picker-art gm-picker-art-cafe" aria-hidden>
      <svg viewBox="0 0 360 104" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="pkCafeDay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff7e2" />
            <stop offset="100%" stopColor="#fae8c6" />
          </linearGradient>
        </defs>
        <rect width="360" height="104" fill="url(#pkCafeDay)" />
        {/* Sunny sky window */}
        <rect x="20" y="22" width="320" height="50" rx="8" fill="#cdeeff" stroke={LINE} strokeWidth="2" />
        <ellipse cx="78" cy="36" rx="16" ry="6" fill="#ffffff" />
        <ellipse cx="222" cy="34" rx="14" ry="5.5" fill="#ffffff" />
        <rect x="36" y="48" width="28" height="23" fill="#ffe6ec" stroke={LINE} strokeWidth="1.4" />
        <rect x="130" y="42" width="32" height="29" fill="#e1f4ea" stroke={LINE} strokeWidth="1.4" />
        <rect x="218" y="46" width="34" height="25" fill="#fff3c9" stroke={LINE} strokeWidth="1.4" />
        {/* Berry-red & cream awning */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <path
            key={i}
            d={`M${i * 40} 0h40v14c0 4-9 6-20 6s-20-2-20-6z`}
            fill={i % 2 === 0 ? '#e65c5c' : '#fffaf0'}
            stroke={LINE}
            strokeWidth="1.8"
          />
        ))}
        {/* Hanging sunny pendant bulbs */}
        {[72, 180, 288].map(x => (
          <g key={x}>
            <line x1={x} y1="16" x2={x} y2="31" stroke={LINE} strokeWidth="2" />
            <path d={`M${x - 9} 34c0-5 4-7 9-7s9 2 9 7z`} fill="#ffd65c" stroke={LINE} strokeWidth="1.8" />
          </g>
        ))}
        {/* Honey wood counter */}
        <rect x="0" y="76" width="360" height="28" fill="#e2a86f" />
        <rect x="0" y="74" width="360" height="5" fill="#f3c694" stroke={LINE} strokeWidth="1.8" />
        {/* Sticker cups on counter */}
        <g transform="translate(46, 56)">
          <rect x="0" y="4" width="16" height="17" rx="2.5" fill="#ffffff" stroke={LINE} strokeWidth="2" />
          <rect x="1" y="9" width="14" height="6" fill="#ffd65c" />
          <rect x="-2" y="2" width="20" height="3.5" rx="1.5" fill="#fff8ec" stroke={LINE} strokeWidth="1.8" />
        </g>
        <g transform="translate(170, 56)">
          <rect x="0" y="4" width="16" height="17" rx="2.5" fill="#ffffff" stroke={LINE} strokeWidth="2" />
          <rect x="1" y="9" width="14" height="6" fill="#f29f67" />
          <rect x="-2" y="2" width="20" height="3.5" rx="1.5" fill="#fff8ec" stroke={LINE} strokeWidth="1.8" />
        </g>
        {/* Tiểu Vân barista behind counter */}
        <image href={mascotSrc('cat-happy')} x="278" y="34" width="48" height="48" />
      </svg>
    </div>
  )
}

/** Bright daytime mini preview banner for the Harbor card on the Picker screen. */
export function HarborPickerArt() {
  return (
    <div className="gm-picker-art gm-picker-art-harbor" aria-hidden>
      <svg viewBox="0 0 360 104" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="pkHarborDay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9cdbff" />
            <stop offset="52%" stopColor="#dff5ff" />
            <stop offset="53%" stopColor="#65c5ec" />
            <stop offset="100%" stopColor="#3c9fd0" />
          </linearGradient>
        </defs>
        <rect width="360" height="104" fill="url(#pkHarborDay)" />
        {/* Sun & clouds */}
        <circle cx="310" cy="24" r="14" fill="#fff3c9" opacity=".8" />
        <circle cx="310" cy="24" r="9.5" fill="#ffd65c" stroke={LINE} strokeWidth="1.8" />
        <ellipse cx="188" cy="22" rx="18" ry="6" fill="#ffffff" stroke={LINE} strokeWidth="1.4" />
        <ellipse cx="250" cy="28" rx="14" ry="5" fill="#ffffff" stroke={LINE} strokeWidth="1.4" />
        {/* Pier & lantern */}
        <rect x="28" y="54" width="8" height="32" fill="#b97b49" stroke={LINE} strokeWidth="1.8" />
        <rect x="96" y="54" width="8" height="30" fill="#b97b49" stroke={LINE} strokeWidth="1.8" />
        <rect x="0" y="50" width="124" height="9" rx="2.5" fill="#e2a86f" stroke={LINE} strokeWidth="2" />
        <rect x="16" y="12" width="5" height="40" fill="#b97b49" stroke={LINE} strokeWidth="1.6" />
        <line x1="18" y1="15" x2="36" y2="15" stroke={LINE} strokeWidth="3.5" strokeLinecap="round" />
        <rect x="31" y="21" width="10" height="13" rx="2.5" fill="#fff4cf" stroke={LINE} strokeWidth="1.8" />
        {/* Sư phụ in Mochi-yellow raincoat + fishing rod */}
        <path d="M62 38c0-5 5-8 12-8s12 3 12 8l3 13H59z" fill="#ffd65c" stroke={LINE} strokeWidth="2" />
        <circle cx="74" cy="24" r="13" fill="#f6c744" stroke={LINE} strokeWidth="2" />
        <image href={mascotSrc('dog')} x="63" y="13" width="22" height="22" />
        <path d="M84 42 Q 112 24 140 20" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M140 20 Q 158 46 176 72" fill="none" stroke={LINE} strokeWidth="1.4" strokeDasharray="3 2" opacity=".8" />
        {/* Water waves */}
        <path d="M0 68q22-4 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0" fill="none" stroke="#ffffff" strokeOpacity=".55" strokeWidth="1.8" />
        <path d="M-12 88q24-4 48 0t48 0 48 0 48 0 48 0 48 0 48 0" fill="none" stroke="#ffffff" strokeOpacity=".38" strokeWidth="1.6" />
        {/* Bright drifting glass bottles */}
        {[178, 246, 308].map((x, idx) => (
          <g key={x} transform={`translate(${x}, ${idx === 1 ? 74 : 82})`}>
            <rect x="-6" y="-8" width="12" height="16" rx="4.5" fill="#e8f9ff" stroke={LINE} strokeWidth="1.8" />
            <circle r="3.5" fill={idx === 1 ? '#6fd0a4' : '#ffd65c'} stroke={LINE} strokeWidth="1.2" />
          </g>
        ))}
      </svg>
    </div>
  )
}
