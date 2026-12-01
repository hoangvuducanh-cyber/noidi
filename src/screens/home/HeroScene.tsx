import { useId } from 'react'
import { mascotSrc } from '../../core/Mascot'

export type HeroVariant = 'cafe' | 'airport' | 'bookshop' | 'market'

interface HeroSceneProps {
  variant?: HeroVariant
  className?: string
}

const STARS: ReadonlyArray<{ cx: number; cy: number; r: number; delay: string; bright?: boolean }> = [
  { cx: 34, cy: 26, r: 1.3, delay: '0s', bright: true },
  { cx: 78, cy: 18, r: 1.0, delay: '0.8s' },
  { cx: 124, cy: 34, r: 1.5, delay: '1.5s', bright: true },
  { cx: 162, cy: 20, r: 0.9, delay: '2.1s' },
  { cx: 206, cy: 38, r: 1.2, delay: '0.4s' },
  { cx: 254, cy: 19, r: 1.4, delay: '1.8s', bright: true },
  { cx: 312, cy: 30, r: 1.0, delay: '1.1s' },
  { cx: 356, cy: 22, r: 1.3, delay: '2.4s' },
  { cx: 52, cy: 52, r: 0.9, delay: '1.3s' },
  { cx: 184, cy: 54, r: 1.1, delay: '2.7s' },
  { cx: 288, cy: 50, r: 1.0, delay: '0.6s' },
]

const CAFE_STRING_LIGHTS: ReadonlyArray<{ x: number; y: number; delay: string }> = [
  { x: 126, y: 112, delay: '0s' },
  { x: 146, y: 121, delay: '0.5s' },
  { x: 168, y: 125, delay: '1.0s' },
  { x: 190, y: 122, delay: '1.5s' },
  { x: 211, y: 113, delay: '0.3s' },
  { x: 230, y: 100, delay: '0.9s' },
]

const MARKET_LANTERNS: ReadonlyArray<{ x: number; y: number; fill: string; delay: string }> = [
  { x: 64, y: 92, fill: '#f97360', delay: '0s' },
  { x: 108, y: 102, fill: '#fbbf24', delay: '0.7s' },
  { x: 152, y: 106, fill: '#f97360', delay: '1.4s' },
  { x: 196, y: 101, fill: '#fb923c', delay: '0.4s' },
  { x: 242, y: 92, fill: '#fbbf24', delay: '1.1s' },
  { x: 292, y: 86, fill: '#f97360', delay: '1.8s' },
  { x: 342, y: 94, fill: '#fbbf24', delay: '0.9s' },
]

const RAIN_DROPS: ReadonlyArray<{ x1: number; y1: number; len: number; opacity: number }> = [
  { x1: 28, y1: 18, len: 22, opacity: 0.22 },
  { x1: 66, y1: 42, len: 26, opacity: 0.18 },
  { x1: 98, y1: 12, len: 20, opacity: 0.24 },
  { x1: 136, y1: 56, len: 24, opacity: 0.18 },
  { x1: 174, y1: 26, len: 28, opacity: 0.22 },
  { x1: 210, y1: 64, len: 20, opacity: 0.16 },
  { x1: 248, y1: 22, len: 24, opacity: 0.20 },
  { x1: 296, y1: 48, len: 22, opacity: 0.18 },
  { x1: 338, y1: 16, len: 26, opacity: 0.22 },
  { x1: 372, y1: 54, len: 20, opacity: 0.16 },
  { x1: 48, y1: 112, len: 24, opacity: 0.18 },
  { x1: 118, y1: 128, len: 22, opacity: 0.16 },
  { x1: 188, y1: 118, len: 20, opacity: 0.16 },
]

export default function HeroScene({ variant = 'cafe', className = '' }: HeroSceneProps) {
  const uid = useId().replace(/:/g, '')
  const skyId = `hs-sky-${uid}`
  const hazeId = `hs-haze-${uid}`
  const lampGlowId = `hs-lamp-${uid}`
  const winGlowId = `hs-win-${uid}`
  const busMistId = `hs-mist-${uid}`
  const tableGlowId = `hs-tbl-${uid}`
  const moonMaskId = `hs-moon-${uid}`

  const horizonColor =
    variant === 'airport'
      ? '#4c6fa3'
      : variant === 'bookshop'
        ? '#35547a'
        : variant === 'market'
          ? '#8c4b47'
          : '#5c4b6e'

  return (
    <svg
      className={`hs-svg ${className}`.trim()}
      viewBox="0 0 390 220"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Deep Oxford navy twilight sky */}
        <linearGradient id={skyId} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor="var(--hero-a)" />
          <stop offset="62%" stopColor="var(--hero-b)" />
          <stop offset="100%" stopColor={horizonColor} />
        </linearGradient>

        {/* Warm dusk horizon haze */}
        <radialGradient id={hazeId} cx="58%" cy="76%" r="58%">
          <stop offset="0%" stopColor={variant === 'airport' ? '#7dd3fc' : '#f5b762'} stopOpacity="0.28" />
          <stop offset="55%" stopColor={variant === 'market' ? '#f97360' : '#c08497'} stopOpacity="0.14" />
          <stop offset="100%" stopColor="#16263b" stopOpacity="0" />
        </radialGradient>

        {/* Soft amber streetlamp halo */}
        <radialGradient id={lampGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.88" />
          <stop offset="32%" stopColor="#f5b731" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#f5b731" stopOpacity="0" />
        </radialGradient>

        {/* Warm café / shop window glow */}
        <radialGradient id={winGlowId} cx="50%" cy="46%" r="60%">
          <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.96" />
          <stop offset="58%" stopColor="#fbbf24" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#d97706" stopOpacity="0.55" />
        </radialGradient>

        {/* Soft twilight street mist */}
        <linearGradient id={busMistId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a4365" stopOpacity="0" />
          <stop offset="65%" stopColor="#1d2f48" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#132033" stopOpacity="0.86" />
        </linearGradient>

        {/* Table warm bounce light */}
        <radialGradient id={tableGlowId} cx="50%" cy="35%" r="58%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>

        {/* Crescent moon cutout */}
        <mask id={moonMaskId}>
          <rect x="0" y="0" width="390" height="220" fill="white" />
          <circle cx="305" cy="36" r="10.5" fill="black" />
        </mask>
      </defs>

      {/* 1. Sky + dusk glow */}
      <rect width="390" height="220" fill={`url(#${skyId})`} />
      <rect width="390" height="220" fill={`url(#${hazeId})`} />

      {/* 2. Stars + crescent moon */}
      <g>
        {STARS.map((s, idx) => (
          <circle
            key={idx}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill={s.bright ? '#fef3c7' : '#e2e8f0'}
            opacity={s.bright ? 0.9 : 0.62}
            className="hs-twinkle"
            style={{ animationDelay: s.delay }}
          />
        ))}
        {/* Soft moon aura */}
        <circle cx="298" cy="40" r="26" fill={`url(#${lampGlowId})`} opacity="0.45" />
        <circle
          cx="298"
          cy="40"
          r="11.5"
          fill="#fef3c7"
          mask={`url(#${moonMaskId})`}
          opacity="0.94"
        />
      </g>

      {/* 3. Distant city rooftops silhouette (layered depth) */}
      <g opacity="0.42" fill="#0d1a2c">
        <path d="M0,152 L0,118 L18,118 L18,108 L42,108 L42,126 L60,126 L60,96 L78,90 L96,96 L96,120 L122,120 L122,104 L148,104 L148,128 L178,128 L178,100 L206,100 L206,122 L240,122 L240,94 L274,94 L274,116 L316,116 L316,86 L348,86 L348,110 L390,110 L390,152 Z" />
      </g>
      <g opacity="0.68" fill="#13233a">
        <path d="M0,166 L0,126 L26,126 L26,116 L54,116 L54,132 L82,132 L82,110 L110,110 L110,136 L142,136 L142,118 L176,118 L176,138 L212,138 L212,106 L252,106 L252,128 L390,128 L390,166 Z" />
        {/* Tiny warm distant apartment windows */}
        <rect x="34" y="123" width="4" height="5" rx="1" fill="#fde68a" opacity="0.55" />
        <rect x="42" y="123" width="4" height="5" rx="1" fill="#fde68a" opacity="0.35" />
        <rect x="90" y="118" width="4" height="6" rx="1" fill="#fbbf24" opacity="0.5" />
        <rect x="98" y="127" width="4" height="6" rx="1" fill="#fde68a" opacity="0.4" />
        <rect x="150" y="125" width="4" height="5" rx="1" fill="#fde68a" opacity="0.45" />
        <rect x="160" y="125" width="4" height="5" rx="1" fill="#fbbf24" opacity="0.35" />
      </g>

      {/* 4. Variant-specific architectural middleground */}
      {variant === 'cafe' && (
        <g>
          {/* Misty coral double-decker bus in distance */}
          <g opacity="0.86">
            {/* Soft headlight cone */}
            <polygon points="104,158 134,150 134,167" fill="#fde68a" opacity="0.16" />
            <rect x="32" y="132" width="74" height="32" rx="6" fill="#d96459" opacity="0.82" />
            <rect x="32" y="146" width="74" height="2.5" fill="#f8d4a7" opacity="0.55" />
            {/* Upstairs warm windows */}
            <rect x="39" y="136" width="11" height="8" rx="2" fill="#fef3c7" opacity="0.72" />
            <rect x="54" y="136" width="11" height="8" rx="2" fill="#fde68a" opacity="0.65" />
            <rect x="69" y="136" width="11" height="8" rx="2" fill="#fef3c7" opacity="0.75" />
            <rect x="84" y="136" width="15" height="8" rx="2" fill="#fde68a" opacity="0.78" />
            {/* Downstairs warm windows */}
            <rect x="44" y="151" width="12" height="8" rx="2" fill="#fde68a" opacity="0.62" />
            <rect x="60" y="151" width="12" height="8" rx="2" fill="#fef3c7" opacity="0.68" />
            <rect x="76" y="151" width="14" height="8" rx="2" fill="#fde68a" opacity="0.62" />
            {/* Wheels */}
            <circle cx="48" cy="165" r="5" fill="#0f172a" />
            <circle cx="90" cy="165" r="5" fill="#0f172a" />
            {/* Headlight */}
            <circle cx="105" cy="158" r="2.2" fill="#fef3c7" />
          </g>

          {/* Soft mist layer over road */}
          <rect x="0" y="146" width="390" height="74" fill={`url(#${busMistId})`} />

          {/* Corner café building on the right */}
          <g>
            {/* Main facade */}
            <rect x="226" y="74" width="164" height="106" rx="4" fill="#1e2d44" />
            <rect x="226" y="72" width="164" height="6" rx="2" fill="#2c3f5c" />
            {/* Ambient window spill glow */}
            <ellipse cx="308" cy="144" rx="74" ry="42" fill={`url(#${lampGlowId})`} opacity="0.34" />
            {/* Warm amber café windows */}
            <rect x="238" y="114" width="52" height="50" rx="6" fill={`url(#${winGlowId})`} />
            <rect x="300" y="114" width="76" height="50" rx="6" fill={`url(#${winGlowId})`} />
            {/* Window mullions */}
            <line x1="264" y1="114" x2="264" y2="164" stroke="#3b2618" strokeOpacity="0.45" strokeWidth="2" />
            <line x1="238" y1="142" x2="290" y2="142" stroke="#3b2618" strokeOpacity="0.38" strokeWidth="1.5" />
            <line x1="338" y1="114" x2="338" y2="164" stroke="#3b2618" strokeOpacity="0.45" strokeWidth="2" />
            <line x1="300" y1="142" x2="376" y2="142" stroke="#3b2618" strokeOpacity="0.38" strokeWidth="1.5" />
            {/* Tiny interior pendant lamps */}
            <line x1="252" y1="114" x2="252" y2="124" stroke="#5c361a" strokeWidth="1.2" opacity="0.6" />
            <circle cx="252" cy="126" r="3.5" fill="#fffbeb" opacity="0.9" />
            <line x1="320" y1="114" x2="320" y2="123" stroke="#5c361a" strokeWidth="1.2" opacity="0.6" />
            <circle cx="320" cy="125" r="3.5" fill="#fffbeb" opacity="0.9" />
            <line x1="358" y1="114" x2="358" y2="125" stroke="#5c361a" strokeWidth="1.2" opacity="0.6" />
            <circle cx="358" cy="127" r="3.5" fill="#fffbeb" opacity="0.9" />
            {/* Upstairs small round café window */}
            <circle cx="342" cy="90" r="9" fill="#fde68a" opacity="0.58" />
            <circle cx="342" cy="90" r="9" fill="none" stroke="#182538" strokeWidth="2" />

            {/* Striped awning */}
            <path d="M222,114 L232,96 L390,96 L390,114 Z" fill="#f7e7ce" />
            <path d="M238,96 L254,96 L248,114 L232,114 Z" fill="#e06d5d" />
            <path d="M270,96 L286,96 L282,114 L266,114 Z" fill="#e06d5d" />
            <path d="M302,96 L318,96 L316,114 L300,114 Z" fill="#e06d5d" />
            <path d="M334,96 L350,96 L350,114 L334,114 Z" fill="#e06d5d" />
            <path d="M366,96 L382,96 L384,114 L368,114 Z" fill="#e06d5d" />
            {/* Scalloped awning trim */}
            <rect x="222" y="113" width="168" height="4" rx="2" fill="#c75447" opacity="0.88" />
          </g>

          {/* Vintage street lamp */}
          <g>
            <circle cx="116" cy="96" r="34" fill={`url(#${lampGlowId})`} opacity="0.8" />
            <rect x="114.5" y="102" width="3" height="72" rx="1.5" fill="#0f1c2e" />
            <rect x="111" y="168" width="10" height="6" rx="2" fill="#0f1c2e" />
            <path d="M110,102 L122,102 L120,92 L112,92 Z" fill="#fef3c7" opacity="0.95" />
            <path d="M109,92 L123,92 L116,86 Z" fill="#0f1c2e" />
          </g>

          {/* Curved string lights wire + glowing dots */}
          <path
            d="M118,105 Q172,140 232,99"
            fill="none"
            stroke="#e2e8f0"
            strokeOpacity="0.34"
            strokeWidth="1.1"
          />
          {CAFE_STRING_LIGHTS.map((pt, i) => (
            <g key={i} className="hs-twinkle" style={{ animationDelay: pt.delay }}>
              <circle cx={pt.x} cy={pt.y} r="6.5" fill={`url(#${lampGlowId})`} opacity="0.72" />
              <circle cx={pt.x} cy={pt.y} r="2.2" fill="#fef3c7" />
            </g>
          ))}
        </g>
      )}

      {variant === 'airport' && (
        <g>
          {/* Climbing airplane silhouette + contrail */}
          <path d="M40,86 Q104,72 162,52" stroke="#e2e8f0" strokeOpacity="0.22" strokeWidth="1.6" strokeDasharray="3 3" fill="none" />
          <g transform="translate(166 47) rotate(-18)">
            <path d="M-14,0 L12,0 L18,-2 L12,-4 L-6,-4 L-12,-10 L-16,-10 L-12,-4 L-18,-4 L-20,-7 L-22,-7 L-20,0 Z" fill="#e2e8f0" opacity="0.9" />
            <circle cx="14" cy="-2" r="1.8" fill="#fbbf24" className="hs-twinkle" />
          </g>

          {/* Control tower silhouette */}
          <g fill="#122136" opacity="0.88">
            <rect x="74" y="102" width="12" height="58" rx="2" />
            <path d="M64,102 L96,102 L92,90 L68,90 Z" />
            <rect x="69" y="93" width="22" height="5" rx="1.5" fill="#7dd3fc" opacity="0.7" />
            <line x1="80" y1="90" x2="80" y2="81" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="80" cy="80" r="2" fill="#fb7185" className="hs-twinkle" />
          </g>

          {/* Twilight runway perspective lights */}
          <path d="M0,164 L220,164 L166,184 L0,184 Z" fill="#0e1b2d" opacity="0.78" />
          {[28, 62, 98, 134, 170].map((x, idx) => (
            <g key={x} className="hs-twinkle" style={{ animationDelay: `${idx * 0.35}s` }}>
              <circle cx={x} cy={166 + idx * 1.4} r="5.5" fill={`url(#${lampGlowId})`} opacity="0.75" />
              <circle cx={x} cy={166 + idx * 1.4} r="1.8" fill={idx % 2 === 0 ? '#7dd3fc' : '#fde68a'} />
            </g>
          ))}

          {/* Glass airport terminal lounge on right */}
          <rect x="220" y="96" width="170" height="84" rx="6" fill="#1b2d47" />
          <path d="M216,98 Q305,78 390,98 L390,104 L216,104 Z" fill="#2c4569" />
          <rect x="234" y="112" width="62" height="52" rx="5" fill={`url(#${winGlowId})`} opacity="0.86" />
          <rect x="306" y="112" width="72" height="52" rx="5" fill={`url(#${winGlowId})`} opacity="0.82" />
          <line x1="265" y1="112" x2="265" y2="164" stroke="#1e3450" strokeOpacity="0.45" strokeWidth="2" />
          <line x1="342" y1="112" x2="342" y2="164" stroke="#1e3450" strokeOpacity="0.45" strokeWidth="2" />
          <rect x="0" y="156" width="390" height="64" fill={`url(#${busMistId})`} />
        </g>
      )}

      {variant === 'bookshop' && (
        <g>
          {/* Mist + wet sidewalk base */}
          <rect x="0" y="148" width="390" height="72" fill={`url(#${busMistId})`} />

          {/* Cozy bookshop facade on right */}
          <rect x="224" y="76" width="166" height="104" rx="4" fill="#182a3e" />
          <ellipse cx="308" cy="144" rx="76" ry="42" fill={`url(#${lampGlowId})`} opacity="0.32" />
          <rect x="238" y="114" width="138" height="52" rx="6" fill={`url(#${winGlowId})`} />
          {/* Bookshelves visible inside warm window */}
          <line x1="244" y1="130" x2="370" y2="130" stroke="#5c361a" strokeWidth="2" opacity="0.55" />
          <line x1="244" y1="146" x2="370" y2="146" stroke="#5c361a" strokeWidth="2" opacity="0.55" />
          <g opacity="0.65">
            <rect x="248" y="119" width="7" height="11" rx="1" fill="#be123c" />
            <rect x="256" y="121" width="6" height="9" rx="1" fill="#1d4ed8" />
            <rect x="264" y="118" width="8" height="12" rx="1" fill="#15803d" />
            <rect x="275" y="120" width="6" height="10" rx="1" fill="#9333ea" />
            <rect x="308" y="120" width="7" height="10" rx="1" fill="#c2410c" />
            <rect x="317" y="118" width="6" height="12" rx="1" fill="#0369a1" />
            <rect x="325" y="121" width="8" height="9" rx="1" fill="#be123c" />
            <rect x="252" y="135" width="8" height="11" rx="1" fill="#0f766e" />
            <rect x="262" y="136" width="6" height="10" rx="1" fill="#b45309" />
            <rect x="316" y="135" width="7" height="11" rx="1" fill="#7e22ce" />
            <rect x="326" y="137" width="8" height="9" rx="1" fill="#1d4ed8" />
          </g>
          {/* Window frame divider */}
          <line x1="298" y1="114" x2="298" y2="166" stroke="#2d2017" strokeOpacity="0.5" strokeWidth="2.5" />
          {/* Deep teal & cream awning */}
          <path d="M220,114 L230,96 L390,96 L390,114 Z" fill="#efe4cf" />
          <path d="M236,96 L254,96 L248,114 L230,114 Z" fill="#1e6073" />
          <path d="M272,96 L290,96 L286,114 L268,114 Z" fill="#1e6073" />
          <path d="M308,96 L326,96 L324,114 L306,114 Z" fill="#1e6073" />
          <path d="M344,96 L362,96 L362,114 L344,114 Z" fill="#1e6073" />
          <rect x="220" y="113" width="170" height="4" rx="2" fill="#154756" />

          {/* Street lamp + warm puddle reflection */}
          <circle cx="106" cy="98" r="32" fill={`url(#${lampGlowId})`} opacity="0.72" />
          <rect x="104.5" y="104" width="3" height="68" rx="1.5" fill="#0f1c2e" />
          <path d="M100,104 L112,104 L110,94 L102,94 Z" fill="#fef3c7" opacity="0.92" />
          <ellipse cx="106" cy="186" rx="24" ry="4" fill="#fde68a" opacity="0.16" />

          {/* Gentle diagonal twilight rain */}
          <g stroke="#cbd5e1" strokeWidth="1.1" strokeLinecap="round">
            {RAIN_DROPS.map((d, i) => (
              <line
                key={i}
                x1={d.x1}
                y1={d.y1}
                x2={d.x1 - 5}
                y2={d.y1 + d.len}
                opacity={d.opacity}
              />
            ))}
          </g>
        </g>
      )}

      {variant === 'market' && (
        <g>
          {/* Market stalls along the twilight lane */}
          <rect x="0" y="148" width="390" height="72" fill={`url(#${busMistId})`} />
          {/* Left stall */}
          <rect x="26" y="122" width="96" height="52" rx="4" fill="#1e2d44" />
          <rect x="34" y="132" width="80" height="32" rx="4" fill={`url(#${winGlowId})`} opacity="0.72" />
          <path d="M20,124 L32,108 L116,108 L128,124 Z" fill="#d96459" opacity="0.92" />
          {/* Right stall */}
          <rect x="224" y="114" width="154" height="62" rx="4" fill="#1f2e46" />
          <rect x="236" y="124" width="130" height="40" rx="5" fill={`url(#${winGlowId})`} opacity="0.88" />
          <path d="M216,116 L232,96 L384,96 L390,116 Z" fill="#e59a38" opacity="0.92" />

          {/* Lantern wire + glowing paper lanterns */}
          <path d="M24,84 Q188,122 374,84" fill="none" stroke="#e2e8f0" strokeOpacity="0.34" strokeWidth="1.2" />
          {MARKET_LANTERNS.map((l, i) => (
            <g key={i} className="hs-twinkle" style={{ animationDelay: l.delay }}>
              <circle cx={l.x} cy={l.y} r="16" fill={`url(#${lampGlowId})`} opacity="0.52" />
              <ellipse cx={l.x} cy={l.y} rx="6.5" ry="8" fill={l.fill} />
              <rect x={l.x - 3} y={l.y - 9} width="6" height="2" rx="1" fill="#3b2500" />
              <line x1={l.x} y1={l.y + 8} x2={l.x} y2={l.y + 12} stroke="#fde68a" strokeWidth="1" opacity="0.75" />
            </g>
          ))}
        </g>
      )}

      {/* 5. Sidewalk foreground + warm glow under table */}
      <rect x="0" y="176" width="390" height="44" fill="#121e30" opacity="0.92" />
      <line x1="0" y1="176" x2="390" y2="176" stroke="#fde68a" strokeOpacity="0.14" strokeWidth="1" />
      <ellipse cx="305" cy="186" rx="68" ry="22" fill={`url(#${tableGlowId})`} />

      {/* 6. Mướp (cat) & Cún (dog) sitting at the little café table with two coffee cups */}
      <g transform="translate(238 118)">
        {/* Chairs subtle silhouettes */}
        <rect x="10" y="42" width="24" height="32" rx="6" fill="#1b2c43" opacity="0.85" />
        <rect x="92" y="42" width="24" height="32" rx="6" fill="#1b2c43" opacity="0.85" />

        {/* Mướp (cat) on left side of table */}
        <image href={mascotSrc('cat')} x="8" y="16" width="42" height="42" />
        {/* Cún (dog) on right side of table */}
        <image href={mascotSrc('dog')} x="78" y="16" width="42" height="42" />

        {/* Bistro table */}
        <rect x="61" y="54" width="4.5" height="26" rx="2" fill="#0f172a" />
        <ellipse cx="63" cy="80" rx="18" ry="3.5" fill="#0f172a" opacity="0.85" />
        <ellipse cx="63" cy="54" rx="34" ry="8" fill="#d9a066" />
        <ellipse cx="63" cy="53" rx="32" ry="6.2" fill="#f3d5a5" />

        {/* Two warm coffee cups + delicate steam */}
        {/* Left cup */}
        <g transform="translate(46 42)">
          <path d="M1,0 Q3,-4 1,-8" fill="none" stroke="#fef3c7" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M5,-1 Q7,-5 5,-9" fill="none" stroke="#fef3c7" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
          <rect x="0" y="1" width="9" height="9" rx="2" fill="#ffffff" />
          <path d="M9,3 C12,3 12,8 9,8" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          <ellipse cx="4.5" cy="1.6" rx="3.8" ry="1.2" fill="#7c4a21" />
        </g>

        {/* Right cup */}
        <g transform="translate(69 42)">
          <path d="M2,0 Q4,-4 2,-8" fill="none" stroke="#fef3c7" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M6,-1 Q8,-5 6,-9" fill="none" stroke="#fef3c7" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
          <rect x="0" y="1" width="9" height="9" rx="2" fill="#fef3c7" />
          <path d="M9,3 C12,3 12,8 9,8" fill="none" stroke="#fef3c7" strokeWidth="1.5" />
          <ellipse cx="4.5" cy="1.6" rx="3.8" ry="1.2" fill="#7c4a21" />
        </g>
      </g>
    </svg>
  )
}
