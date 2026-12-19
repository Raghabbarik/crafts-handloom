'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

type Point = { x: number; y: number };
type VecPoint = { x: number; y: number; r: number };

const GRID = 18;
const STEP_MS = 135;

/**
 * Shared procedural monochrome ink-engraved snake renderer.
 * Renders the EXACT same diamondback/python scale pattern, ventral plates,
 * tapered tail, and detailed spade head for BOTH the 404 artwork and the playable game.
 */
function sampleCatmullRom(pts: VecPoint[], samplesPerSeg = 6): VecPoint[] {
  if (pts.length < 2) return pts;
  const out: VecPoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const interp = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: interp(p0.x, p1.x, p2.x, p3.x),
        y: interp(p0.y, p1.y, p2.y, p3.y),
        r: Math.max(1.2, interp(p0.r, p1.r, p2.r, p3.r)),
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function drawSnakeHead(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  angle: number,
  r: number,
  time: number,
) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);

  // Subtle forked tongue flick
  const flick = Math.sin(time * 6.5);
  if (flick > 0.72) {
    const tLen = r * (0.95 + (flick - 0.72) * 1.4);
    ctx.strokeStyle = '#141416';
    ctx.lineWidth = Math.max(1.1, r * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 1.5, 0);
    ctx.lineTo(r * 1.5 + tLen * 0.65, 0);
    ctx.moveTo(r * 1.5 + tLen * 0.65, 0);
    ctx.lineTo(r * 1.5 + tLen, -r * 0.24);
    ctx.moveTo(r * 1.5 + tLen * 0.65, 0);
    ctx.lineTo(r * 1.5 + tLen, r * 0.24);
    ctx.stroke();
  }

  // Head contact shadow
  ctx.save();
  ctx.translate(2, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.78);
  ctx.quadraticCurveTo(r * 0.5, -r * 1.12, r * 1.72, -r * 0.28);
  ctx.quadraticCurveTo(r * 1.98, 0, r * 1.72, r * 0.28);
  ctx.quadraticCurveTo(r * 0.5, r * 1.12, -r * 0.9, r * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Outer engraved head silhouette
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, -r * 0.76);
  ctx.quadraticCurveTo(r * 0.45, -r * 1.18, r * 1.72, -r * 0.34);
  ctx.quadraticCurveTo(r * 2.02, 0, r * 1.72, r * 0.34);
  ctx.quadraticCurveTo(r * 0.45, r * 1.18, -r * 0.95, r * 0.76);
  ctx.closePath();
  ctx.fillStyle = '#151517';
  ctx.fill();
  ctx.strokeStyle = '#0B0B0C';
  ctx.lineWidth = Math.max(1.2, r * 0.1);
  ctx.stroke();

  // Pale ink-engraved labial / cheek plates
  ctx.fillStyle = '#F2F2F2';
  ctx.beginPath();
  ctx.ellipse(r * 0.72, -r * 0.56, r * 0.52, r * 0.17, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r * 0.72, r * 0.56, r * 0.52, r * 0.17, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Crown diamond / shield plates (matching woodcut engraving style)
  ctx.fillStyle = '#E8E8EA';
  const plates: Array<[number, number, number, number, number]> = [
    [-r * 0.25, -r * 0.34, r * 0.36, r * 0.22, 0.15],
    [-r * 0.25, r * 0.34, r * 0.36, r * 0.22, -0.15],
    [r * 0.32, 0, r * 0.34, r * 0.24, 0],
    [r * 0.95, -r * 0.2, r * 0.22, r * 0.13, 0.1],
    [r * 0.95, r * 0.2, r * 0.22, r * 0.13, -0.1],
    [r * 1.38, 0, r * 0.22, r * 0.18, 0],
  ];
  for (const [px, py, rx, ry, rot] of plates) {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = Math.max(0.7, r * 0.06);
    ctx.stroke();
  }

  // Central dark chevron ridge on crown
  ctx.strokeStyle = '#111113';
  ctx.lineWidth = Math.max(0.9, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, 0);
  ctx.lineTo(r * 0.05, 0);
  ctx.moveTo(r * 0.6, -r * 0.28);
  ctx.lineTo(r * 1.15, 0);
  ctx.lineTo(r * 0.6, r * 0.28);
  ctx.stroke();

  // Labial vertical scale lines
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = Math.max(0.6, r * 0.05);
  for (const lx of [0.42, 0.68, 0.94]) {
    ctx.beginPath();
    ctx.moveTo(r * lx, -r * 0.72);
    ctx.lineTo(r * lx, -r * 0.42);
    ctx.moveTo(r * lx, r * 0.72);
    ctx.lineTo(r * lx, r * 0.42);
    ctx.stroke();
  }

  // Glossy eyes with white crescent glint
  for (const ey of [-r * 0.46, r * 0.46]) {
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(r * 0.85, ey, Math.max(1.8, r * 0.21), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(r * 0.92, ey - r * 0.06, Math.max(0.7, r * 0.075), 0, Math.PI * 2);
    ctx.fill();
  }

  // Nostrils
  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.arc(r * 1.56, -r * 0.14, Math.max(0.7, r * 0.07), 0, Math.PI * 2);
  ctx.arc(r * 1.56, r * 0.14, Math.max(0.7, r * 0.07), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws an engraved black & white diamondback/python body along a slice of dense spine points.
 * `drawHead` draws the head at the last point of the spine.
 */
function drawEngravedSnake(
  ctx: CanvasRenderingContext2D,
  spine: VecPoint[],
  opts: {
    startIdx?: number;
    endIdx?: number;
    drawHead?: boolean;
    headAngle?: number;
    time?: number;
    shadow?: boolean;
    patternPhase?: number;
  } = {},
) {
  const start = Math.max(0, opts.startIdx ?? 0);
  const end = Math.min(spine.length - 1, opts.endIdx ?? spine.length - 1);
  if (end <= start) return;

  // Compute cumulative arc length over the whole spine so scale pattern stays locked seamlessly
  const cumLen = new Float32Array(spine.length);
  for (let i = 1; i < spine.length; i++) {
    cumLen[i] = cumLen[i - 1] + Math.hypot(spine[i].x - spine[i - 1].x, spine[i].y - spine[i - 1].y);
  }

  const leftPts: Point[] = [];
  const rightPts: Point[] = [];
  const normals: Point[] = [];

  for (let i = start; i <= end; i++) {
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(spine.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    normals.push({ x: nx, y: ny });
    leftPts.push({ x: spine[i].x + nx * spine[i].r, y: spine[i].y + ny * spine[i].r });
    rightPts.push({ x: spine[i].x - nx * spine[i].r, y: spine[i].y - ny * spine[i].r });
  }

  // Soft cast shadow underneath the snake segment
  if (opts.shadow) {
    ctx.save();
    ctx.translate(3, 8);
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
    for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fill();
    ctx.restore();
  }

  // Clip to snake body ribbon
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.closePath();

  // Base ivory-gray belly gradient across ink black outline
  ctx.fillStyle = '#141416';
  ctx.fill();
  ctx.clip();

  // Draw pale ventral belly ribbing along the inner edge (woodcut engraving effect)
  const phase = opts.patternPhase || 0;
  for (let idx = 0; idx < leftPts.length; idx++) {
    const si = start + idx;
    const p = spine[si];
    const n = normals[idx];
    const sLen = cumLen[si] + phase;
    const scaleSpacing = Math.max(5.5, p.r * 0.42);
    const prevLen = si > 0 ? cumLen[si - 1] + phase : sLen - 1;
    if (Math.floor(sLen / scaleSpacing) !== Math.floor(prevLen / scaleSpacing)) {
      ctx.strokeStyle = 'rgba(244,244,245,0.88)';
      ctx.lineWidth = Math.max(1.2, p.r * 0.14);
      ctx.beginPath();
      ctx.moveTo(p.x - n.x * p.r * 1.05, p.y - n.y * p.r * 1.05);
      ctx.lineTo(p.x + n.x * p.r * 0.18, p.y + n.y * p.r * 0.18);
      ctx.stroke();

      // Secondary fine cross-hatch engraving mark
      ctx.strokeStyle = 'rgba(220,220,224,0.45)';
      ctx.lineWidth = Math.max(0.7, p.r * 0.08);
      ctx.beginPath();
      ctx.moveTo(p.x + n.x * p.r * 0.25, p.y + n.y * p.r * 0.25);
      ctx.lineTo(p.x + n.x * p.r * 0.92, p.y + n.y * p.r * 0.92);
      ctx.stroke();
    }
  }

  // Draw dark-centered diamondback/python dorsal saddle blotches with crisp pale halos
  let nextBlotchAt = Math.floor((cumLen[start] + phase) / 28) * 28;
  for (let idx = 0; idx < leftPts.length; idx++) {
    const si = start + idx;
    const p = spine[si];
    if (p.r < 3.4) continue;
    const sLen = cumLen[si] + phase;
    const step = Math.max(16, p.r * 1.65);
    if (sLen < nextBlotchAt) continue;
    nextBlotchAt = sLen + step;

    const prev = spine[Math.max(0, si - 1)];
    const next = spine[Math.min(spine.length - 1, si + 1)];
    const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
    const n = normals[idx];

    // Dorsal pale outer diamond ring
    ctx.save();
    ctx.translate(p.x + n.x * p.r * 0.12, p.y + n.y * p.r * 0.12);
    ctx.rotate(ang);

    ctx.fillStyle = '#EAEAEB';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 0.72, p.r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark charcoal saddle blotch
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 0.52, p.r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle white inner speckle dot for hand-inked look
    ctx.fillStyle = 'rgba(244,244,245,0.62)';
    ctx.beginPath();
    ctx.ellipse(-p.r * 0.1, -p.r * 0.08, p.r * 0.16, p.r * 0.09, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Flanking lateral mini-ocelli dots
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p.x + n.x * p.r * 0.68 * side, p.y + n.y * p.r * 0.68 * side);
      ctx.rotate(ang);
      ctx.fillStyle = '#E4E4E7';
      ctx.beginPath();
      ctx.ellipse(step * 0.42, 0, p.r * 0.24, p.r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(step * 0.42, 0, p.r * 0.13, p.r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Glossy engraved dorsal ridge highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1.2, spine[Math.floor((start + end) / 2)].r * 0.16);
  ctx.beginPath();
  for (let i = start; i <= end; i++) {
    const p = spine[i];
    const n = normals[i - start];
    const hx = p.x + n.x * p.r * 0.42;
    const hy = p.y + n.y * p.r * 0.42;
    if (i === start) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.stroke();

  ctx.restore();

  // Crisp outer ink outline on top of clipped ribbon
  ctx.save();
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rightPts[0].x, rightPts[0].y);
  for (let i = 1; i < rightPts.length; i++) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.stroke();
  ctx.restore();

  if (opts.drawHead) {
    const last = spine[end];
    const prev = spine[Math.max(0, end - 2)];
    const angle = opts.headAngle ?? Math.atan2(last.y - prev.y, last.x - prev.x);
    drawSnakeHead(ctx, last.x, last.y, angle, Math.max(7, last.r * 0.92), opts.time || 0);
  }
}

export default function NotFoundPage() {
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const snakeRef = useRef<Point[]>([
    { x: 9, y: 9 },
    { x: 8, y: 9 },
    { x: 7, y: 9 },
    { x: 6, y: 9 },
  ]);
  const prevSnakeRef = useRef<Point[]>([
    { x: 8, y: 9 },
    { x: 7, y: 9 },
    { x: 6, y: 9 },
    { x: 5, y: 9 },
  ]);
  const lastStepTimeRef = useRef<number>(0);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 14, y: 9 });

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem('kalasetu_snake_best') || '0');
      if (!Number.isNaN(saved) && saved > 0) setHighScore(saved);
    } catch {
      // ignore
    }
  }, []);

  // === 1. HERO 404 WEAVING ENGRAVED SNAKE ANIMATION ===
  useEffect(() => {
    if (playing) return;
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const W = 900;
    const H = 420;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    // Exact 404 weave control points mirroring the reference image:
    // Tail curls up low-left -> over top of first '4' -> down between '4' and '0' ->
    // under bottom of '0' -> behind left stem of '0' -> over top arch of '0' ->
    // down inside right of '0' -> under bottom of second '4' -> up behind diagonal ->
    // vertical engraved head on top-right of second '4'.
    const baseControl: VecPoint[] = [
      { x: 162, y: 312, r: 1.5 }, // fine curled tail tip
      { x: 185, y: 242, r: 4.5 },
      { x: 168, y: 158, r: 8.5 },
      { x: 205, y: 92, r: 13 }, // arches OVER top-left of first '4'
      { x: 288, y: 102, r: 16.5 },
      { x: 326, y: 180, r: 19 }, // drops BETWEEN '4' and '0'
      { x: 344, y: 278, r: 20 },
      { x: 404, y: 314, r: 20 }, // dips UNDER bottom-left of '0'
      { x: 468, y: 266, r: 19 }, // curves UP inside '0'
      { x: 458, y: 168, r: 18.5 },
      { x: 492, y: 92, r: 19.5 }, // arches OVER top of '0'
      { x: 556, y: 112, r: 19 },
      { x: 576, y: 206, r: 19 }, // plunges DOWN right side of '0'
      { x: 618, y: 292, r: 18 }, // loops UNDER lower bar of second '4'
      { x: 682, y: 256, r: 16 },
      { x: 690, y: 162, r: 13.5 }, // peeks UP behind right '4'
      { x: 718, y: 116, r: 13 }, // rising neck toward right stem
      { x: 722, y: 84, r: 12.5 }, // head base pointing upward
    ];

    const render = (nowMs: number) => {
      const t = nowMs / 1000;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      // Subtle living slither wave along control points (keeping ends anchored to the 404 silhouette)
      const animatedControl: VecPoint[] = baseControl.map((pt, i) => {
        const waveAmp = i === 0 ? 1.8 : i === baseControl.length - 1 ? 2.4 : 4.2;
        const swayX = Math.sin(t * 1.9 - i * 0.55) * waveAmp;
        const swayY = Math.cos(t * 1.4 - i * 0.48) * (waveAmp * 0.72);
        return { x: pt.x + swayX, y: pt.y + swayY, r: pt.r };
      });

      const spine = sampleCatmullRom(animatedControl, 9);
      const total = spine.length;
      // Cut indices for exact OVER / UNDER weaving around the white 404 letters
      const draw404Digit = (text: string, x: number, y: number, withShadow: boolean) => {
        ctx.save();
        ctx.font = '900 315px Inter, "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (withShadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.16)';
          ctx.shadowBlur = 28;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 18;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(text, x, y);
        ctx.restore();
      };

      // LAYER 1: Base white "4 0 4" with soft studio drop shadows
      draw404Digit('4', 216, 212, true);
      draw404Digit('0', 450, 212, true);
      draw404Digit('4', 684, 212, true);

      // Helper to split snake spine into ranges (weaves cleanly over & under letters)
      const sliceRange = (fracA: number, fracB: number) => ({
        startIdx: Math.floor(total * fracA),
        endIdx: Math.floor(total * fracB),
      });

      // LAYER 2: BEHIND segments (tail behind left 4, lower 0 back, inner 4 loop)
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.0, 0.12), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.24, 0.34), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.55, 0.65), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.79, 0.90), shadow: true, time: t });

      // LAYER 3: White 404 foreground digit masks (without shadow so snake tucks crisply UNDER)
      // First '4' lower left & crossbar tuck mask
      ctx.save();
      ctx.beginPath();
      ctx.rect(110, 175, 195, 165);
      ctx.clip();
      draw404Digit('4', 216, 212, false);
      ctx.restore();

      // Middle '0' right-inner & bottom arch mask
      ctx.save();
      ctx.beginPath();
      ctx.rect(350, 200, 205, 145);
      ctx.clip();
      draw404Digit('0', 450, 212, false);
      ctx.restore();

      // Second '4' upper diagonal & vertical stem tuck mask
      ctx.save();
      ctx.beginPath();
      ctx.rect(580, 150, 210, 130);
      ctx.clip();
      draw404Digit('4', 684, 212, false);
      ctx.restore();

      // LAYER 4: FRONT segments weaving prominently OVER the white digits + detailed head
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.11, 0.25), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.33, 0.56), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, { ...sliceRange(0.64, 0.80), shadow: true, time: t });
      drawEngravedSnake(ctx, spine, {
        ...sliceRange(0.89, 1.0),
        drawHead: true,
        headAngle: -Math.PI / 2 + Math.sin(t * 2.1) * 0.08,
        shadow: true,
        time: t,
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  // === 2. PLAYABLE SNAKE GAME USING THE EXACT SAME ENGRAVED SNAKE ===
  const spawnFood = useCallback((snake: Point[]): Point => {
    let pt: Point = { x: 5, y: 5 };
    for (let i = 0; i < 150; i++) {
      pt = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      };
      if (!snake.some((s) => s.x === pt.x && s.y === pt.y)) break;
    }
    return pt;
  }, []);

  const startNewGame = useCallback(() => {
    const initial: Point[] = [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
      { x: 6, y: 9 },
    ];
    snakeRef.current = initial;
    prevSnakeRef.current = initial.map((p) => ({ x: p.x - 1, y: p.y }));
    lastStepTimeRef.current = performance.now();
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = spawnFood(initial);
    setScore(0);
    setGameOver(false);
    setPlaying(true);
  }, [spawnFood]);

  const setDirection = useCallback((nx: number, ny: number) => {
    const cur = dirRef.current;
    if (cur.x + nx === 0 && cur.y + ny === 0) return;
    nextDirRef.current = { x: nx, y: ny };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection(0, -1);
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection(0, 1);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection(-1, 0);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection(1, 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, setDirection]);

  useEffect(() => {
    if (!playing) return;
    const canvas = gameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 396;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const cell = size / GRID;

    let rafId = 0;

    const loop = (nowMs: number) => {
      if (!gameOver && nowMs - lastStepTimeRef.current >= STEP_MS) {
        lastStepTimeRef.current = nowMs;
        prevSnakeRef.current = snakeRef.current.map((p) => ({ ...p }));

        const snake = [...snakeRef.current];
        dirRef.current = nextDirRef.current;
        const head = {
          x: (snake[0].x + dirRef.current.x + GRID) % GRID,
          y: (snake[0].y + dirRef.current.y + GRID) % GRID,
        };

        if (snake.some((seg) => seg.x === head.x && seg.y === head.y)) {
          setGameOver(true);
        } else {
          snake.unshift(head);
          if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
            setScore((prev) => {
              const next = prev + 1;
              setHighScore((h) => {
                const best = Math.max(h, next);
                try {
                  localStorage.setItem('kalasetu_snake_best', String(best));
                } catch {
                  // ignore
                }
                return best;
              });
              return next;
            });
            foodRef.current = spawnFood(snake);
          } else {
            snake.pop();
          }
          snakeRef.current = snake;
        }
      }

      // Draw game board in the exact same studio monochrome aesthetic
      ctx.save();
      ctx.scale(dpr, dpr);
      const bgGrad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.72);
      bgGrad.addColorStop(0, '#F3F3F3');
      bgGrad.addColorStop(1, '#E2E2E2');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, size, size);

      // Subtle paper grid
      ctx.strokeStyle = 'rgba(0,0,0,0.045)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(size, i * cell);
        ctx.stroke();
      }

      // Pulsing circular target dot (eating grows snake & spawns next circle elsewhere)
      const f = foodRef.current;
      const fx = f.x * cell + cell / 2;
      const fy = f.y * cell + cell / 2;
      const pulse = 1 + Math.sin(nowMs / 180) * 0.12;
      ctx.save();
      ctx.fillStyle = 'rgba(156,61,36,0.18)';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.56 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9C3D24';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(fx - cell * 0.1, fy - cell * 0.1, cell * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Build smoothly interpolated spine (tail -> head) avoiding wrap-around jumps
      const snake = snakeRef.current;
      const prev = prevSnakeRef.current;
      const alpha = gameOver ? 1 : Math.min(1, (nowMs - lastStepTimeRef.current) / STEP_MS);

      const interpPts: Point[] = snake.map((cur, i) => {
        const p = prev[i] || cur;
        let dx = cur.x - p.x;
        let dy = cur.y - p.y;
        // Skip interpolation across screen wrap boundaries
        if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
          return { x: cur.x * cell + cell / 2, y: cur.y * cell + cell / 2 };
        }
        return {
          x: (p.x + dx * alpha) * cell + cell / 2,
          y: (p.y + dy * alpha) * cell + cell / 2,
        };
      });

      // Split into continuous chunks at wrap-around boundaries so snake never streaks across canvas
      const chunks: VecPoint[][] = [];
      let currentChunk: VecPoint[] = [];
      const totalSegs = interpPts.length;

      // Build from tail (index totalSegs - 1) to head (index 0)
      for (let i = totalSegs - 1; i >= 0; i--) {
        const tailFrac = totalSegs > 1 ? (totalSegs - 1 - i) / (totalSegs - 1) : 1;
        const r =
          tailFrac < 0.22
            ? 2.2 + (tailFrac / 0.22) * (cell * 0.42 - 2.2)
            : cell * 0.44 - Math.max(0, tailFrac - 0.85) * 3;
        const pt: VecPoint = { x: interpPts[i].x, y: interpPts[i].y, r };
        if (currentChunk.length > 0) {
          const prevPt = currentChunk[currentChunk.length - 1];
          if (Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) > cell * 1.8) {
            chunks.push(currentChunk);
            currentChunk = [];
          }
        }
        currentChunk.push(pt);
      }
      if (currentChunk.length > 0) chunks.push(currentChunk);

      const headAngle = Math.atan2(dirRef.current.y, dirRef.current.x);

      // Draw every continuous chunk using the EXACT SAME engraved snake renderer!
      chunks.forEach((chunk, idx) => {
        const isHeadChunk = idx === chunks.length - 1;
        if (chunk.length >= 2) {
          const dense = sampleCatmullRom(chunk, 5);
          drawEngravedSnake(ctx, dense, {
            drawHead: isHeadChunk,
            headAngle,
            time: nowMs / 1000,
            shadow: true,
          });
        } else if (isHeadChunk) {
          drawSnakeHead(ctx, chunk[0].x, chunk[0].y, headAngle, cell * 0.42, nowMs / 1000);
        }
      });

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playing, gameOver, spawnFood]);

  return (
    <div
      className="min-h-[82vh] text-[#18181B] flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        background: 'radial-gradient(circle at 50% 42%, #EFEFEF 0%, #E5E5E5 60%, #DCDCDC 100%)',
      }}
    >
      {!playing ? (
        <div className="max-w-4xl w-full flex flex-col items-center text-center space-y-5">
          {/* Exact Monochrome Engraved Snake Weaving Through White 404 */}
          <div className="w-full max-w-[780px] select-none">
            <canvas
              ref={heroCanvasRef}
              className="w-full h-auto block"
              aria-label="404 Page Not Found with animated weaving python"
            />
          </div>

          <p className="text-sm sm:text-base text-[#27272A] font-medium -mt-2">
            It looks like the page you&apos;re looking for is no longer here.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1C1C1F] text-white text-xs sm:text-sm font-semibold shadow-[0_10px_24px_rgba(0,0,0,0.22)] hover:bg-[#9C3D24] transition"
            >
              <span>←</span>
              <span>
                Back to <strong className="font-bold">KalaSetu</strong>
              </span>
            </Link>
            <button
              type="button"
              onClick={startNewGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-zinc-300 text-[#18181B] text-xs sm:text-sm font-bold shadow-sm hover:border-[#18181B] transition"
            >
              <span>Play Snake Game</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white/95 backdrop-blur rounded-3xl border border-zinc-300 p-5 sm:p-6 shadow-2xl max-w-md w-full space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#18181B]">KalaSetu Snake</h2>
              <p className="text-[11px] text-zinc-500">
                Eat the circles to grow longer! Use Arrow / WASD keys.
              </p>
            </div>
            <div className="text-right text-xs">
              <div className="font-bold text-[#9C3D24]">Length: {score + 4}</div>
              <div className="text-[10px] text-zinc-500">
                Score: {score} · Best: {highScore}
              </div>
            </div>
          </div>

          <div className="relative flex justify-center">
            <canvas
              ref={gameCanvasRef}
              className="rounded-2xl border border-zinc-300 bg-[#ECECEC] w-full max-w-[396px] aspect-square shadow-inner"
            />
            {gameOver && (
              <div className="absolute inset-0 bg-black/65 rounded-2xl flex flex-col items-center justify-center text-white gap-3 p-4">
                <div className="text-lg font-bold">Game Over · Score {score}</div>
                <div className="text-xs text-zinc-200">Snake length reached {score + 4}</div>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-bold hover:bg-amber-300 transition"
                >
                  Play Again
                </button>
              </div>
            )}
          </div>

          {/* Mobile D-Pad Controls */}
          <div className="grid grid-cols-3 gap-1.5 max-w-[172px] mx-auto sm:hidden text-sm font-bold">
            <div />
            <button
              type="button"
              onClick={() => setDirection(0, -1)}
              className="py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 active:bg-zinc-200"
            >
              ↑
            </button>
            <div />
            <button
              type="button"
              onClick={() => setDirection(-1, 0)}
              className="py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 active:bg-zinc-200"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => setDirection(0, 1)}
              className="py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 active:bg-zinc-200"
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => setDirection(1, 0)}
              className="py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 active:bg-zinc-200"
            >
              →
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={() => setPlaying(false)}
              className="px-4 py-2 rounded-xl border border-zinc-300 font-semibold hover:bg-zinc-50"
            >
              ← Back to 404
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-[#18181B] text-white font-semibold hover:bg-[#9C3D24] transition"
            >
              ← Back to KalaSetu
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
