'use client';

/**
 * Playful rounded orange cloud-hill section divider transitioning from a light/white
 * section into the next section, matching the uploaded wave reference style.
 */
export function OrangeCloudWave({
  topBg = '#FDFBF2',
  fillColor = '#FF7A00',
  highlightColor = '#FF9C38',
  bottomColor,
  flip = false,
}: {
  topBg?: string;
  fillColor?: string;
  highlightColor?: string;
  bottomColor?: string;
  flip?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full overflow-hidden leading-none pointer-events-none select-none ${
        flip ? 'rotate-180' : ''
      }`}
      style={{ backgroundColor: topBg }}
    >
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="w-full h-[56px] sm:h-[82px] md:h-[108px] block"
      >
        {/* Main rounded scalloped orange cloud hills */}
        <path
          d="M0,160 L0,96 C40,22 145,18 195,88 C222,42 290,46 310,92 C355,66 435,74 470,110 C535,14 705,12 775,92 C815,52 872,58 898,92 C965,8 1170,12 1245,98 C1282,48 1365,52 1405,94 C1422,82 1432,82 1440,88 L1440,160 Z"
          fill={fillColor}
        />

        {/* Soft lighter curving highlight arcs inside the orange clouds */}
        <path
          d="M0,136 C125,78 245,152 385,112 C495,82 615,156 765,122 C905,90 1055,156 1215,110 C1315,82 1385,112 1440,126 L1440,160 L0,160 Z"
          fill={highlightColor}
          opacity="0.52"
        />
        <path
          d="M990,160 C1025,84 1110,48 1192,48 C1138,70 1075,110 1045,160 Z"
          fill={highlightColor}
          opacity="0.55"
        />
        <path
          d="M1110,160 C1155,102 1235,66 1320,66 C1255,90 1195,122 1170,160 Z"
          fill={highlightColor}
          opacity="0.45"
        />

        {bottomColor && (
          <path
            d="M0,148 Q720,166 1440,148 L1440,160 L0,160 Z"
            fill={bottomColor}
          />
        )}
      </svg>
    </div>
  );
}
