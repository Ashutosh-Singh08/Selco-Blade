export default function BladeVisual({ type = 'band', className = '' }) {
  if (type === 'hardware') {
    return (
      <svg className={className} viewBox="0 0 520 360" role="img" aria-label="Technical blade hardware illustration">
        <defs>
          <linearGradient id="steel-h" x1="0" x2="1">
            <stop offset="0" stopColor="#9aa4ae"/><stop offset="0.25" stopColor="#f5f7f9"/><stop offset="0.5" stopColor="#8f9ba6"/><stop offset="0.75" stopColor="#eef2f5"/><stop offset="1" stopColor="#737f89"/>
          </linearGradient>
        </defs>
        <rect x="122" y="96" width="276" height="168" rx="22" fill="url(#steel-h)" transform="rotate(-11 260 180)"/>
        <rect x="150" y="120" width="220" height="116" rx="14" fill="#f7f8f9" transform="rotate(-11 260 180)"/>
        <circle cx="260" cy="180" r="38" fill="#dbe1e6" stroke="#74818c" strokeWidth="10"/>
        <circle cx="260" cy="180" r="12" fill="#f8fafb" stroke="#74818c" strokeWidth="6"/>
      </svg>
    );
  }

  if (type === 'edge') {
    return (
      <svg className={className} viewBox="0 0 520 360" role="img" aria-label="Industrial blade edge illustration">
        <defs>
          <linearGradient id="steel-e" x1="0" x2="1"><stop offset="0" stopColor="#6e7a85"/><stop offset="0.35" stopColor="#f4f7f9"/><stop offset="0.7" stopColor="#9ba6af"/><stop offset="1" stopColor="#525f6a"/></linearGradient>
        </defs>
        <path d="M58 224 444 102l18 50L76 274Z" fill="url(#steel-e)"/>
        <path d="M76 274 462 152l-13 25L94 295Z" fill="#d71920" opacity=".9"/>
        <path d="M64 239 445 119" stroke="#fff" strokeOpacity=".8" strokeWidth="2"/>
      </svg>
    );
  }

  if (type === 'loop') {
    return (
      <svg className={className} viewBox="0 0 520 360" role="img" aria-label="Endless bandknife loop illustration">
        <defs>
          <linearGradient id="steel-l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5f6d79"/><stop offset="0.25" stopColor="#eef2f5"/><stop offset="0.45" stopColor="#8b98a3"/><stop offset="0.72" stopColor="#ffffff"/><stop offset="1" stopColor="#6b7883"/></linearGradient>
        </defs>
        <ellipse cx="260" cy="180" rx="170" ry="92" fill="none" stroke="url(#steel-l)" strokeWidth="26" transform="rotate(-13 260 180)"/>
        <ellipse cx="260" cy="180" rx="170" ry="92" fill="none" stroke="#16283b" strokeOpacity=".2" strokeWidth="2" transform="rotate(-13 260 180)"/>
        <path d="M112 208c84-54 224-84 298-69" fill="none" stroke="#d71920" strokeWidth="3" strokeDasharray="7 8" opacity=".75"/>
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 520 360" role="img" aria-label="Bandknife blade illustration">
      <defs>
        <linearGradient id="steel-b" x1="0" x2="1"><stop offset="0" stopColor="#687581"/><stop offset="0.2" stopColor="#f4f7f9"/><stop offset="0.45" stopColor="#919da7"/><stop offset="0.72" stopColor="#f9fbfc"/><stop offset="1" stopColor="#66727d"/></linearGradient>
        <filter id="shadow-b"><feDropShadow dx="0" dy="10" stdDeviation="9" floodOpacity=".18"/></filter>
      </defs>
      <g filter="url(#shadow-b)" transform="rotate(-8 260 180)">
        <path d="M48 176h424l-15 52H62Z" fill="url(#steel-b)"/>
        <path d="M61 228h396" stroke="#172433" strokeWidth="3" opacity=".65"/>
        <path d="M61 228h396" stroke="#d71920" strokeWidth="2" transform="translate(0 5)"/>
      </g>
      <g fill="#0b5b9d" opacity=".11"><circle cx="96" cy="78" r="5"/><circle cx="421" cy="94" r="3"/><circle cx="438" cy="276" r="7"/></g>
    </svg>
  );
}
