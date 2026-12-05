interface MatulosLogoProps {
  size?: 'sm' | 'lg';
}

/**
 * Playful mascot emblem for Família Matulos:
 * a gift-wrapped Santa character with quirky round glasses, tilted hat, and cheeky grin.
 */
export function MatulosLogo({ size = 'lg' }: MatulosLogoProps) {
  const isLarge = size === 'lg';
  const width = isLarge ? 168 : 88;
  const height = isLarge ? 168 : 88;

  return (
    <div className={`matulos-logo matulos-logo--${size}`}>
      <svg
        width={width}
        height={height}
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Logótipo engraçado da Família Matulos"
      >
        {/* Soft festive backdrop circle */}
        <circle cx="100" cy="100" r="90" fill="#16382E" stroke="#E5A93C" strokeWidth="5" />
        <circle
          cx="100"
          cy="100"
          r="81"
          fill="#1E4D3E"
          stroke="#FAF6F0"
          strokeWidth="1.5"
          strokeDasharray="5 5"
          opacity="0.55"
        />

        {/* Twinkling stars */}
        <path d="M36 58 L39 65 L46 68 L39 71 L36 78 L33 71 L26 68 L33 65 Z" fill="#F3C15A" />
        <path d="M164 52 L166 57 L171 59 L166 61 L164 66 L162 61 L157 59 L162 57 Z" fill="#F3C15A" />
        <circle cx="44" cy="128" r="3" fill="#FAF6F0" opacity="0.7" />
        <circle cx="158" cy="122" r="3" fill="#FAF6F0" opacity="0.7" />

        {/* Gift box body */}
        <rect
          x="52"
          y="88"
          width="96"
          height="68"
          rx="16"
          fill="#D94A38"
          stroke="#FAF6F0"
          strokeWidth="3"
        />
        {/* Vertical golden ribbon on gift body */}
        <rect x="92" y="89" width="16" height="66" fill="#F3C15A" />
        {/* Horizontal golden ribbon */}
        <rect x="53" y="130" width="94" height="10" fill="#F3C15A" opacity="0.9" />

        {/* Face patch peeking on gift */}
        <ellipse cx="100" cy="106" rx="34" ry="25" fill="#FDE4CE" />

        {/* Goofy round glasses */}
        <circle cx="85" cy="101" r="11" fill="#FFFFFF" stroke="#16382E" strokeWidth="3.2" />
        <circle cx="115" cy="101" r="11" fill="#FFFFFF" stroke="#16382E" strokeWidth="3.2" />
        <line x1="96" y1="101" x2="104" y2="101" stroke="#16382E" strokeWidth="3.2" />
        {/* Pupils — cheeky side glance + wink */}
        <circle cx="88" cy="101" r="4" fill="#16382E" />
        <circle cx="89.5" cy="99.5" r="1.4" fill="#FFFFFF" />
        {/* Wink eye on right */}
        <path
          d="M110 102 Q115 96 120 102"
          stroke="#16382E"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Rosy cheeks & red nose */}
        <circle cx="72" cy="110" r="4.5" fill="#EE8A7E" opacity="0.75" />
        <circle cx="128" cy="110" r="4.5" fill="#EE8A7E" opacity="0.75" />
        <circle cx="100" cy="108" r="5" fill="#D94A38" />

        {/* Fluffy mustache + cheeky grin */}
        <path
          d="M100 112 C92 110 83 113 80 119 C87 121 95 119 100 115 C105 119 113 121 120 119 C117 113 108 110 100 112 Z"
          fill="#FAF6F0"
          stroke="#E5DCCF"
          strokeWidth="1.2"
        />
        <path
          d="M91 121 Q100 129 109 121"
          stroke="#16382E"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />

        {/* Crooked Santa hat */}
        <g transform="rotate(-11 100 72)">
          <path
            d="M58 76 C66 40 104 24 134 44 C142 50 144 63 142 74 Z"
            fill="#D94A38"
            stroke="#FAF6F0"
            strokeWidth="2.5"
          />
          {/* Hat pom-pom */}
          <circle cx="144" cy="49" r="10" fill="#FAF6F0" stroke="#E5DCCF" strokeWidth="1.5" />
          {/* Hat fluffy trim */}
          <rect
            x="53"
            y="68"
            width="94"
            height="16"
            rx="8"
            fill="#FAF6F0"
            stroke="#E5DCCF"
            strokeWidth="1.5"
          />
        </g>

        {/* Little waving mitten hands */}
        <g>
          <circle cx="44" cy="118" r="10" fill="#1E4D3E" stroke="#FAF6F0" strokeWidth="2.5" />
          <circle cx="49" cy="111" r="4.5" fill="#1E4D3E" stroke="#FAF6F0" strokeWidth="2" />
        </g>
        <g>
          <circle cx="156" cy="112" r="10" fill="#1E4D3E" stroke="#FAF6F0" strokeWidth="2.5" />
          <circle cx="151" cy="105" r="4.5" fill="#1E4D3E" stroke="#FAF6F0" strokeWidth="2" />
        </g>

        {/* Banner ribbon at bottom */}
        <path
          d="M28 158 L172 158 L164 172 L172 184 L28 184 L36 172 Z"
          fill="#F3C15A"
          stroke="#16382E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <text
          x="100"
          y="175"
          textAnchor="middle"
          fill="#16382E"
          fontSize="14.5"
          fontWeight="800"
          letterSpacing="0.8"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          FAMÍLIA MATULOS
        </text>
      </svg>
    </div>
  );
}
