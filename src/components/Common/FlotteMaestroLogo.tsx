import React from 'react';

interface FlotteMaestroLogoProps {
  size?: number;
  className?: string;
  rounded?: boolean; // If true, renders the iconic squircle container; if false, pure symbol
  withGlow?: boolean;
}

export const FlotteMaestroLogo: React.FC<FlotteMaestroLogoProps> = ({
  size = 36,
  className = '',
  rounded = true,
  withGlow = true,
}) => {
  const uniqueId = React.useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        {/* Glowing Filter for emerald tracker beacons */}
        <filter id={`emerald-glow-${uniqueId}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="blur1" />
          <feGaussianBlur stdDeviation="14" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* 3D Drop Shadow for the Map Pin */}
        <filter id={`pin-shadow-${uniqueId}`} x="-40%" y="-30%" width="180%" height="180%">
          <feDropShadow dx="10" dy="18" stdDeviation="14" flood-color="#000000" flood-opacity="0.9" />
          <feDropShadow dx="3" dy="6" stdDeviation="5" flood-color="#000000" flood-opacity="0.6" />
        </filter>

        {/* Shadow for Horizontal Wave Lines */}
        <filter id={`wave-shadow-${uniqueId}`} x="-10%" y="-40%" width="120%" height="200%">
          <feDropShadow dx="0" dy="5" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.75" />
        </filter>

        {/* Squircle Dark Radial Gradient */}
        <radialGradient id={`bg-grad-${uniqueId}`} cx="48%" cy="40%" r="62%">
          <stop offset="0%" stopColor="#242831" />
          <stop offset="45%" stopColor="#15171d" />
          <stop offset="85%" stopColor="#0c0d11" />
          <stop offset="100%" stopColor="#07080a" />
        </radialGradient>

        {/* Squircle Rim Gradient */}
        <linearGradient id={`rim-grad-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3e4552" />
          <stop offset="40%" stopColor="#21242b" />
          <stop offset="100%" stopColor="#0e1014" />
        </linearGradient>

        {/* Brushed Chrome Gradient for GPS Map Pin */}
        <linearGradient id={`pin-chrome-${uniqueId}`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="20%" stopColor="#e5e7eb" />
          <stop offset="50%" stopColor="#9ca3af" />
          <stop offset="75%" stopColor="#4b5563" />
          <stop offset="100%" stopColor="#374151" />
        </linearGradient>

        {/* Inner Rim Light for GPS Pin */}
        <linearGradient id={`pin-rim-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.8)" />
          <stop offset="50%" stopColor="rgba(156, 163, 175, 0.4)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0.6)" />
        </linearGradient>

        {/* Metallic Waves Gradient */}
        <linearGradient id={`wave-chrome-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4b5563" />
          <stop offset="25%" stopColor="#9ca3af" />
          <stop offset="50%" stopColor="#e5e7eb" />
          <stop offset="75%" stopColor="#9ca3af" />
          <stop offset="100%" stopColor="#374151" />
        </linearGradient>

        {/* Diagonal Needle Gradient */}
        <linearGradient id={`needle-chrome-${uniqueId}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4b5563" />
          <stop offset="35%" stopColor="#e5e7eb" />
          <stop offset="65%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#9ca3af" />
        </linearGradient>

        {/* Emerald Sphere Material */}
        <radialGradient id={`emerald-sphere-${uniqueId}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#d1fae5" />
          <stop offset="25%" stopColor="#6ee7b7" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="85%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064e3b" />
        </radialGradient>

        {/* Emerald Ambient Glow Halo */}
        <radialGradient id={`emerald-bloom-${uniqueId}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#10b981" stopOpacity="0.4" />
          <stop offset="80%" stopColor="#059669" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 1. Squircle App Icon Base */}
      {rounded && (
        <g>
          <rect
            x="20"
            y="20"
            width="472"
            height="472"
            rx="108"
            fill={`url(#bg-grad-${uniqueId})`}
            stroke={`url(#rim-grad-${uniqueId})`}
            strokeWidth="3.5"
          />
          <rect
            x="22"
            y="22"
            width="468"
            height="468"
            rx="106"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1.5"
          />
        </g>
      )}

      {/* 2. Five Undulating Horizontal Wave Tracks */}
      <g filter={`url(#wave-shadow-${uniqueId})`}>
        <path
          d="M 96,208 C 155,194 195,224 255,208 C 315,192 375,222 444,208"
          fill="none"
          stroke={`url(#wave-chrome-${uniqueId})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M 96,238 C 155,224 195,254 255,238 C 315,222 375,252 444,238"
          fill="none"
          stroke={`url(#wave-chrome-${uniqueId})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M 96,268 C 155,254 195,284 255,268 C 315,252 375,282 444,268"
          fill="none"
          stroke={`url(#wave-chrome-${uniqueId})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M 96,298 C 155,284 195,314 255,298 C 315,282 375,312 444,298"
          fill="none"
          stroke={`url(#wave-chrome-${uniqueId})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M 96,328 C 155,314 195,344 255,328 C 315,312 375,342 444,328"
          fill="none"
          stroke={`url(#wave-chrome-${uniqueId})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>

      {/* 3. Metallic Diagonal Slicing Pointer / Needle */}
      <g>
        <line
          x1="192"
          y1="389"
          x2="397"
          y2="136"
          stroke="#000000"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.65"
        />
        <line
          x1="188"
          y1="385"
          x2="393"
          y2="132"
          stroke={`url(#needle-chrome-${uniqueId})`}
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      </g>

      {/* 4. Silver 3D Chrome GPS Map Pin */}
      <g filter={`url(#pin-shadow-${uniqueId})`}>
        <path
          d="M 152,172 
             C 176,172 195,191 195,215 
             C 195,232 186,249 174,268 
             L 152,312 
             L 130,268 
             C 118,249 109,232 109,215 
             C 109,191 128,172 152,172 Z 
             M 152,194 
             C 140.4,194 131,203.4 131,215 
             C 131,226.6 140.4,236 152,236 
             C 163.6,236 173,226.6 173,215 
             C 173,203.4 163.6,194 152,194 Z"
          fill={`url(#pin-chrome-${uniqueId})`}
          fillRule="evenodd"
          stroke={`url(#pin-rim-${uniqueId})`}
          strokeWidth="1.2"
        />
      </g>

      {/* 5. Luminous Emerald Glowing Spherical Tracker Nodes */}
      {/* Node A: Lower Wave 4 */}
      <g>
        {withGlow && <circle cx="196" cy="298" r="24" fill={`url(#emerald-bloom-${uniqueId})`} />}
        <circle
          cx="196"
          cy="298"
          r="9"
          fill={`url(#emerald-sphere-${uniqueId})`}
          filter={withGlow ? `url(#emerald-glow-${uniqueId})` : undefined}
        />
        <circle cx="194" cy="296" r="2.2" fill="#ffffff" opacity="0.95" />
      </g>

      {/* Node B: Center Wave 3 */}
      <g>
        {withGlow && <circle cx="260" cy="258" r="24" fill={`url(#emerald-bloom-${uniqueId})`} />}
        <circle
          cx="260"
          cy="258"
          r="9.2"
          fill={`url(#emerald-sphere-${uniqueId})`}
          filter={withGlow ? `url(#emerald-glow-${uniqueId})` : undefined}
        />
        <circle cx="258" cy="256" r="2.2" fill="#ffffff" opacity="0.95" />
      </g>

      {/* Node C: Upper-Right Wave 2 */}
      <g>
        {withGlow && <circle cx="344" cy="256" r="24" fill={`url(#emerald-bloom-${uniqueId})`} />}
        <circle
          cx="344"
          cy="256"
          r="9.2"
          fill={`url(#emerald-sphere-${uniqueId})`}
          filter={withGlow ? `url(#emerald-glow-${uniqueId})` : undefined}
        />
        <circle cx="342" cy="254" r="2.2" fill="#ffffff" opacity="0.95" />
      </g>

      {/* Node D: Pointer Needle Tip */}
      <g>
        {withGlow && <circle cx="393" cy="132" r="30" fill={`url(#emerald-bloom-${uniqueId})`} />}
        <circle
          cx="393"
          cy="132"
          r="10.5"
          fill={`url(#emerald-sphere-${uniqueId})`}
          filter={withGlow ? `url(#emerald-glow-${uniqueId})` : undefined}
        />
        <circle cx="390.5" cy="129.5" r="2.8" fill="#ffffff" opacity="0.95" />
      </g>
    </svg>
  );
};
