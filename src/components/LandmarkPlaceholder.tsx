import { useId } from 'react'

/**
 * Branded Cebu heritage pavilion placeholder driven strictly by `--ds-*` tokens so it follows
 * palette updates and switches cleanly between light and dark themes. Always decorative (`aria-hidden`).
 */
export function LandmarkPlaceholder({ className }: { className?: string }) {
  const id = useId()
  const skyId = `${id}-sky`
  const glowId = `${id}-glow`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 960 540"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-testid="landmark-placeholder"
      className={`block ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="960" y2="540" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ds-navy-soft)" />
          <stop offset="100%" stopColor="var(--ds-sage-soft)" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.72" cy="0.34" r="0.48">
          <stop offset="0%" stopColor="var(--ds-terracotta-light)" stopOpacity="0.65" />
          <stop offset="48%" stopColor="var(--ds-terracotta)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--ds-navy-soft)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Lagoon Sky */}
      <rect width="960" height="540" fill={`url(#${skyId})`} />
      <rect width="960" height="540" fill={`url(#${glowId})`} />

      {/* Horizon Sun / Moon */}
      <circle cx="690" cy="176" r="54" fill="var(--ds-terracotta-light)" fillOpacity="0.88" />
      <circle cx="690" cy="176" r="82" fill="var(--ds-terracotta)" fillOpacity="0.14" />

      {/* Soft Coastal Clouds */}
      <path
        d="M120 148c0-14 12-26 26-26 5 0 10 2 14 4 7-13 21-22 37-22 23 0 41 18 42 40 12 2 21 12 21 24 0 13-11 24-24 24H144c-13 0-24-11-24-24v-20z"
        fill="var(--ds-surface)"
        fillOpacity="0.45"
      />
      <path
        d="M724 114c0-10 8-18 18-18 4 0 7 1 10 3 5-9 15-15 26-15 16 0 29 13 30 28 8 2 15 9 15 17 0 10-8 17-17 17h-64c-10 0-18-8-18-17v-15z"
        fill="var(--ds-surface)"
        fillOpacity="0.35"
      />

      {/* Distant Cebu Mountain Ridge */}
      <path
        d="M0 342 C140 278, 250 264, 380 314 C510 364, 650 250, 810 286 C885 303, 930 322, 960 334 L960 540 L0 540 Z"
        fill="var(--ds-sage)"
        fillOpacity="0.28"
      />

      {/* Stylized Cebu Heritage Pavilion / Kiosk Silhouette */}
      <g transform="translate(480, 290)">
        {/* Coral Pavilion Roof */}
        <path d="M-118 -72 L0 -132 L118 -72 Z" fill="var(--ds-terracotta)" />
        <path d="M-126 -72 L126 -72 L114 -56 L-114 -56 Z" fill="var(--ds-terracotta-ink)" />
        {/* Finial */}
        <rect x="-4" y="-154" width="8" height="24" rx="4" fill="var(--ds-terracotta)" />
        <rect x="-14" y="-146" width="28" height="6" rx="3" fill="var(--ds-terracotta)" />
        {/* Coral-Stone Columns & Arches */}
        <rect x="-92" y="-56" width="184" height="128" fill="var(--ds-sage-deep)" />
        {/* Center Arch Cutout */}
        <path d="M-32 72 L-32 2 C-32 -18, -18 -32, 0 -32 C18 -32, 32 -18, 32 2 L32 72 Z" fill="var(--ds-navy-soft)" />
        {/* Side Arch Cutouts */}
        <path
          d="M-76 72 L-76 12 C-76 -2, -66 -12, -56 -12 C-46 -12, -38 -2, -38 12 L-38 72 Z"
          fill="var(--ds-navy-soft)"
          fillOpacity="0.9"
        />
        <path
          d="M38 72 L38 12 C38 -2, 46 -12, 56 -12 C66 -12, 76 -2, 76 12 L76 72 Z"
          fill="var(--ds-navy-soft)"
          fillOpacity="0.9"
        />
        {/* Stone Steps */}
        <rect x="-112" y="72" width="224" height="14" rx="4" fill="var(--ds-sage-deep)" fillOpacity="0.78" />
        <rect x="-126" y="86" width="252" height="14" rx="4" fill="var(--ds-sage-deep)" fillOpacity="0.58" />
      </g>

      {/* Foreground Coastal Hills & Lagoon Water */}
      <path
        d="M0 396 C150 362, 280 392, 420 404 C590 418, 760 360, 960 392 L960 540 L0 540 Z"
        fill="var(--ds-sage)"
        fillOpacity="0.42"
      />
      <path
        d="M0 448 C180 426, 360 468, 540 448 C720 428, 840 456, 960 444 L960 540 L0 540 Z"
        fill="var(--ds-navy)"
        fillOpacity="0.26"
      />
      <path
        d="M160 482 C260 472, 350 490, 460 480"
        stroke="var(--ds-surface)"
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M560 498 C660 488, 740 502, 830 494"
        stroke="var(--ds-surface)"
        strokeOpacity="0.28"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
