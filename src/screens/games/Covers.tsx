export function CafeArt() {
  return (
    <svg viewBox="0 0 56 50" aria-hidden="true">
      {/* Bright pastel café backdrop */}
      <rect width="56" height="56" fill="#fff4cf" />
      {/* Striped warm awning */}
      <rect x="-2" y="-2" width="60" height="14" fill="#ffffff" stroke="#33261f" strokeWidth="1.6" />
      <rect x="0" y="0" width="8" height="11.2" fill="#f0795f" />
      <rect x="16" y="0" width="8" height="11.2" fill="#f0795f" /><rect x="32" y="0" width="8" height="11.2" fill="#f0795f" />
      <rect x="48" y="0" width="8" height="11.2" fill="#f0795f" />
      {/* Wooden counter */}
      <rect x="-2" y="42" width="60" height="18" fill="#e6b88a" stroke="#33261f" strokeWidth="1.6" />
      {/* Steaming coffee cup */}
      <rect x="17" y="24" width="18" height="18" rx="5" fill="#ffffff" stroke="#33261f" strokeWidth="2" />
      <path d="M35,28 C41,28 41,36 35,36" fill="none" stroke="#33261f" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="20" y="27" width="12" height="4" rx="2" fill="#d97742" />
      {/* Steam puffs */}
      <circle cx="23" cy="19" r="2.2" fill="#f6c744" />
      <circle cx="29" cy="17" r="2.2" fill="#f6c744" />
    </svg>
  )
}

export function HarborArt() {
  return (
    <svg viewBox="0 0 56 50" aria-hidden="true">
      {/* Sunny pastel harbor sky */}
      <rect width="56" height="56" fill="#cfeafb" />
      {/* Warm sun & lantern */}
      <circle cx="42" cy="14" r="6" fill="#f6c744" stroke="#33261f" strokeWidth="1.6" />
      <circle cx="15" cy="15" r="4" fill="#ffffff" />
      <circle cx="20" cy="16" r="3" fill="#ffffff" />
      {/* Bright blue waves */}
      <path d="M-2,33 Q13,28 28,33 T58,33 L58,58 L-2,58 Z" fill="#9fd3ec" stroke="#33261f" strokeWidth="1.6" />
      <path d="M-2,42 Q13,38 28,42 T58,42 L58,58 L-2,58 Z" fill="#5fb4df" />
      {/* Message bottle + golden fish */}
      <rect x="11" y="32" width="11" height="7" rx="3" fill="#fffaf0" stroke="#33261f" strokeWidth="1.6" transform="rotate(-12 16 35)" />
      <ellipse cx="37" cy="43" rx="7" ry="4.5" fill="#f6c744" stroke="#33261f" strokeWidth="1.6" />
      <polygon points="44,43 50,39 50,47" fill="#f08a24" stroke="#33261f" strokeWidth="1.4" />
      <circle cx="34.5" cy="42.5" r="1.2" fill="#33261f" />
    </svg>
  )
}

