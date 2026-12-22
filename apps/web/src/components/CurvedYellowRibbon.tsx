'use client';

import React, { useId } from 'react';

interface CurvedYellowRibbonProps {
  items?: string[];
  variant?: 'left-loop' | 'right-loop';
  className?: string;
}

/**
 * Playful curving yellow SVG ribbon strip with looping calligraphy-style textPath,
 * inspired by editorial ribbon dividers. Zero JS scroll listeners & GPU-lightweight.
 */
export function CurvedYellowRibbon({
  items = [],
  variant = 'left-loop',
  className = '',
}: CurvedYellowRibbonProps) {
  const uid = useId().replace(/:/g, '');
  const pathId = `ks-yellow-ribbon-${uid}`;

  const cleanItems =
    items.length > 0
      ? items.map((s) => String(s || '').trim()).filter(Boolean)
      : [
          'HANDLOOM HERITAGE',
          'DIRECT FROM ODISHA VILLAGES',
          'CHECKED MAKING STORIES',
          '100% AUTHENTIC CRAFTS',
        ];

  const phrase = cleanItems.join('  ✦  ');
  // Repeat enough times so the curved looping path stays continuously filled
  const textContent = `${phrase}  ✦  ${phrase}  ✦  ${phrase}  ✦  ${phrase}`;

  // Smooth looping ribbon paths matching the uploaded reference style
  const d =
    variant === 'left-loop'
      ? 'M -60,82 C 120,168 330,145 315,62 C 302,-8 190,18 228,98 C 282,202 640,95 920,76 C 1180,58 1340,146 1510,92'
      : 'M -60,118 C 190,46 460,158 760,104 C 980,64 1140,18 1192,88 C 1236,148 1110,188 1068,128 C 1020,62 1260,34 1510,96';

  return (
    <div
      aria-hidden="true"
      className={`relative w-full overflow-hidden pointer-events-none select-none -my-5 sm:-my-8 z-10 ${className}`}
    >
      <svg
        viewBox="0 0 1440 190"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-[84px] sm:h-[118px] md:h-[144px] block overflow-hidden"
      >
        <defs>
          <path id={pathId} d={d} fill="none" />
        </defs>

        {/* Soft drop shadow for ribbon depth */}
        <path
          d={d}
          fill="none"
          stroke="rgba(36,22,16,0.12)"
          strokeWidth="44"
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(0, 5)"
        />

        {/* Warm sunny yellow outer ribbon */}
        <path
          d={d}
          fill="none"
          stroke="#F7D638"
          strokeWidth="40"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle inner cream highlight stroke along ribbon */}
        <path
          d={d}
          fill="none"
          stroke="#FDE66B"
          strokeWidth="30"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Thin dashed heritage stitch edge */}
        <path
          d={d}
          fill="none"
          stroke="rgba(36,22,16,0.18)"
          strokeWidth="1.2"
          strokeDasharray="6 6"
        />

        {/* Flowing uppercase text following the exact curved & looped ribbon path */}
        <text
          fill="#241610"
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="2.2"
          dominantBaseline="central"
          className="uppercase"
        >
          <textPath href={`#${pathId}`} startOffset="0%">
            {textContent}
            <animate
              attributeName="startOffset"
              from="0%"
              to="-35%"
              dur="22s"
              repeatCount="indefinite"
            />
          </textPath>
        </text>
      </svg>
    </div>
  );
}
