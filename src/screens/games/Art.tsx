import { mascotSrc } from '../../core/Mascot'

export type CustomerMood = 'normal' | 'urgent' | 'happy' | 'frown'

/** 5 original cozy pixel-ish evening customers with reactive faces. */
export function CustomerSprite({
  variant,
  mood = 'normal',
}: {
  variant: number
  mood?: CustomerMood
}) {
  const v = ((variant % 5) + 5) % 5
  const jackets = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#c084fc']
  const trims = ['#1d4ed8', '#be185d', '#047857', '#b45309', '#6d28d9']
  const skins = ['#fde6cc', '#f7d3b0', '#f3c69f', '#fde0c2', '#e8ba92']
  const hairs = ['#1e293b', '#451a03', '#312e81', '#7c2d12', '#0f172a']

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
      {/* Ground shadow */}
      <ellipse cx="24" cy="50" rx="14" ry="3.5" fill="rgb(8 14 26 / .45)" />

      {/* Torso / cozy jacket */}
      <rect x="13" y="30" width="22" height="17" rx="5" fill={jacket} stroke="#101828" strokeWidth="2" />
      <rect x="21" y="32" width="6" height="14" rx="2" fill={trim} opacity=".45" />
      {/* Arms */}
      <rect x="8" y="32" width="6" height="11" rx="3" fill={jacket} stroke="#101828" strokeWidth="2" />
      <rect x="34" y="32" width="6" height="11" rx="3" fill={jacket} stroke="#101828" strokeWidth="2" />

      {/* Scarf accent for variant 3 */}
      {v === 3 && (
        <path d="M14 31h20v5H28v5h-5v-5h-9z" fill="#fb7185" stroke="#101828" strokeWidth="1.6" />
      )}

      {/* Head */}
      <rect x="12" y="10" width="24" height="21" rx="7" fill={skin} stroke="#101828" strokeWidth="2" />

      {/* Hair / headwear by variant */}
      {v === 0 && (
        /* Cozy ribbed beanie */
        <>
          <path d="M11 16c0-7 6-11 13-11s13 4 13 11z" fill="#ea580c" stroke="#101828" strokeWidth="2" />
          <rect x="10" y="14" width="28" height="4.5" rx="2" fill="#fb923c" stroke="#101828" strokeWidth="1.8" />
          <circle cx="24" cy="4.5" r="3" fill="#fde68a" stroke="#101828" strokeWidth="1.6" />
        </>
      )}
      {v === 1 && (
        /* Bob hair + round glasses */
        <>
          <path d="M11 18c0-7 5-12 13-12s13 5 13 12v6h-4v-6c-3 2-15 2-18 0v6h-4z" fill={hair} stroke="#101828" strokeWidth="1.8" />
        </>
      )}
      {v === 2 && (
        /* Artist beret */
        <>
          <ellipse cx="25" cy="10" rx="14" ry="5.5" fill="#14b8a6" stroke="#101828" strokeWidth="2" />
          <rect x="23" y="3" width="3" height="3.5" rx="1" fill="#0f766e" />
        </>
      )}
      {v === 3 && (
        /* Short spiky hair */
        <path d="M12 15l3-7 5 3 4-5 4 5 5-3 3 7z" fill={hair} stroke="#101828" strokeWidth="1.8" />
      )}
      {v === 4 && (
        /* Dusk headphones */
        <>
          <path d="M11 19a13 13 0 0 1 26 0" fill="none" stroke="#f5b731" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="8.5" y="16" width="4.5" height="9" rx="2" fill="#f5b731" stroke="#101828" strokeWidth="1.6" />
          <rect x="35" y="16" width="4.5" height="9" rx="2" fill="#f5b731" stroke="#101828" strokeWidth="1.6" />
          <path d="M14 14c3-4 17-4 20 0v3H14z" fill={hair} />
        </>
      )}

      {/* Eyes & mouth based on mood */}
      {mood === 'happy' ? (
        <>
          <path d="M17 21c1-2 3-2 4 0M27 21c1-2 3-2 4 0" fill="none" stroke="#101828" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 25c2 2.8 6 2.8 8 0" fill="none" stroke="#101828" strokeWidth="2" strokeLinecap="round" />
          <circle cx="15.5" cy="24" r="2" fill="#fb7185" opacity=".55" />
          <circle cx="32.5" cy="24" r="2" fill="#fb7185" opacity=".55" />
        </>
      ) : mood === 'frown' ? (
        <>
          <path d="M17 19l4 2M31 19l-4 2" stroke="#101828" strokeWidth="2" strokeLinecap="round" />
          <circle cx="19" cy="22" r="1.7" fill="#101828" />
          <circle cx="29" cy="22" r="1.7" fill="#101828" />
          <path d="M20 27c2-2 6-2 8 0" fill="none" stroke="#be123c" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : mood === 'urgent' ? (
        <>
          <circle cx="19" cy="21" r="2.2" fill="#101828" />
          <circle cx="29" cy="21" r="2.2" fill="#101828" />
          <circle cx="19.6" cy="20.4" r=".7" fill="#fff" />
          <circle cx="29.6" cy="20.4" r=".7" fill="#fff" />
          <ellipse cx="24" cy="26.5" rx="2.5" ry="2" fill="#101828" />
          {/* Sweat drop */}
          <path d="M35 16c2 2.5 2 5 0 5s-2-2.5 0-5z" fill="#38bdf8" />
        </>
      ) : (
        <>
          <circle cx="19" cy="21" r="1.9" fill="#101828" />
          <circle cx="29" cy="21" r="1.9" fill="#101828" />
          <circle cx="19.6" cy="20.3" r=".6" fill="#fff" />
          <circle cx="29.6" cy="20.3" r=".6" fill="#fff" />
          <path d="M21 25.5c1.5 1.3 4.5 1.3 6 0" fill="none" stroke="#101828" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}

      {/* Glasses overlay for variant 1 */}
      {v === 1 && (
        <g fill="none" stroke="#f5b731" strokeWidth="1.6">
          <circle cx="19" cy="21" r="3.6" />
          <circle cx="29" cy="21" r="3.6" />
          <line x1="22.6" y1="21" x2="25.4" y2="21" />
        </g>
      )}
    </svg>
  )
}

/** Cozy takeaway coffee cup (used for flying cup + cup button icon). */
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
        stroke={golden ? '#fef08a' : '#fde68a'}
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity=".85"
      />
      {/* Cup body */}
      <path
        d="M8 14h20l-2.5 22a2.5 2.5 0 0 1-2.5 2H13a2.5 2.5 0 0 1-2.5-2z"
        fill={golden ? '#fef08a' : '#fff7ed'}
        stroke="#1e293b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Kraft / golden sleeve */}
      <path
        d="M9.1 20h17.8l-1 9.5H10.1z"
        fill={golden ? '#f59e0b' : '#d97706'}
        stroke="#1e293b"
        strokeWidth="1.5"
      />
      {/* Coffee bean / star emblem */}
      <circle cx="18" cy="24.8" r="2.7" fill={golden ? '#fef9c3' : '#78350f'} />
      {/* Lid */}
      <rect x="6" y="10.5" width="24" height="4" rx="2" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.8" />
      <path d="M10 10.5l1.5-3h13l1.5 3z" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

/** Dusk café backdrop: twilight window skyline, awning, 3 hanging amber Edison lamps. */
export function CafeBackdrop() {
  return (
    <svg
      className="gm-cafe-bg-svg"
      viewBox="0 0 360 320"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="cafeSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f1c31" />
          <stop offset="52%" stopColor="#1b2e4b" />
          <stop offset="100%" stopColor="#261f29" />
        </linearGradient>
        <radialGradient id="lampGlow" cx="50%" cy="20%" r="75%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity=".36" />
          <stop offset="65%" stopColor="#f59e0b" stopOpacity=".08" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="360" height="320" fill="url(#cafeSky)" />

      {/* Dusk skyline through back window */}
      <rect x="18" y="24" width="324" height="62" rx="8" fill="#13243e" stroke="#2d4567" strokeWidth="1.5" />
      {/* Silhouetted rooftops & warm lit windows */}
      <path d="M24 86V52h28v34M60 86V42h34v44M104 86V58h24v28M146 86V38h38v48M200 86V50h30v36M244 86V44h36v42M292 86V56h42v30" fill="#0c1729" />
      <g fill="#fbbf24" opacity=".65">
        <rect x="32" y="60" width="5" height="6" rx="1" />
        <rect x="70" y="50" width="5" height="6" rx="1" />
        <rect x="80" y="50" width="5" height="6" rx="1" />
        <rect x="158" y="48" width="5" height="6" rx="1" />
        <rect x="169" y="58" width="5" height="6" rx="1" />
        <rect x="212" y="58" width="5" height="6" rx="1" />
        <rect x="256" y="52" width="5" height="6" rx="1" />
        <rect x="304" y="64" width="5" height="6" rx="1" />
      </g>

      {/* Cozy striped café awning top */}
      <g>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <path
            key={i}
            d={`M${i * 40} 0h40v18c0 5-9 8-20 8s-20-3-20-8z`}
            fill={i % 2 === 0 ? '#7c2d12' : '#c2410c'}
            opacity=".85"
          />
        ))}
      </g>

      {/* Floor planks & 3 lane runners */}
      <rect x="0" y="92" width="360" height="228" fill="#211b24" />
      <line x1="120" y1="92" x2="120" y2="320" stroke="#f5b731" strokeOpacity=".16" strokeDasharray="6 6" strokeWidth="1.5" />
      <line x1="240" y1="92" x2="240" y2="320" stroke="#f5b731" strokeOpacity=".16" strokeDasharray="6 6" strokeWidth="1.5" />

      {/* 3 hanging amber Edison lamps centered on the 3 lanes */}
      {[60, 180, 300].map(x => (
        <g key={x}>
          <ellipse cx={x} cy="110" rx="58" ry="86" fill="url(#lampGlow)" />
          <line x1={x} y1="0" x2={x} y2="32" stroke="#0f172a" strokeWidth="2" />
          <path d={`M${x - 10} 32h20l-4-6h-12z`} fill="#334155" />
          <circle cx={x} cy="36" r="5" fill="#fde68a" />
          <circle cx={x} cy="36" r="2.5" fill="#ffffff" />
        </g>
      ))}
    </svg>
  )
}

/** Night harbor backdrop: starry twilight sky, moon, wooden pier, glowing lanterns, layered sea. */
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
        <linearGradient id="harborSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091324" />
          <stop offset="55%" stopColor="#142744" />
          <stop offset="100%" stopColor="#1c395e" />
        </linearGradient>
        <linearGradient id="harborSea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f2947" />
          <stop offset="48%" stopColor="#0b2038" />
          <stop offset="100%" stopColor="#071527" />
        </linearGradient>
        <radialGradient id="lanternAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity=".65" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity=".18" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moonAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef9c3" stopOpacity=".38" />
          <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky */}
      <rect width="360" height="145" fill="url(#harborSky)" />

      {/* Subtle dusk stars */}
      <g fill="#fef9c3">
        <circle cx="46" cy="24" r="1.2" opacity=".8" />
        <circle cx="110" cy="18" r="1.4" opacity=".65" />
        <circle cx="152" cy="36" r="1" opacity=".7" />
        <circle cx="218" cy="22" r="1.3" opacity=".85" />
        <circle cx="255" cy="44" r="1" opacity=".55" />
        <circle cx="332" cy="28" r="1.5" opacity=".8" />
        <circle cx="188" cy="14" r="1" opacity=".6" />
      </g>

      {/* Crescent moon */}
      <circle cx="298" cy="40" r="34" fill="url(#moonAura)" />
      <path d="M304 25a15 15 0 1 0 10 25 12 12 0 1 1-10-25z" fill="#fef3c7" />

      {/* Distant harbor headland & lighthouse */}
      <path d="M180 132c30-16 68-14 102-8 28 5 52-4 78 2v12H180z" fill="#0d1d34" />
      <rect x="318" y="102" width="7" height="24" fill="#1e293b" />
      <circle cx="321.5" cy="101" r="3" fill="#fde68a" />
      <g fill="#fbbf24" opacity=".55">
        <rect x="224" y="122" width="3" height="3" />
        <rect x="236" y="124" width="3" height="3" />
        <rect x="260" y="123" width="3" height="3" />
      </g>

      {/* Deep sea */}
      <rect x="0" y="132" width="360" height="188" fill="url(#harborSea)" />

      {/* Moon shimmer reflections on water */}
      <g fill="#fef3c7" opacity=".18">
        <rect x="278" y="146" width="40" height="2.5" rx="1.2" />
        <rect x="285" y="158" width="28" height="2" rx="1" />
        <rect x="290" y="170" width="18" height="2" rx="1" />
      </g>

      {/* Gentle layered wave lines */}
      <g className="gm-wave-layer" fill="none" stroke="#7dd3fc" strokeOpacity=".16" strokeWidth="1.8" strokeLinecap="round">
        <path d="M-10 162q24-6 48 0t48 0 48 0 48 0 48 0 48 0 48 0 48 0" />
        <path d="M-20 206q28-6 56 0t56 0 56 0 56 0 56 0 56 0 56 0" strokeOpacity=".12" />
        <path d="M-15 256q26-5 52 0t52 0 52 0 52 0 52 0 52 0 52 0" strokeOpacity=".14" />
        <path d="M-10 296q30-5 60 0t60 0 60 0 60 0 60 0 60 0" strokeOpacity=".1" />
      </g>

      {/* Wooden pier on the left */}
      <g>
        {/* Pier pilings */}
        <rect x="22" y="118" width="12" height="58" rx="2" fill="#3b2619" stroke="#1e120b" strokeWidth="1.6" />
        <rect x="78" y="118" width="12" height="54" rx="2" fill="#3b2619" stroke="#1e120b" strokeWidth="1.6" />
        <rect x="128" y="118" width="11" height="48" rx="2" fill="#3b2619" stroke="#1e120b" strokeWidth="1.6" />
        {/* Pier deck planks */}
        <rect x="0" y="110" width="150" height="14" rx="3" fill="#6b442a" stroke="#29180d" strokeWidth="1.8" />
        <line x1="0" y1="117" x2="150" y2="117" stroke="#4a2e1c" strokeWidth="1.5" />
        {/* Pier lantern post */}
        <rect x="16" y="42" width="7" height="72" rx="2" fill="#4a2e1c" stroke="#1e120b" strokeWidth="1.5" />
        <path d="M22 46h24" stroke="#4a2e1c" strokeWidth="4" strokeLinecap="round" />
        {/* Hanging lantern with sway */}
        <g className="gm-lantern-sway" style={{ transformOrigin: '44px 46px' }}>
          <circle cx="44" cy="64" r="28" fill="url(#lanternAura)" />
          <line x1="44" y1="46" x2="44" y2="54" stroke="#1e293b" strokeWidth="1.8" />
          <rect x="37" y="54" width="14" height="18" rx="4" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
          <rect x="36" y="52" width="16" height="3.5" rx="1.5" fill="#334155" />
          <rect x="36" y="71" width="16" height="3.5" rx="1.5" fill="#334155" />
          <circle cx="44" cy="63" r="4" fill="#fbbf24" />
        </g>
        {/* Warm reflection of pier lantern in the water */}
        <ellipse cx="44" cy="148" rx="18" ry="5" fill="#fbbf24" opacity=".18" />
      </g>

      {/* Cún in a yellow raincoat holding fishing rod */}
      <g>
        {/* Yellow raincoat body */}
        <path
          d="M84 86c0-8 7-13 18-13s18 5 18 13l4 24H80z"
          fill="#facc15"
          stroke="#854d0e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Raincoat collar & buttons */}
        <path d="M92 80l10 7 10-7" fill="none" stroke="#a16207" strokeWidth="2" strokeLinecap="round" />
        <circle cx="102" cy="92" r="1.7" fill="#854d0e" />
        <circle cx="102" cy="99" r="1.7" fill="#854d0e" />
        {/* Boots */}
        <rect x="88" y="108" width="9" height="6" rx="2.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1.4" />
        <rect x="106" y="108" width="9" height="6" rx="2.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1.4" />
        {/* Yellow hood rim behind Cún's head + Cún mascot locked dead-center in hood */}
        <circle cx="102" cy="65" r="18" fill="#eab308" stroke="#854d0e" strokeWidth="2" />
        <image href={mascotSrc('dog')} x="87" y="50" width="30" height="30" />
        {/* Fishing rod */}
        <path
          d={`M114 96 Q 152 72 ${rodTip.x} ${rodTip.y}`}
          fill="none"
          stroke="#d97706"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Cún sleeve arm holding rod */}
        <rect x="108" y="88" width="12" height="7" rx="3.5" fill="#fde047" stroke="#854d0e" strokeWidth="1.6" />
      </g>

      {/* Dynamic fishing line */}
      {castState !== 'snapped' ? (
        <path
          d={`M${rodTip.x} ${rodTip.y} Q${midX} ${midY} ${lineEnd.x} ${lineEnd.y}`}
          fill="none"
          stroke={castState === 'golden' ? '#fde047' : '#e2e8f0'}
          strokeWidth={castState === 'golden' ? 2.2 : 1.4}
          strokeDasharray={castState === 'idle' ? '3 3' : undefined}
          opacity={castState === 'idle' ? 0.65 : 0.95}
        />
      ) : (
        <g stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round">
          <path d={`M${rodTip.x} ${rodTip.y} Q${rodTip.x + 14} ${rodTip.y + 24} ${rodTip.x + 26} ${rodTip.y + 38}`} fill="none" />
          <path d={`M${rodTip.x + 22} ${rodTip.y + 42}l8 5M${rodTip.x + 30} ${rodTip.y + 42}l-8 5`} />
        </g>
      )}
    </svg>
  )
}

/** Glowing drifting glass bottle in the harbor water. */
export function BottleSprite({
  glow = 'amber',
}: {
  glow?: 'amber' | 'aqua' | 'golden'
}) {
  const core = glow === 'golden' ? '#fde047' : glow === 'aqua' ? '#5eead4' : '#fbbf24'
  const halo = glow === 'golden' ? '#fef08a' : glow === 'aqua' ? '#99f6e4' : '#fde68a'
  return (
    <svg viewBox="0 0 36 42" width="30" height="35" aria-hidden>
      <circle cx="18" cy="25" r="14" fill={halo} opacity=".28" />
      {/* Cork */}
      <rect x="14.5" y="4" width="7" height="5" rx="1.5" fill="#b45309" stroke="#1e293b" strokeWidth="1.5" />
      {/* Neck */}
      <rect x="14" y="8.5" width="8" height="6" rx="1" fill="#e0f2fe" fillOpacity=".45" stroke="#bae6fd" strokeWidth="1.4" />
      {/* Glass body */}
      <path
        d="M14 14.5c-4 1.5-6 4.5-6 9.5v8a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5v-8c0-5-2-8-6-9.5z"
        fill="#0f2947"
        fillOpacity=".65"
        stroke="#bae6fd"
        strokeWidth="1.6"
      />
      {/* Glowing firefly / rolled lantern message inside */}
      <circle cx="18" cy="25" r="5.5" fill={core} />
      <circle cx="18" cy="25" r="2.6" fill="#ffffff" />
      {/* Glass specular highlight */}
      <path d="M12 20v9" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
    </svg>
  )
}

/** Golden lantern-fish reward on voice Golden Catch. */
export function GoldenFishSprite() {
  return (
    <svg viewBox="0 0 64 44" width="56" height="38" aria-hidden>
      <defs>
        <linearGradient id="goldFish" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* Tail fin */}
      <path d="M14 22L3 12l3 10-3 10z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Top fin */}
      <path d="M26 11c5-7 13-7 17 0" fill="#fde047" stroke="#78350f" strokeWidth="1.8" />
      {/* Body */}
      <ellipse cx="35" cy="22" rx="20" ry="12" fill="url(#goldFish)" stroke="#78350f" strokeWidth="2" />
      {/* Shimmer scales */}
      <path d="M28 19a4 4 0 0 1 0 6M35 18a4 4 0 0 1 0 8" fill="none" stroke="#fef9c3" strokeWidth="1.6" strokeLinecap="round" />
      {/* Eye */}
      <circle cx="46" cy="19.5" r="2.6" fill="#1e293b" />
      <circle cx="46.8" cy="18.7" r=".9" fill="#ffffff" />
      {/* Sparkles */}
      <path d="M57 8l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#fef08a" />
      <path d="M10 6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#fef08a" />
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

/** Mini preview banner for the Café card on the Picker screen. */
export function CafePickerArt() {
  return (
    <div className="gm-picker-art gm-picker-art-cafe" aria-hidden>
      <svg viewBox="0 0 360 104" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="pkCafe" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#122138" />
            <stop offset="100%" stopColor="#261d26" />
          </linearGradient>
        </defs>
        <rect width="360" height="104" fill="url(#pkCafe)" />
        {/* Dusk window silhouettes */}
        <rect x="20" y="22" width="320" height="50" rx="6" fill="#0d192b" opacity=".7" />
        <g fill="#fbbf24" opacity=".55">
          <rect x="38" y="34" width="6" height="7" rx="1" />
          <rect x="48" y="34" width="6" height="7" rx="1" />
          <rect x="132" y="30" width="6" height="7" rx="1" />
          <rect x="218" y="36" width="6" height="7" rx="1" />
          <rect x="272" y="32" width="6" height="7" rx="1" />
        </g>
        {/* Cozy striped awning */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <path key={i} d={`M${i * 40} 0h40v14c0 4-9 6-20 6s-20-2-20-6z`} fill={i % 2 === 0 ? '#9a3412' : '#ea580c'} />
        ))}
        {/* Hanging amber bulbs */}
        {[72, 180, 288].map(x => (
          <g key={x}>
            <line x1={x} y1="16" x2={x} y2="33" stroke="#0f172a" strokeWidth="1.8" />
            <circle cx={x} cy="36" r="20" fill="#fbbf24" opacity=".2" />
            <circle cx={x} cy="36" r="4.5" fill="#fde68a" />
          </g>
        ))}
        {/* Wooden counter */}
        <rect x="0" y="76" width="360" height="28" fill="#6b4226" />
        <rect x="0" y="74" width="360" height="5" fill="#a86d42" />
        {/* Steaming cups on counter */}
        <g transform="translate(46, 56)">
          <rect x="0" y="4" width="16" height="17" rx="2.5" fill="#fff7ed" stroke="#1e293b" strokeWidth="1.6" />
          <rect x="1" y="9" width="14" height="6" fill="#f59e0b" />
          <rect x="-2" y="2" width="20" height="3.5" rx="1.5" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
        </g>
        <g transform="translate(170, 56)">
          <rect x="0" y="4" width="16" height="17" rx="2.5" fill="#fff7ed" stroke="#1e293b" strokeWidth="1.6" />
          <rect x="1" y="9" width="14" height="6" fill="#d97706" />
          <rect x="-2" y="2" width="20" height="3.5" rx="1.5" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.4" />
        </g>
        {/* Mướp barista behind counter */}
        <image href={mascotSrc('cat-happy')} x="278" y="34" width="48" height="48" />
      </svg>
    </div>
  )
}

/** Mini preview banner for the Harbor card on the Picker screen. */
export function HarborPickerArt() {
  return (
    <div className="gm-picker-art gm-picker-art-harbor" aria-hidden>
      <svg viewBox="0 0 360 104" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="pkHarbor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#091529" />
            <stop offset="52%" stopColor="#163154" />
            <stop offset="100%" stopColor="#081a2f" />
          </linearGradient>
        </defs>
        <rect width="360" height="104" fill="url(#pkHarbor)" />
        {/* Moon & stars */}
        <circle cx="310" cy="24" r="18" fill="#fef9c3" opacity=".18" />
        <path d="M312 12a11 11 0 1 0 8 18 8.5 8.5 0 1 1-8-18z" fill="#fef3c7" />
        <circle cx="164" cy="18" r="1.4" fill="#fef9c3" opacity=".8" />
        <circle cx="222" cy="24" r="1.2" fill="#fef9c3" opacity=".7" />
        <circle cx="266" cy="14" r="1.4" fill="#fef9c3" opacity=".8" />
        {/* Pier & lantern */}
        <rect x="28" y="54" width="8" height="32" fill="#3b2619" />
        <rect x="96" y="54" width="8" height="30" fill="#3b2619" />
        <rect x="0" y="50" width="124" height="9" rx="2" fill="#6b442a" stroke="#29180d" strokeWidth="1.4" />
        <rect x="16" y="12" width="5" height="40" fill="#4a2e1c" />
        <line x1="18" y1="15" x2="36" y2="15" stroke="#4a2e1c" strokeWidth="3" strokeLinecap="round" />
        <circle cx="36" cy="28" r="16" fill="#fbbf24" opacity=".28" />
        <rect x="31" y="21" width="10" height="13" rx="2.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" />
        {/* Cún in yellow raincoat + fishing rod */}
        <path d="M62 38c0-5 5-8 12-8s12 3 12 8l3 13H59z" fill="#facc15" stroke="#854d0e" strokeWidth="1.6" />
        <circle cx="74" cy="24" r="13" fill="#eab308" stroke="#854d0e" strokeWidth="1.6" />
        <image href={mascotSrc('dog')} x="63" y="13" width="22" height="22" />
        <path d="M84 42 Q 112 24 140 20" fill="none" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M140 20 Q 158 46 176 72" fill="none" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="3 2" opacity=".75" />
        {/* Water waves */}
        <path d="M0 68q22-4 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0" fill="none" stroke="#7dd3fc" strokeOpacity=".24" strokeWidth="1.6" />
        <path d="M-12 88q24-4 48 0t48 0 48 0 48 0 48 0 48 0 48 0" fill="none" stroke="#7dd3fc" strokeOpacity=".15" strokeWidth="1.4" />
        {/* Glowing underwater bottles */}
        {[178, 246, 308].map((x, idx) => (
          <g key={x} transform={`translate(${x}, ${idx === 1 ? 74 : 82})`}>
            <circle r="13" fill={idx === 1 ? '#5eead4' : '#fbbf24'} opacity=".26" />
            <rect x="-5.5" y="-8" width="11" height="16" rx="4" fill="#0f2947" stroke="#bae6fd" strokeWidth="1.3" />
            <circle r="3.4" fill={idx === 1 ? '#5eead4' : '#fde047'} />
          </g>
        ))}
      </svg>
    </div>
  )
}
