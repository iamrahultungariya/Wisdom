import { m } from 'framer-motion'

export function SunsetHeroIllustration() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[#DADDD8] bg-[#ECEBE4] dark:bg-[#18181D] dark:border-[#2C2C34]">
      <svg
        viewBox="0 0 800 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sunset-sky" x1="400" y1="0" x2="400" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1C1C1C" stopOpacity="0.06" />
            <stop offset="55%" stopColor="#D97706" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#B45309" stopOpacity="0.32" />
          </linearGradient>
          <radialGradient id="sun-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#D97706" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#B45309" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sun-core" x1="400" y1="100" x2="400" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id="water-grad" x1="400" y1="184" x2="400" y2="260" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B45309" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1C1C1C" stopOpacity="0.14" />
          </linearGradient>
        </defs>

        {/* Dusk sky */}
        <rect width="800" height="190" fill="url(#sunset-sky)" />

        {/* Twinkling stars */}
        {[
          { cx: 92, cy: 44, r: 1.5, delay: 0 },
          { cx: 168, cy: 78, r: 1.2, delay: 0.7 },
          { cx: 245, cy: 36, r: 1.8, delay: 1.4 },
          { cx: 562, cy: 42, r: 1.6, delay: 0.4 },
          { cx: 642, cy: 72, r: 1.3, delay: 1.1 },
          { cx: 718, cy: 38, r: 1.7, delay: 1.8 },
          { cx: 315, cy: 62, r: 1.1, delay: 2.1 },
          { cx: 492, cy: 56, r: 1.1, delay: 0.9 },
        ].map((star, idx) => (
          <m.circle
            key={idx}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill="#B45309"
            initial={{ opacity: 0.2 }}
            animate={{ opacity: [0.2, 0.9, 0.2], scale: [1, 1.35, 1] }}
            transition={{
              duration: 3.4 + (idx % 3) * 0.6,
              repeat: Infinity,
              delay: star.delay,
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* Radiant outer glow */}
        <m.circle
          cx="400"
          cy="178"
          r="118"
          fill="url(#sun-glow)"
          animate={{ scale: [0.96, 1.06, 0.96], opacity: [0.65, 0.92, 0.65] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '400px 178px' }}
        />

        {/* Setting sun disc */}
        <m.g
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="400" cy="176" r="56" fill="url(#sun-core)" opacity="0.92" />
          <circle
            cx="400"
            cy="176"
            r="72"
            stroke="#D97706"
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        </m.g>

        {/* Drifting clouds */}
        <m.path
          d="M110 112 C125 98, 155 98, 168 112 C178 106, 198 108, 204 118 L98 118 C100 113, 104 112, 110 112 Z"
          fill="#FAFAFF"
          fillOpacity="0.65"
          animate={{ x: [0, 24, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        />
        <m.path
          d="M590 96 C608 82, 638 82, 652 96 C666 90, 688 94, 694 104 L576 104 C578 98, 583 96, 590 96 Z"
          fill="#FAFAFF"
          fillOpacity="0.58"
          animate={{ x: [0, -28, 0] }}
          transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Distant birds gliding gently */}
        <m.path
          d="M275 88 Q282 82 289 88 Q296 82 303 88"
          stroke="#575754"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.6"
          animate={{ x: [0, 18, 0], y: [0, -5, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />
        <m.path
          d="M506 78 Q511 73 516 78 Q521 73 526 78"
          stroke="#575754"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.5"
          animate={{ x: [0, -14, 0], y: [0, -4, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Back mountain ridge */}
        <path
          d="M0 186 L0 162 L92 140 L185 166 L268 148 L348 178 L452 178 L545 142 L642 164 L735 138 L800 158 L800 186 Z"
          fill="#575754"
          fillOpacity="0.22"
        />

        {/* Foreground soft ridge */}
        <path
          d="M0 190 Q140 162, 290 182 T580 182 Q695 166, 800 188 L800 190 L0 190 Z"
          fill="#1C1C1C"
          fillOpacity="0.16"
        />

        {/* Calm water reflection */}
        <rect y="186" width="800" height="74" fill="url(#water-grad)" />

        {/* Horizon line */}
        <line
          x1="0"
          y1="186"
          x2="800"
          y2="186"
          stroke="#B45309"
          strokeOpacity="0.35"
          strokeWidth="1"
        />

        {/* Animated sunlight shimmer lines on water */}
        {[
          { y: 196, w: 120, delay: 0 },
          { y: 207, w: 92, delay: 0.6 },
          { y: 218, w: 66, delay: 1.2 },
          { y: 229, w: 46, delay: 1.8 },
          { y: 240, w: 28, delay: 2.3 },
        ].map((line, i) => (
          <m.line
            key={i}
            x1={400 - line.w / 2}
            y1={line.y}
            x2={400 + line.w / 2}
            y2={line.y}
            stroke="#F59E0B"
            strokeWidth={2.2 - i * 0.25}
            strokeLinecap="round"
            initial={{ opacity: 0.25 }}
            animate={{
              opacity: [0.25, 0.85, 0.25],
              scaleX: [0.85, 1.15, 0.85],
            }}
            transition={{
              duration: 3.2 + i * 0.3,
              repeat: Infinity,
              delay: line.delay,
              ease: 'easeInOut',
            }}
            style={{ transformOrigin: `400px ${line.y}px` }}
          />
        ))}

        {/* Rising warm memory embers */}
        {[
          { cx: 356, cy: 170, r: 2, delay: 0.2 },
          { cx: 438, cy: 164, r: 1.6, delay: 1.4 },
          { cx: 392, cy: 148, r: 1.4, delay: 2.6 },
          { cx: 416, cy: 158, r: 1.8, delay: 0.9 },
        ].map((dot, idx) => (
          <m.circle
            key={idx}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            fill="#FDE68A"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -56, opacity: [0, 0.9, 0] }}
            transition={{
              duration: 5.2,
              repeat: Infinity,
              delay: dot.delay,
              ease: 'easeOut',
            }}
          />
        ))}
      </svg>
    </div>
  )
}

export function WriterMdIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <m.path
        d="M14 16l1.5 1.5L18.5 14"
        stroke="#B45309"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ pathLength: [0.4, 1, 1] }}
        transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  )
}

export function ScrollCraftIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <m.path
        d="M4 8c2.5-2.5 5.5 2.5 8 0s5.5 2.5 8 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        animate={{ y: [0, -1.5, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />
      <m.path
        d="M4 13c2.5-2.5 5.5 2.5 8 0s5.5 2.5 8 0"
        stroke="#B45309"
        strokeWidth="1.6"
        strokeLinecap="round"
        animate={{ y: [0, 1.5, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
      />
      <m.path
        d="M4 18c2.5-2.5 5.5 2.5 8 0s5.5 2.5 8 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.6"
        animate={{ y: [0, -1, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
      />
    </svg>
  )
}

export function MehandiIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <m.path
        d="M12 4C9.5 7.2 8.5 9.8 8.5 12.2a3.5 3.5 0 007 0C15.5 9.8 14.5 7.2 12 4z"
        stroke="#B45309"
        strokeWidth="1.6"
        strokeLinejoin="round"
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '12px 11px' }}
      />
      <path
        d="M5 13c1.8-1 3.8-.3 4.8 1.5M19 13c-1.8-1-3.8-.3-4.8 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6.5 18.5c2-1.5 9-1.5 11 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
