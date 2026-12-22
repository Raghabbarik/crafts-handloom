'use client';

import React, { useId } from 'react';

interface CurvedYellowRibbonProps {
  items?: string[];
  variant?: 'left-loop' | 'right-loop';
  className?: string;
}

const SMALL_CAPS_MAP: Record<string, string> = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
  j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
  s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};

function toSmallCaps(str: string): string {
  return String(str || '')
    .toLowerCase()
    .split('')
    .map((ch) => SMALL_CAPS_MAP[ch] || ch)
    .join('');
}

/**
 * Playful curving yellow SVG ribbon strip with looping small-caps textPath.
 * Zero JS scroll listeners & GPU-lightweight.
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
      ? items.map((s) => toSmallCaps(String(s || '').trim())).filter(Boolean)
      : [
          'ʜᴀɴᴅʟᴏᴏᴍ ʜᴇʀɪᴛᴀɢᴇ',
          'ᴅɪʀᴇᴄᴛ ꜰʀᴏᴍ ᴏᴅɪꜱʜᴀ ᴠɪʟʟᴀɢᴇꜱ',
          'ᴄʜᴇᴄᴋᴇᴅ ᴍᴀᴋɪɴɢ ꜱᴛᴏʀɪᴇꜱ',
          'ᴀᴜᴛʜᴇɴᴛɪᴄ ᴄʀᴀꜰᴛꜱ',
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

        {/* Flowing small-caps text (ᴛʏᴘᴇ ꜱᴏᴍᴇᴛʜɪɴɢ ᴛᴏ ꜱᴛᴀʀᴛ) cleanly centered on ribbon */}
        <text
          fill="#241610"
          fontSize="16"
          fontWeight="700"
          letterSpacing="1.8"
          dominantBaseline="central"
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
