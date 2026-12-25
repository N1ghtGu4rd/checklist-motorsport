interface PitCheckLogoProps {
  className?: string;
}

export function PitCheckLogo({ className = "h-9 w-9" }: PitCheckLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-label="PitCheck Motorsport"
    >
      <defs>
        <linearGradient
          id="pc-logo-bg"
          x1="0"
          y1="0"
          x2="512"
          y2="512"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#171c26" />
          <stop offset="100%" stopColor="#07080a" />
        </linearGradient>
        <linearGradient
          id="pc-logo-arc"
          x1="96"
          y1="340"
          x2="416"
          y2="140"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#06b6d4" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="78%" stopColor="#ff7a2f" />
          <stop offset="100%" stopColor="#ff4d12" />
        </linearGradient>
        <linearGradient
          id="pc-logo-check"
          x1="154"
          y1="274"
          x2="366"
          y2="162"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="42%" stopColor="#fff4ed" />
          <stop offset="100%" stopColor="#ff5a1f" />
        </linearGradient>
      </defs>

      <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#pc-logo-bg)" />
      <rect x="24" y="24" width="464" height="464" rx="104" stroke="#263042" strokeWidth="8" />

      <circle
        cx="256"
        cy="264"
        r="172"
        stroke="#1b2230"
        strokeWidth="5"
        strokeDasharray="6 14"
      />

      <path
        d="M 118 344 A 160 160 0 1 1 394 344"
        stroke="#1e2636"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <path
        d="M 118 344 A 160 160 0 1 1 394 344"
        stroke="url(#pc-logo-arc)"
        strokeWidth="28"
        strokeLinecap="round"
      />

      <g strokeLinecap="round" strokeWidth="9">
        <line x1="138" y1="264" x2="156" y2="264" stroke="#38bdf8" opacity="0.75" />
        <line x1="174" y1="182" x2="187" y2="195" stroke="#38bdf8" opacity="0.8" />
        <line x1="256" y1="146" x2="256" y2="166" stroke="#94a3b8" opacity="0.85" />
        <line x1="338" y1="182" x2="325" y2="195" stroke="#ff7a2f" />
        <line x1="374" y1="264" x2="356" y2="264" stroke="#ff4d12" />
      </g>

      <path
        d="M 164 276 L 234 342 L 368 188"
        stroke="url(#pc-logo-check)"
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle
        cx="234"
        cy="342"
        r="15"
        fill="#0d1016"
        stroke="#06b6d4"
        strokeWidth="6"
      />
    </svg>
  );
}
