// Real in-game renders for the open locations; illustrated SVGs for the ones still to come
const PHOTOS = { village: '/thumbs/village.jpg', island: '/thumbs/island.jpg', town: '/thumbs/town.jpg', night: '/thumbs/night.jpg', mini: '/thumbs/mini.jpg', miami: '/thumbs/miami.jpg' }

export default function LocationArt({ kind }) {
  if (PHOTOS[kind]) return <img className={`loc-art loc-photo art-${kind}`} src={PHOTOS[kind]} alt="" loading="lazy" decoding="async" />
  return (
    <svg className={`loc-art art-${kind}`} viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {kind === 'village' && (
        <>
          <defs>
            <linearGradient id="sky-v" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd3a1" />
              <stop offset="1" stopColor="#f6a6b2" />
            </linearGradient>
          </defs>
          <rect width="400" height="240" fill="url(#sky-v)" />
          <path d="M0 150 Q100 110 200 140 T400 130 V240 H0Z" fill="#7bbf5c" />
          <path d="M0 190 Q120 160 230 185 T400 175 V240 H0Z" fill="#5fae4f" />
          <path d="M-10 230 C100 170 260 250 410 180" stroke="#5b5566" strokeWidth="22" fill="none" />
          <path d="M-10 230 C100 170 260 250 410 180" stroke="#fff3c4" strokeWidth="2" strokeDasharray="10 10" fill="none" />
          <ellipse cx="300" cy="160" rx="55" ry="12" fill="#5ec4e0" />
          {[
            [60, 140, '#ff7a2f'],
            [110, 128, '#e3b934'],
            [170, 146, '#c9332c'],
            [350, 132, '#ff7fa8'],
            [235, 128, '#6cbf4a'],
          ].map(([x, y, c], i) => (
            <g key={i}>
              <rect x={x - 3} y={y} width="6" height="22" fill="#7a5468" />
              <circle cx={x} cy={y - 6} r="20" fill={c} />
              <circle cx={x - 12} cy={y + 2} r="12" fill={c} />
              <circle cx={x + 12} cy={y} r="13" fill={c} />
            </g>
          ))}
          <rect x="130" y="155" width="34" height="24" fill="#fffaf0" />
          <path d="M126 157 L147 138 L168 157Z" fill="#e2595f" />
        </>
      )}
      {kind === 'island' && (
        <>
          <rect width="400" height="240" fill="#38b3e6" />
          <path d="M40 150 C60 70 200 40 330 70 C390 85 395 160 330 185 C230 220 70 215 40 150Z" fill="#e7c896" />
          <path d="M52 146 C70 78 200 52 326 80 C380 94 382 156 324 176 C230 208 78 204 52 146Z" fill="#6faa45" />
          <path
            d="M110 140 C120 100 170 92 220 96 C270 100 300 118 290 140 C280 160 240 150 220 160 C190 172 150 170 130 160 C116 154 108 150 110 140Z"
            fill="none"
            stroke="#45424d"
            strokeWidth="9"
          />
          <path
            d="M110 140 C120 100 170 92 220 96 C270 100 300 118 290 140 C280 160 240 150 220 160 C190 172 150 170 130 160 C116 154 108 150 110 140Z"
            fill="none"
            stroke="#4fae84"
            strokeWidth="2"
            strokeDasharray="1 0"
            opacity="0.5"
          />
          {[[80, 120], [95, 160], [160, 75], [250, 78], [310, 100], [300, 165], [200, 190], [175, 128]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="9" fill={i % 4 === 0 ? '#f0a35e' : '#3f8f3a'} />
          ))}
          <ellipse cx="205" cy="128" rx="14" ry="8" fill="#5fc4c0" />
          <circle cx="350" cy="40" r="10" fill="#e2453f" />
          <path d="M346 49 L354 49 L352 56 L348 56Z" fill="#8a5a3c" />
        </>
      )}
      {kind === 'town' && (
        <>
          <rect width="400" height="240" fill="#a9d8f0" />
          {[[0, 70, 46, '#c97b63'], [40, 40, 38, '#9fb4c7'], [74, 90, 40, '#e8d5b7'], [110, 30, 34, '#b8a1c9'], [290, 50, 40, '#d9a066'], [326, 20, 44, '#8fa98f'], [366, 70, 40, '#e3ddd3']].map(([x, y, w, c], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={240 - y} fill={c} />
              {Array.from({ length: 6 }, (_, k) => (
                <rect key={k} x={x + 6 + (k % 2) * (w / 2 - 2)} y={y + 10 + Math.floor(k / 2) * 18} width={w / 2 - 10} height={9} fill={k % 3 ? '#2c3e57' : '#ffe7a3'} />
              ))}
            </g>
          ))}
          <ellipse cx="200" cy="180" rx="160" ry="56" fill="#6fae45" />
          <ellipse cx="200" cy="180" rx="130" ry="40" fill="none" stroke="#3f3c47" strokeWidth="11" />
          <path d="M150 175 C170 160 200 200 230 172 C250 160 240 190 270 182" fill="none" stroke="#3f3c47" strokeWidth="8" />
          <rect x="140" y="128" width="120" height="12" fill="#3d7bd9" />
        </>
      )}
      {kind === 'night' && (
        <>
          <rect width="400" height="240" fill="#060a17" />
          {[[10, 60, 40], [56, 20, 46], [108, 80, 36], [150, 40, 50], [210, 70, 40], [256, 10, 52], [314, 50, 40], [358, 90, 42]].map(([x, y, w], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={240 - y} fill="#141a2e" />
              {Array.from({ length: 10 }, (_, k) => (
                <rect key={k} x={x + 5 + (k % 3) * (w / 3 - 1)} y={y + 8 + Math.floor(k / 3) * 16} width={w / 3 - 8} height={6} fill={(i + k) % 3 ? '#ffd27a' : '#2a3350'} />
              ))}
            </g>
          ))}
          <rect x="0" y="190" width="400" height="50" fill="#1c1d24" />
          <rect x="0" y="206" width="400" height="3" fill="#ff2e88" />
          <rect x="60" y="150" width="60" height="12" fill="#00e5ff" />
          <rect x="250" y="130" width="70" height="12" fill="#ff2e88" />
        </>
      )}
      {kind === 'city' && (
        <>
          <rect width="400" height="240" fill="#140b26" />
          {[20, 70, 110, 170, 230, 280, 330].map((x, i) => (
            <rect key={i} x={x} y={60 + ((i * 37) % 70)} width="44" height="200" fill="#241540" stroke="#8b5cf6" strokeOpacity="0.5" />
          ))}
          <rect x="0" y="200" width="400" height="40" fill="#0b0710" />
          <path d="M0 215 H400" stroke="#ff2e4d" strokeWidth="2" />
        </>
      )}
      {kind === 'canyon' && (
        <>
          <rect width="400" height="240" fill="#ffb27a" />
          <path d="M0 240 V120 L60 90 L90 130 L140 80 L170 120 V240Z" fill="#c4502f" />
          <path d="M240 240 V100 L280 70 L330 110 L360 80 L400 110 V240Z" fill="#a83e27" />
          <path d="M150 240 C190 200 220 200 260 240" fill="#e08a50" />
        </>
      )}
      {kind === 'snow' && (
        <>
          <rect width="400" height="240" fill="#cfe3f5" />
          <path d="M0 240 L110 70 L190 170 L260 90 L400 240Z" fill="#8ea7c4" />
          <path d="M110 70 L135 110 L90 102Z M260 90 L285 125 L240 120Z" fill="#fff" />
          <path d="M0 240 C120 190 260 220 400 200 V240Z" fill="#fff" />
        </>
      )}
    </svg>
  )
}
