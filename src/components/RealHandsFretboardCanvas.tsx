import React, { useEffect, useRef } from 'react';
import type { GuitarVoice } from '../audio/guitarSynth';
import { FINGER_COLORS } from '../data/musicTheory';
import type { ActiveGuitarNote, RightHandActionKind } from './CartoonGuitaristStage';

export interface RealHandsFretboardCanvasProps {
  guitarType: GuitarVoice;
  playing: boolean;
  activeNotes: ActiveGuitarNote[];
  pluckedStrings: number[];
  rightAction: RightHandActionKind;
  actionTrigger: number;
  isBarre?: boolean;
  compact?: boolean;
  lang: 'zh' | 'en';
  t: (zh: string, en: string) => string;
}

// =====================================================================
// LOGICAL STUDIO STAGE GEOMETRY (560 × 208, rendered at 2x–3x Retina DPR)
// =====================================================================
const W = 560;
const H = 208;

const BRIDGE_X = 46;
const NECK_LEFT_X = 198;
const NUT_X = 500;
const NECK_TOP_Y = 46;
const NECK_BOTTOM_Y = 126;
const STRING_YS = [53, 66.2, 79.4, 92.6, 105.8, 119] as const; // 6E (top) -> 1e (bottom)
const STRING_WIDTHS = [2.75, 2.35, 1.98, 1.62, 1.28, 1.0] as const;
const MID_Y = 86;

const FRET_LABELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function fretToX(fret: number): number {
  const clamped = Math.max(0, Math.min(12, fret));
  if (clamped === 0) return NUT_X;
  const decay = 0.945;
  const ratio = 1 - Math.pow(decay, clamped);
  const maxRatio = 1 - Math.pow(decay, 12);
  return NUT_X - (ratio / maxRatio) * (NUT_X - NECK_LEFT_X);
}

function fretPressX(fret: number): number {
  if (fret <= 0) return NUT_X + 14;
  const wF = fretToX(fret);
  const wP = fretToX(fret - 1);
  return wF + (wP - wF) * 0.34;
}

function fretCenterX(fret: number): number {
  if (fret <= 0) return NUT_X + 14;
  return (fretToX(fret) + fretToX(fret - 1)) * 0.5;
}

const FRET_WIRE_XS = Array.from({ length: 13 }, (_, i) => fretToX(i));

// Subtle overhead-studio 3D projection: z=0 on fretboard, z>0 rises toward camera
function proj(x: number, y: number, z: number): { x: number; y: number } {
  return {
    x: x + (x - 280) * (z * 0.0008),
    y: y + z * 0.2,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface Vec2 {
  x: number;
  y: number;
}
interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface FingerPose3D {
  mcp: Vec3;
  pip: Vec3;
  dip: Vec3;
  tip: Vec3;
  pressed: boolean;
  color: string;
  label: string;
  fret: number;
  widthScale: number;
}

function lerpVec3(a: Vec3, b: Vec3, k: number): Vec3 {
  return {
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    z: lerp(a.z, b.z, k),
  };
}

function evalCubic(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

// =====================================================================
// SEAMLESS CONTINUOUS REAL-SKIN FINGER ENGINE (ZERO BLACK JOINT RINGS!)
// =====================================================================

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Renders ONE continuous, anatomically tapered fleshy finger silhouette along a cubic spine
 * from base (p0) through mid-joints (p1, p2) to fingertip (p3) — completely eliminating
 * segmented capsule seams and dark joint rings!
 */
function drawContinuousFleshyFinger(
  ctx: CanvasRenderingContext2D,
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  rBase: number,
  rMid: number,
  rTip: number,
  options: {
    shade?: 'bright' | 'normal' | 'recessed';
    drawCreases?: boolean;
    drawNail?: boolean;
    nailScale?: number;
    castShadow?: boolean;
  } = {}
) {
  const {
    shade = 'normal',
    drawCreases = true,
    drawNail = true,
    nailScale = 1,
    castShadow = false,
  } = options;

  const STEPS = 18;
  const spine: Vec2[] = [];
  const radii: number[] = [];

  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    spine.push(evalCubic(p0, p1, p2, p3, t));
    // Smooth organic taper with very subtle natural joint fullness at PIP (~0.46) and fleshy pad near tip
    const baseTaper =
      t < 0.5
        ? lerp(rBase, rMid, t * 2)
        : lerp(rMid, rTip, (t - 0.5) * 2);
    const pipSwell = Math.exp(-Math.pow((t - 0.45) / 0.14, 2)) * (rMid * 0.06);
    const padSwell = Math.exp(-Math.pow((t - 0.9) / 0.12, 2)) * (rTip * 0.05);
    radii.push(baseTaper + pipSwell + padSwell);
  }

  // Compute smooth unit normals along spine
  const leftPts: Vec2[] = [];
  const rightPts: Vec2[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(STEPS, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;
    const r = radii[i];
    leftPts.push({ x: spine[i].x + nx * r, y: spine[i].y + ny * r });
    rightPts.push({ x: spine[i].x - nx * r, y: spine[i].y - ny * r });
  }

  // Tip tangent angle for smooth semi-circular rounded fingertip pad
  const tipPrev = spine[STEPS - 1];
  const tipEnd = spine[STEPS];
  const tipAngle = Math.atan2(tipEnd.y - tipPrev.y, tipEnd.x - tipPrev.x);
  const baseAngle = Math.atan2(spine[1].y - spine[0].y, spine[1].x - spine[0].x);

  // Build ONE unified organic contour path
  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i <= STEPS; i++) {
      ctx.lineTo(leftPts[i].x, leftPts[i].y);
    }
    // Rounded fingertip cap sweeping smoothly from leftPts[STEPS] around tipEnd to rightPts[STEPS]
    const tipCapSteps = 8;
    const startA = Math.atan2(leftPts[STEPS].y - tipEnd.y, leftPts[STEPS].x - tipEnd.x);
    for (let k = 1; k < tipCapSteps; k++) {
      const a = startA - (Math.PI * k) / tipCapSteps;
      ctx.lineTo(tipEnd.x + Math.cos(a) * rTip, tipEnd.y + Math.sin(a) * rTip);
    }
    for (let i = STEPS; i >= 0; i--) {
      ctx.lineTo(rightPts[i].x, rightPts[i].y);
    }
    // Rounded base cap blending into palm
    const baseStartA = Math.atan2(rightPts[0].y - spine[0].y, rightPts[0].x - spine[0].x);
    for (let k = 1; k < 6; k++) {
      const a = baseStartA - (Math.PI * k) / 6;
      ctx.lineTo(spine[0].x + Math.cos(a) * rBase, spine[0].y + Math.sin(a) * rBase);
    }
    ctx.closePath();
  };

  // Optional soft contact drop shadow beneath right-hand fingers
  if (castShadow) {
    ctx.save();
    tracePath();
    ctx.shadowColor = 'rgba(20, 10, 5, 0.34)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 2.5;
    ctx.shadowOffsetY = 4.5;
    ctx.fillStyle = 'rgba(0,0,0,0.01)';
    ctx.fill();
    ctx.restore();
  }

  // Compute average cross-axis vector aligned with studio key light (top-left)
  const midSpine = spine[Math.floor(STEPS * 0.5)];
  const avgDx = tipEnd.x - spine[0].x;
  const avgDy = tipEnd.y - spine[0].y;
  const avgLen = Math.hypot(avgDx, avgDy) || 1;
  let lx = -avgDy / avgLen;
  let ly = avgDx / avgLen;
  if (lx * -0.75 + ly * -0.65 < 0) {
    lx = -lx;
    ly = -ly;
  }

  const crossSpan = Math.max(rBase, rMid) * 1.15;
  const grad = ctx.createLinearGradient(
    midSpine.x + lx * crossSpan,
    midSpine.y + ly * crossSpan,
    midSpine.x - lx * crossSpan,
    midSpine.y - ly * crossSpan
  );

  if (shade === 'recessed') {
    grad.addColorStop(0, '#F3CEB9');
    grad.addColorStop(0.28, '#E4B195');
    grad.addColorStop(0.62, '#CA8C6E');
    grad.addColorStop(0.88, '#AE7055');
    grad.addColorStop(1, '#BE8267');
  } else if (shade === 'bright') {
    grad.addColorStop(0, '#FFEDE2');
    grad.addColorStop(0.24, '#F7CFB5');
    grad.addColorStop(0.58, '#E3A788');
    grad.addColorStop(0.86, '#C38264');
    grad.addColorStop(1, '#D59A7E');
  } else {
    grad.addColorStop(0, '#FFE8D9');
    grad.addColorStop(0.25, '#F4C8AD');
    grad.addColorStop(0.58, '#DF9F7F');
    grad.addColorStop(0.86, '#BE7D5F');
    grad.addColorStop(1, '#CF9378');
  }

  // Fill seamless fleshy silhouette
  ctx.save();
  tracePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle longitudinal shading along finger (slightly warmer/brighter on raised dorsal PIP crown, softly deeper near base)
  ctx.clip();
  const longGrad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
  longGrad.addColorStop(0, 'rgba(130, 68, 42, 0.16)');
  longGrad.addColorStop(0.45, 'rgba(255, 242, 232, 0.16)');
  longGrad.addColorStop(0.78, 'rgba(225, 130, 96, 0.12)');
  longGrad.addColorStop(1, 'rgba(255, 235, 224, 0.12)');
  ctx.fillStyle = longGrad;
  ctx.fillRect(
    Math.min(p0.x, p1.x, p2.x, p3.x) - 22,
    Math.min(p0.y, p1.y, p2.y, p3.y) - 22,
    Math.abs(Math.max(p0.x, p1.x, p2.x, p3.x) - Math.min(p0.x, p1.x, p2.x, p3.x)) + 44,
    Math.abs(Math.max(p0.y, p1.y, p2.y, p3.y) - Math.min(p0.y, p1.y, p2.y, p3.y)) + 44
  );

  // Delicate key-light skin sheen running continuously down the lit side of the finger
  ctx.beginPath();
  for (let i = 1; i < STEPS - 1; i++) {
    const sx = spine[i].x + lx * radii[i] * 0.34;
    const sy = spine[i].y + ly * radii[i] * 0.34;
    if (i === 1) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.strokeStyle = shade === 'recessed' ? 'rgba(255, 242, 234, 0.14)' : 'rgba(255, 248, 242, 0.32)';
  ctx.lineWidth = Math.max(1.4, rMid * 0.32);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Ultra-subtle warm sienna knuckle skin-fold whispers (NEVER black rings, strictly interior!)
  if (drawCreases) {
    for (const frac of [0.44, 0.74]) {
      const idx = Math.round(STEPS * frac);
      const pt = spine[idx];
      const prev = spine[Math.max(0, idx - 1)];
      const next = spine[Math.min(STEPS, idx + 1)];
      const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
      const rad = radii[idx];

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);

      // Soft warm subsurface blush on knuckle
      const blush = ctx.createRadialGradient(0, 0, 0.5, 0, 0, rad * 0.9);
      blush.addColorStop(0, 'rgba(210, 112, 86, 0.12)');
      blush.addColorStop(1, 'rgba(210, 112, 86, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.9, 0, Math.PI * 2);
      ctx.fill();

      // Delicate warm sienna crease arcs strictly inside inner 48% width
      const half = rad * 0.44;
      ctx.lineCap = 'round';
      for (const off of [-1.0, 1.1]) {
        ctx.beginPath();
        ctx.moveTo(off, -half);
        ctx.quadraticCurveTo(off + 0.9, 0, off, half);
        ctx.strokeStyle = 'rgba(148, 82, 54, 0.22)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // Whisper-soft warm contour edge (low-alpha sienna, never dark cartoon outline)
  tracePath();
  ctx.strokeStyle = 'rgba(116, 62, 40, 0.24)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Natural Sculpted Fingernail at tip!
  if (drawNail) {
    const nailX = tipEnd.x - Math.cos(tipAngle) * (rTip * 0.14);
    const nailY = tipEnd.y - Math.sin(tipAngle) * (rTip * 0.14);
    drawFingernail(ctx, nailX, nailY, tipAngle, rTip * 1.16 * nailScale, rTip * 0.92 * nailScale);
  }

  void baseAngle;
}

/** Draw a natural trimmed human fingernail with translucent rosy bed, lunula, white edge & specular */
function drawFingernail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  len: number,
  wid: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);

  // Soft cuticle groove
  ctx.beginPath();
  ctx.ellipse(-len * 0.04, 0, len * 0.52, wid * 0.51, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(155, 86, 64, 0.22)';
  ctx.fill();

  const nailGrad = ctx.createLinearGradient(-len * 0.48, -wid * 0.35, len * 0.48, wid * 0.35);
  nailGrad.addColorStop(0, '#F9E0D6'); // soft pale lunula
  nailGrad.addColorStop(0.28, '#F2C1B3'); // healthy rosy nail bed
  nailGrad.addColorStop(0.76, '#F6D0C5');
  nailGrad.addColorStop(0.92, '#FFF7F2'); // clean trimmed free edge
  nailGrad.addColorStop(1, '#FFFFFF');

  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.48, wid * 0.46, 0, 0, Math.PI * 2);
  ctx.fillStyle = nailGrad;
  ctx.fill();

  // Crisp subtle studio catchlight
  ctx.beginPath();
  ctx.ellipse(-len * 0.04, -wid * 0.16, len * 0.26, wid * 0.11, -0.08, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.fill();

  ctx.restore();
}

// =====================================================================
// OFFSCREEN STATIC GUITAR + ROSEWOOD FRETBOARD STUDIO PLATE GENERATOR
// =====================================================================
function buildGuitarBackdropPlate(isElectric: boolean, dpr: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.round(W * dpr);
  off.height = Math.round(H * dpr);
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  ctx.scale(dpr, dpr);

  // 1. Dark Studio Tabletop / Stage Ambient Backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isElectric) {
    bg.addColorStop(0, '#09111F');
    bg.addColorStop(0.55, '#111E36');
    bg.addColorStop(1, '#0C1424');
  } else {
    bg.addColorStop(0, '#17110E');
    bg.addColorStop(0.55, '#241A15');
    bg.addColorStop(1, '#140E0C');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const spot = ctx.createRadialGradient(255, 86, 20, 260, 92, 260);
  spot.addColorStop(0, isElectric ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 224, 185, 0.09)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // 2. Guitar Body (Acoustic Spruce Dreadnought OR Metallic Ocean Stratocaster)
  ctx.save();
  if (isElectric) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.moveTo(4, 20);
    ctx.quadraticCurveTo(84, 2, 168, 22);
    ctx.quadraticCurveTo(203, 30, 203, 50);
    ctx.lineTo(203, 128);
    ctx.quadraticCurveTo(203, 155, 166, 165);
    ctx.quadraticCurveTo(88, 184, 4, 166);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(10, 12, 195, 174);
    bodyGrad.addColorStop(0, '#38BDF8');
    bodyGrad.addColorStop(0.32, '#0284C7');
    bodyGrad.addColorStop(0.72, '#0369A1');
    bodyGrad.addColorStop(1, '#082F49');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.save();
    ctx.clip();
    const bevel = ctx.createLinearGradient(0, 10, 140, 90);
    bevel.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
    bevel.addColorStop(0.45, 'rgba(186, 230, 253, 0.08)');
    bevel.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bevel;
    ctx.fillRect(0, 0, 210, 180);
    ctx.restore();

    // 3-Ply Vintage White Pickguard
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.5;
    ctx.beginPath();
    ctx.moveTo(74, 29);
    ctx.quadraticCurveTo(156, 27, 192, 46);
    ctx.lineTo(192, 134);
    ctx.quadraticCurveTo(158, 154, 88, 146);
    ctx.quadraticCurveTo(66, 114, 74, 29);
    ctx.closePath();
    const pgGrad = ctx.createLinearGradient(74, 30, 192, 148);
    pgGrad.addColorStop(0, '#F8FAFC');
    pgGrad.addColorStop(0.6, '#EDF2F7');
    pgGrad.addColorStop(1, '#DCE4EE');
    ctx.fillStyle = pgGrad;
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    for (const [sx, sy] of [[84, 38], [140, 35], [184, 52], [184, 128], [138, 143], [88, 138]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx - 0.4, sy - 0.4, 0.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    for (const px of [98, 129, 160]) {
      drawRoundedRectPath(ctx, px, 43, 15, 86, 7);
      const puGrad = ctx.createLinearGradient(px, 43, px + 15, 43);
      puGrad.addColorStop(0, '#F1F5F9');
      puGrad.addColorStop(0.5, '#FFFFFF');
      puGrad.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = puGrad;
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      for (const sy of STRING_YS) {
        ctx.beginPath();
        ctx.arc(px + 7.5, sy, 2.3, 0, Math.PI * 2);
        const poleGrad = ctx.createRadialGradient(px + 6.8, sy - 0.8, 0.4, px + 7.5, sy, 2.4);
        poleGrad.addColorStop(0, '#F8FAFC');
        poleGrad.addColorStop(0.55, '#64748B');
        poleGrad.addColorStop(1, '#1E293B');
        ctx.fillStyle = poleGrad;
        ctx.fill();
      }
    }

    drawRoundedRectPath(ctx, 32, 42, 24, 88, 3);
    const brGrad = ctx.createLinearGradient(32, 42, 56, 42);
    brGrad.addColorStop(0, '#94A3B8');
    brGrad.addColorStop(0.45, '#F1F5F9');
    brGrad.addColorStop(1, '#64748B');
    ctx.fillStyle = brGrad;
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.stroke();
    for (const sy of STRING_YS) {
      drawRoundedRectPath(ctx, 40, sy - 4.5, 11, 9, 1.5);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.moveTo(2, 16);
    ctx.quadraticCurveTo(96, -2, 184, 22);
    ctx.quadraticCurveTo(208, 30, 208, 52);
    ctx.lineTo(208, 130);
    ctx.quadraticCurveTo(208, 156, 180, 166);
    ctx.quadraticCurveTo(92, 184, 2, 166);
    ctx.closePath();

    const spruce = ctx.createRadialGradient(132, 84, 16, 110, 88, 165);
    spruce.addColorStop(0, '#F6D7A4');
    spruce.addColorStop(0.48, '#E4B16B');
    spruce.addColorStop(0.84, '#BC7C3B');
    spruce.addColorStop(1, '#874D1E');
    ctx.fillStyle = spruce;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.save();
    ctx.clip();
    for (let gy = 4; gy < 182; gy += 2.6) {
      const alpha = 0.045 + Math.abs(Math.sin(gy * 0.47)) * 0.055;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(65, gy + Math.sin(gy * 0.13) * 1.4, 140, gy - Math.cos(gy * 0.11) * 1.4, 212, gy);
      ctx.strokeStyle = gy % 5.2 < 2.6 ? `rgba(110, 56, 16, ${alpha})` : `rgba(255, 240, 208, ${alpha * 0.7})`;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    const varnish = ctx.createLinearGradient(15, 10, 175, 165);
    varnish.addColorStop(0, 'rgba(255, 248, 232, 0.22)');
    varnish.addColorStop(0.4, 'rgba(255, 248, 232, 0)');
    varnish.addColorStop(0.75, 'rgba(42, 18, 6, 0.16)');
    varnish.addColorStop(1, 'rgba(20, 8, 2, 0.34)');
    ctx.fillStyle = varnish;
    ctx.fillRect(0, 0, 212, 186);

    ctx.beginPath();
    ctx.moveTo(6, 21);
    ctx.quadraticCurveTo(96, 4, 180, 27);
    ctx.quadraticCurveTo(202, 34, 202, 54);
    ctx.lineTo(202, 128);
    ctx.quadraticCurveTo(202, 151, 176, 160);
    ctx.quadraticCurveTo(92, 178, 6, 160);
    ctx.strokeStyle = 'rgba(255, 245, 224, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(116, 127);
    ctx.quadraticCurveTo(154, 124, 180, 146);
    ctx.quadraticCurveTo(164, 164, 124, 158);
    ctx.quadraticCurveTo(106, 147, 116, 127);
    ctx.closePath();
    const tort = ctx.createLinearGradient(112, 125, 176, 160);
    tort.addColorStop(0, '#5A1B0C');
    tort.addColorStop(0.42, '#8F3212');
    tort.addColorStop(0.7, '#3D1006');
    tort.addColorStop(1, '#260803');
    ctx.fillStyle = tort;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 180, 0.18)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    const shX = 136;
    const shY = 86;
    ctx.beginPath();
    ctx.arc(shX, shY, 43.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#3B1C0A';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(shX, shY, 40.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#F5DFB6';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(shX, shY, 37.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#52250D';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const holeGrad = ctx.createRadialGradient(shX - 8, shY - 8, 6, shX, shY, 35);
    holeGrad.addColorStop(0, '#1B0E07');
    holeGrad.addColorStop(0.7, '#0E0704');
    holeGrad.addColorStop(1, '#060301');
    ctx.beginPath();
    ctx.arc(shX, shY, 34.5, 0, Math.PI * 2);
    ctx.fillStyle = holeGrad;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(shX, shY, 34.5, -Math.PI * 0.78, Math.PI * 0.12);
    ctx.strokeStyle = 'rgba(218, 165, 102, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2;
    drawRoundedRectPath(ctx, 32, 42, 22, 88, 4);
    const ebGrad = ctx.createLinearGradient(32, 42, 54, 42);
    ebGrad.addColorStop(0, '#2C150A');
    ebGrad.addColorStop(0.5, '#462413');
    ebGrad.addColorStop(1, '#1E0E06');
    ctx.fillStyle = ebGrad;
    ctx.fill();
    ctx.restore();

    drawRoundedRectPath(ctx, 46, 48, 3.4, 76, 1.5);
    ctx.fillStyle = '#FFFDF5';
    ctx.fill();
    for (const sy of STRING_YS) {
      ctx.beginPath();
      ctx.arc(38.5, sy, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#F7EFE0';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(38.5, sy, 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#29150A';
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Rosewood Fretboard
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  drawRoundedRectPath(ctx, NECK_LEFT_X, NECK_TOP_Y, NUT_X - NECK_LEFT_X + 4, NECK_BOTTOM_Y - NECK_TOP_Y, 2.5);
  const rwGrad = ctx.createLinearGradient(0, NECK_TOP_Y, 0, NECK_BOTTOM_Y);
  rwGrad.addColorStop(0, '#29150D');
  rwGrad.addColorStop(0.24, '#472617');
  rwGrad.addColorStop(0.5, '#59321F');
  rwGrad.addColorStop(0.78, '#3B1F13');
  rwGrad.addColorStop(1, '#21100A');
  ctx.fillStyle = rwGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, NECK_LEFT_X, NECK_TOP_Y, NUT_X - NECK_LEFT_X + 4, NECK_BOTTOM_Y - NECK_TOP_Y, 2.5);
  ctx.clip();
  for (let i = 0; i < 42; i++) {
    const gy = NECK_TOP_Y + ((i * 1.97) % (NECK_BOTTOM_Y - NECK_TOP_Y));
    const gx = NECK_LEFT_X + ((i * 53) % 240);
    const gl = 28 + ((i * 37) % 90);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + gl, gy + (i % 2 === 0 ? 0.6 : -0.5));
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(20, 8, 4, 0.28)' : 'rgba(130, 76, 46, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = '#E8D5B7';
  ctx.fillRect(NECK_LEFT_X, NECK_TOP_Y - 1.5, NUT_X - NECK_LEFT_X + 4, 2);
  ctx.fillRect(NECK_LEFT_X, NECK_BOTTOM_Y - 0.5, NUT_X - NECK_LEFT_X + 4, 2);

  const drawPearlDot = (cx: number, cy: number, r: number) => {
    const pg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0.4, cx, cy, r);
    pg.addColorStop(0, '#FFFFFF');
    pg.addColorStop(0.55, '#E2E8F0');
    pg.addColorStop(1, '#94A3B8');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  for (const f of [3, 5, 7, 9]) {
    drawPearlDot(fretCenterX(f), (NECK_TOP_Y + NECK_BOTTOM_Y) * 0.5, 3.3);
  }
  drawPearlDot(fretCenterX(12), NECK_TOP_Y + 20, 3.0);
  drawPearlDot(fretCenterX(12), NECK_BOTTOM_Y - 20, 3.0);

  FRET_WIRE_XS.forEach((fx, idx) => {
    if (idx === 0) {
      drawRoundedRectPath(ctx, fx - 2.6, NECK_TOP_Y - 1.5, 6.2, NECK_BOTTOM_Y - NECK_TOP_Y + 3, 1.4);
      const nutGrad = ctx.createLinearGradient(fx - 2.6, 0, fx + 3.6, 0);
      nutGrad.addColorStop(0, '#E8DEC8');
      nutGrad.addColorStop(0.45, '#FFFDF7');
      nutGrad.addColorStop(1, '#CFC0A3');
      ctx.fillStyle = nutGrad;
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(fx + 0.9, NECK_TOP_Y, 1.3, NECK_BOTTOM_Y - NECK_TOP_Y);
      const wireGrad = ctx.createLinearGradient(fx - 1.1, 0, fx + 1.2, 0);
      wireGrad.addColorStop(0, '#64748B');
      wireGrad.addColorStop(0.42, '#F8FAFC');
      wireGrad.addColorStop(0.85, '#94A3B8');
      wireGrad.addColorStop(1, '#475569');
      ctx.fillStyle = wireGrad;
      ctx.fillRect(fx - 1.0, NECK_TOP_Y, 2.1, NECK_BOTTOM_Y - NECK_TOP_Y);
    }
  });

  const hsGrad = ctx.createLinearGradient(NUT_X + 3, 0, NUT_X + 24, 0);
  hsGrad.addColorStop(0, isElectric ? '#C9A26B' : '#2E180D');
  hsGrad.addColorStop(1, 'rgba(20, 12, 8, 0)');
  ctx.fillStyle = hsGrad;
  ctx.fillRect(NUT_X + 3.5, NECK_TOP_Y + 1, 20, NECK_BOTTOM_Y - NECK_TOP_Y - 2);

  return off;
}

// =====================================================================
// REAL GUITARIST LEFT-HAND KINEMATICS (Palm Tucked Under Neck + 1-Finger-Per-Fret Arch!)
// =====================================================================
function computeLeftHandTarget(activeNotes: ActiveGuitarNote[], isBarre: boolean) {
  const fretted = activeNotes.filter((n) => n.f > 0);
  const minF = fretted.length > 0 ? Math.min(...fretted.map((n) => n.f)) : 1;

  const pressedMap = new Map<
    number,
    { s: number; f: number; tipX: number; tipY: number; color: string; label: string }
  >();
  let baseFretSum = 0;
  let baseFretCnt = 0;
  let highestStringY = 104;

  fretted.forEach((n) => {
    const fNum =
      n.finger && n.finger >= 1 && n.finger <= 4
        ? n.finger
        : Math.min(4, Math.max(1, n.f - minF + 1));
    const color = n.harmonic ? '#38BDF8' : FINGER_COLORS[fNum]?.hex || '#FA2D48';
    const tipX = n.harmonic ? fretToX(n.f) : fretPressX(n.f);
    const tipY = STRING_YS[n.s] ?? 80;
    highestStringY = Math.min(highestStringY, tipY);
    if (!pressedMap.has(fNum)) {
      pressedMap.set(fNum, {
        s: n.s,
        f: n.f,
        tipX,
        tipY,
        color,
        label: n.harmonic ? '◇' : String(fNum),
      });
    }
    baseFretSum += n.f - (fNum - 1);
    baseFretCnt += 1;
  });

  const baseFret =
    baseFretCnt > 0 ? Math.max(1, Math.min(9, Math.round(baseFretSum / baseFretCnt))) : 1;

  // Dynamic palm elevation: tucked cleanly under the bottom neck binding!
  // Rises naturally when reaching bass strings (5弦/6弦) so fingers stay anatomically proportional!
  const reachLift = fretted.length > 0 ? Math.max(0, (104 - highestStringY) * 0.42) : 6;
  const boxRightX = fretPressX(baseFret);
  const boxLeftX = fretPressX(Math.min(12, baseFret + 3));
  const palmX = Math.max(236, Math.min(454, (boxRightX + boxLeftX) * 0.5));
  const palmY = 144 - reachLift; // tucked up behind lower neck edge (122..144) — NO low stop-sign void!
  const thumbX = Math.max(218, Math.min(484, fretPressX(Math.min(12, baseFret + 1))));

  // Realistic human finger widths (Index=1 on right .. Pinky=4 on left)
  const widthScales = [1.02, 1.07, 0.99, 0.85];
  const fingers: FingerPose3D[] = ([1, 2, 3, 4] as const).map((fNum, idx) => {
    const homeFret = Math.min(12, baseFret + (fNum - 1));
    const homeX = fretPressX(homeFret);
    // MCP knuckles align closely beneath their home fret (1-finger-per-fret guitarist hand box!)
    const mcpX = lerp(palmX + (2.5 - fNum) * 16.5, homeX, 0.45);
    const mcpY = palmY - 12 + Math.abs(fNum - 2.2) * 2.8 + (fNum === 4 ? 3 : 0);
    const mcp: Vec3 = { x: mcpX, y: mcpY, z: 14 };

    const hit = pressedMap.get(fNum);
    if (hit) {
      const tip: Vec3 = { x: hit.tipX, y: hit.tipY, z: 0 };
      const reach = Math.max(16, mcpY - hit.tipY);
      const archZ = isBarre && fNum === 1 ? 6 : Math.min(28, 14 + reach * 0.24);
      const lateralCurve = fNum === 4 ? -4.5 : fNum === 1 ? 4.5 : (2.5 - fNum) * 1.5;
      const pip: Vec3 = {
        x: lerp(mcp.x, tip.x, 0.42) + lateralCurve,
        y: lerp(mcp.y, tip.y, 0.46),
        z: archZ,
      };
      const dip: Vec3 = {
        x: lerp(mcp.x, tip.x, 0.78) + lateralCurve * 0.4,
        y: lerp(mcp.y, tip.y, 0.78),
        z: isBarre && fNum === 1 ? 3 : Math.max(8, archZ * 0.5),
      };
      return {
        mcp,
        pip,
        dip,
        tip,
        pressed: true,
        color: hit.color,
        label: hit.label,
        fret: hit.f,
        widthScale: widthScales[idx],
      };
    }

    // Authentic 1-finger-per-fret hovering arch OVER the lower fretboard strings (frets base..base+3)!
    // Middle/Ring naturally reach slightly higher over the board than shorter Index/Pinky
    const hoverStringY =
      fretted.length > 0
        ? Math.min(108, Math.max(76, highestStringY + 18 + (fNum === 1 ? 6 : fNum === 2 ? 0 : fNum === 3 ? 2 : 10)))
        : fNum === 1
          ? 100
          : fNum === 2
            ? 90
            : fNum === 3
              ? 93
              : 105;
    const tip: Vec3 = { x: homeX, y: hoverStringY, z: 12 };
    const lateralCurve = fNum === 4 ? -3 : fNum === 1 ? 3 : 0;
    const pip: Vec3 = {
      x: lerp(mcp.x, tip.x, 0.46) + lateralCurve,
      y: lerp(mcp.y, tip.y, 0.5),
      z: 24,
    };
    const dip: Vec3 = {
      x: lerp(mcp.x, tip.x, 0.78) + lateralCurve * 0.4,
      y: lerp(mcp.y, tip.y, 0.8),
      z: 18,
    };
    return {
      mcp,
      pip,
      dip,
      tip,
      pressed: false,
      color: FINGER_COLORS[fNum]?.hex || '#94A3B8',
      label: String(fNum),
      fret: homeFret,
      widthScale: widthScales[idx],
    };
  });

  return { palmX, palmY, thumbX, fingers };
}

// =====================================================================
// MAIN 60FPS REAL-HANDS STUDIO CANVAS COMPONENT
// =====================================================================
export const RealHandsFretboardCanvas: React.FC<RealHandsFretboardCanvasProps> = ({
  guitarType,
  playing,
  activeNotes,
  pluckedStrings,
  rightAction,
  actionTrigger,
  isBarre = false,
  compact = false,
  lang,
  t,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const plateRef = useRef<{ isElectric: boolean; dpr: number; canvas: HTMLCanvasElement } | null>(null);

  const isElectric = guitarType === 'electric';
  const usesPick =
    isElectric ||
    rightAction === 'strum-down' ||
    rightAction === 'strum-down-accent' ||
    rightAction === 'strum-up' ||
    rightAction === 'strum-up-accent' ||
    rightAction === 'chuck' ||
    rightAction === 'palm-mute';

  const stateRef = useRef({
    isElectric,
    usesPick,
    playing,
    isBarre,
    activeNotes,
    rightAction,
    lang,
    t,
    stringAmp: [0, 0, 0, 0, 0, 0],
    stringPhase: [0, 1.1, 2.2, 3.3, 4.4, 5.5],
    leftTarget: computeLeftHandTarget(activeNotes, isBarre),
    leftCurrent: computeLeftHandTarget(activeNotes, isBarre),
    rightY: MID_Y,
    rightTargetY: MID_Y,
    rightRestY: MID_Y,
    thumbStroke: 0,
    fingerCurl: [0, 0, 0],
    trailAlpha: 0,
    trailDir: 'down' as 'down' | 'up',
    ripple: { r: 6, alpha: 0, y: MID_Y, color: '#FA2D48' },
  });

  useEffect(() => {
    const st = stateRef.current;
    st.isElectric = isElectric;
    st.usesPick = usesPick;
    st.playing = playing;
    st.isBarre = isBarre;
    st.activeNotes = activeNotes;
    st.rightAction = rightAction;
    st.lang = lang;
    st.t = t;
    st.leftTarget = computeLeftHandTarget(activeNotes, isBarre);
  }, [isElectric, usesPick, playing, isBarre, activeNotes, rightAction, lang, t]);

  useEffect(() => {
    if (actionTrigger <= 0) return;
    const st = stateRef.current;

    const strings =
      pluckedStrings.length > 0
        ? pluckedStrings
        : activeNotes.length > 0
          ? activeNotes.map((n) => n.s)
          : [];

    const isAccent = rightAction === 'strum-down-accent' || rightAction === 'strum-up-accent';
    const isMuted = rightAction === 'chuck' || rightAction === 'palm-mute';
    const baseAmp = isMuted ? 1.8 : isAccent ? 5.6 : 4.2;

    strings.forEach((s) => {
      if (s >= 0 && s < 6) {
        st.stringAmp[s] = Math.min(6.0, Math.max(st.stringAmp[s], baseAmp));
        st.stringPhase[s] = 0;
      }
    });

    const avgY =
      strings.length > 0
        ? strings.reduce((acc, s) => acc + (STRING_YS[s] ?? MID_Y), 0) / strings.length
        : MID_Y;

    if (rightAction === 'strum-down' || rightAction === 'strum-down-accent' || rightAction === 'slide') {
      st.rightRestY = MID_Y + 4;
      st.rightY = STRING_YS[0] - 8;
      st.rightTargetY = STRING_YS[5] + 10;
      st.trailAlpha = isAccent ? 0.88 : 0.62;
      st.trailDir = 'down';
      st.ripple = { r: 7, alpha: 0.78, y: MID_Y + 4, color: isAccent ? '#FA2D48' : '#FF9500' };
    } else if (rightAction === 'strum-up' || rightAction === 'strum-up-accent') {
      st.rightRestY = MID_Y - 4;
      st.rightY = STRING_YS[5] + 10;
      st.rightTargetY = STRING_YS[0] - 6;
      st.trailAlpha = isAccent ? 0.84 : 0.58;
      st.trailDir = 'up';
      st.ripple = { r: 7, alpha: 0.72, y: MID_Y - 4, color: '#06B6D4' };
    } else if (rightAction === 'chuck' || rightAction === 'palm-mute' || rightAction === 'slap') {
      st.rightRestY = MID_Y;
      st.rightY = MID_Y - 6;
      st.rightTargetY = MID_Y + 6;
      st.thumbStroke = rightAction === 'slap' ? 1 : 0.35;
      st.trailAlpha = 0.38;
      st.trailDir = 'down';
      st.ripple = { r: 8, alpha: 0.82, y: MID_Y, color: '#F43F5E' };
    } else {
      st.rightRestY = avgY;
      const kick = rightAction === 'pick-bass' ? 5.5 : -5.0;
      st.rightY = avgY - kick * 0.45;
      st.rightTargetY = avgY + kick * 0.55;
      if (!st.usesPick) {
        strings.forEach((s) => {
          if (s <= 2) st.thumbStroke = 1.0;
          else if (s === 3) st.fingerCurl[0] = 1.0;
          else if (s === 4) st.fingerCurl[1] = 1.0;
          else if (s === 5) st.fingerCurl[2] = 1.0;
        });
      }
      st.ripple = {
        r: 6,
        alpha: 0.75,
        y: avgY,
        color: rightAction === 'pick-bass' ? '#F59E0B' : '#22D3EE',
      };
    }
  }, [actionTrigger, rightAction, pluckedStrings, activeNotes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 2, 3);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    let rafId = 0;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;

      if (
        !plateRef.current ||
        plateRef.current.isElectric !== st.isElectric ||
        plateRef.current.dpr !== dpr
      ) {
        plateRef.current = {
          isElectric: st.isElectric,
          dpr,
          canvas: buildGuitarBackdropPlate(st.isElectric, dpr),
        };
      }

      // ---- 1. Physics & Smooth Pose Interpolation ----
      const poseRate = 1 - Math.exp(-18 * dt);
      const lc = st.leftCurrent;
      const lt = st.leftTarget;
      lc.palmX = lerp(lc.palmX, lt.palmX, poseRate);
      lc.palmY = lerp(lc.palmY, lt.palmY, poseRate);
      lc.thumbX = lerp(lc.thumbX, lt.thumbX, poseRate);
      for (let i = 0; i < 4; i++) {
        const cf = lc.fingers[i];
        const tf = lt.fingers[i];
        cf.mcp = lerpVec3(cf.mcp, tf.mcp, poseRate);
        cf.pip = lerpVec3(cf.pip, tf.pip, poseRate);
        cf.dip = lerpVec3(cf.dip, tf.dip, poseRate);
        cf.tip = lerpVec3(cf.tip, tf.tip, poseRate);
        cf.pressed = tf.pressed;
        cf.color = tf.color;
        cf.label = tf.label;
        cf.fret = tf.fret;
      }

      st.rightY += (st.rightTargetY - st.rightY) * Math.min(1, dt * 19);
      st.rightTargetY += (st.rightRestY - st.rightTargetY) * Math.min(1, dt * 7.5);
      st.thumbStroke *= Math.pow(0.008, dt);
      for (let i = 0; i < 3; i++) {
        st.fingerCurl[i] *= Math.pow(0.006, dt);
      }

      for (let s = 0; s < 6; s++) {
        if (st.stringAmp[s] > 0.04) {
          st.stringPhase[s] += dt * (46 + s * 9);
          st.stringAmp[s] *= Math.pow(0.045, dt);
        } else {
          st.stringAmp[s] = 0;
        }
      }
      if (st.trailAlpha > 0.02) st.trailAlpha *= Math.pow(0.015, dt);
      else st.trailAlpha = 0;
      if (st.ripple.alpha > 0.02) {
        st.ripple.r += dt * 62;
        st.ripple.alpha *= Math.pow(0.03, dt);
      } else {
        st.ripple.alpha = 0;
      }

      const activeFretSet = new Set<number>();
      const openStringSet = new Set<number>();
      st.activeNotes.forEach((n) => {
        if (n.f > 0 && n.f <= 12) activeFretSet.add(n.f);
        if (n.f === 0) openStringSet.add(n.s);
      });

      // ---- 2. Blit Studio Guitar Plate ----
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(plateRef.current.canvas, 0, 0);
      ctx.scale(dpr, dpr);

      // ---- 3. Top Fret Number Ruler ("品位 12..1 空") ----
      drawRoundedRectPath(ctx, 158, 12, 34, 18, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#F1F5F9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.t('品位', 'Fret'), 175, 21.2);

      for (const f of FRET_LABELS) {
        const cx = fretCenterX(f);
        const isHot = activeFretSet.has(f);
        if (isHot) {
          const leftX = fretToX(f) + 1.2;
          const rightX = fretToX(f - 1) - 1.2;
          const colGrad = ctx.createLinearGradient(0, NECK_TOP_Y, 0, NECK_BOTTOM_Y);
          colGrad.addColorStop(0, 'rgba(250, 45, 72, 0.30)');
          colGrad.addColorStop(0.5, 'rgba(250, 45, 72, 0.18)');
          colGrad.addColorStop(1, 'rgba(250, 45, 72, 0.28)');
          ctx.fillStyle = colGrad;
          ctx.fillRect(leftX, NECK_TOP_Y + 0.5, Math.max(4, rightX - leftX), NECK_BOTTOM_Y - NECK_TOP_Y - 1);
        }

        const pillW = f >= 10 ? 15.6 : 18.4;
        drawRoundedRectPath(ctx, cx - pillW * 0.5, 12, pillW, 18, 5.5);
        ctx.fillStyle = isHot ? '#FA2D48' : 'rgba(15, 23, 42, 0.74)';
        ctx.fill();
        ctx.strokeStyle = isHot ? '#FFFFFF' : 'rgba(255, 255, 255, 0.20)';
        ctx.lineWidth = isHot ? 1.1 : 0.8;
        ctx.stroke();

        ctx.font = `900 ${f >= 10 ? 8.8 : 10}px ui-monospace, SFMono-Regular, Menlo, sans-serif`;
        ctx.fillStyle = isHot ? '#FFFFFF' : '#E2E8F0';
        ctx.fillText(String(f), cx, 21.4);
      }

      const hasOpen = openStringSet.size > 0;
      drawRoundedRectPath(ctx, NUT_X + 4, 12, 20, 18, 5.5);
      ctx.fillStyle = hasOpen ? '#10B981' : 'rgba(15, 23, 42, 0.74)';
      ctx.fill();
      ctx.strokeStyle = hasOpen ? '#FFFFFF' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '900 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(st.t('空', 'O'), NUT_X + 14, 21.4);

      // ---- 4. Right-Edge Open Badge (x=514) + String Labels (x=543) ----
      STRING_YS.forEach((sy, sIdx) => {
        const isOpenHit = openStringSet.has(sIdx);
        if (isOpenHit) {
          ctx.beginPath();
          ctx.arc(NUT_X + 14, sy, 6.4, 0, Math.PI * 2);
          ctx.fillStyle = '#10B981';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.font = '900 8.2px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('空', NUT_X + 14, sy + 0.4);
        }
        ctx.font = '800 10px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = isOpenHit ? '#34D399' : '#CBD5E1';
        ctx.fillText(`${6 - sIdx}弦`, 543, sy + 0.4);
      });

      // ---- 5. Soundhole / Pickup Ripple Ring ----
      if (st.ripple.alpha > 0.02) {
        ctx.beginPath();
        ctx.arc(136, st.ripple.y, st.ripple.r, 0, Math.PI * 2);
        ctx.strokeStyle = st.ripple.color;
        ctx.globalAlpha = st.ripple.alpha;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // ---- 6. 6 Realistic Metallic Strings + Soft Fretboard String Shadows ----
      STRING_YS.forEach((sy, sIdx) => {
        const amp = st.stringAmp[sIdx];
        const dy = amp > 0.04 ? Math.sin(st.stringPhase[sIdx]) * amp : 0;
        const midX = (BRIDGE_X + NUT_X) * 0.46;

        ctx.beginPath();
        ctx.moveTo(BRIDGE_X, sy + 2.2);
        if (amp > 0.04) ctx.quadraticCurveTo(midX, sy + 2.2 + dy * 0.8, NUT_X, sy + 2.2);
        else ctx.lineTo(NUT_X, sy + 2.2);
        ctx.strokeStyle = st.isElectric ? 'rgba(15, 23, 42, 0.28)' : 'rgba(12, 5, 2, 0.36)';
        ctx.lineWidth = STRING_WIDTHS[sIdx] + 0.8;
        ctx.stroke();

        if (amp > 0.04) {
          ctx.beginPath();
          ctx.moveTo(BRIDGE_X, sy);
          ctx.quadraticCurveTo(midX, sy + dy, NUT_X, sy);
          ctx.strokeStyle = sIdx <= 2 ? '#F59E0B' : '#38BDF8';
          ctx.globalAlpha = Math.min(0.82, amp / 4.0);
          ctx.lineWidth = STRING_WIDTHS[sIdx] + 4.4;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.beginPath();
        ctx.moveTo(BRIDGE_X, sy);
        if (amp > 0.04) ctx.quadraticCurveTo(midX, sy + dy, NUT_X, sy);
        else ctx.lineTo(NUT_X, sy);
        ctx.strokeStyle = st.isElectric
          ? sIdx <= 2
            ? '#94A3B8'
            : '#CBD5E1'
          : sIdx <= 2
            ? '#D9A760'
            : '#E2E8F0';
        ctx.lineWidth = STRING_WIDTHS[sIdx];
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(BRIDGE_X, sy - 0.45);
        if (amp > 0.04) ctx.quadraticCurveTo(midX, sy - 0.45 + dy, NUT_X, sy - 0.45);
        else ctx.lineTo(NUT_X, sy - 0.45);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = Math.max(0.45, STRING_WIDTHS[sIdx] * 0.28);
        ctx.stroke();
      });

      if (st.trailAlpha > 0.02) {
        ctx.beginPath();
        if (st.trailDir === 'down') {
          ctx.moveTo(138, 44);
          ctx.quadraticCurveTo(156, 86, 140, 128);
        } else {
          ctx.moveTo(140, 128);
          ctx.quadraticCurveTo(156, 86, 138, 44);
        }
        ctx.strokeStyle = '#FA2D48';
        ctx.globalAlpha = st.trailAlpha;
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // ---- 7. Luminous Contact Rings on Strings Directly Beneath Pressed Fingertips ----
      lc.fingers.forEach((fg) => {
        if (!fg.pressed) return;
        const tp = proj(fg.tip.x, fg.tip.y, 0);
        const halo = ctx.createRadialGradient(tp.x, tp.y, 2, tp.x, tp.y, 13.5);
        halo.addColorStop(0, fg.color);
        halo.addColorStop(0.52, `${fg.color}88`);
        halo.addColorStop(1, `${fg.color}00`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 13.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 7.6, 0, Math.PI * 2);
        ctx.strokeStyle = fg.color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });

      // =====================================================================
      // 8. REALISTIC ANATOMICAL LEFT HAND (Seamless Fleshy Fingers + Tucked Palm!)
      // =====================================================================
      // 8a. Back-of-neck Thumb Pad with neck-edge contact ambient occlusion + nail hint
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lc.thumbX - 11, NECK_TOP_Y - 1.5);
      ctx.quadraticCurveTo(lc.thumbX - 9, NECK_TOP_Y - 10, lc.thumbX - 1, NECK_TOP_Y - 10.5);
      ctx.quadraticCurveTo(lc.thumbX + 9, NECK_TOP_Y - 9.5, lc.thumbX + 11, NECK_TOP_Y - 1.5);
      ctx.closePath();
      const thGrad = ctx.createRadialGradient(lc.thumbX - 2, NECK_TOP_Y - 7, 1, lc.thumbX, NECK_TOP_Y - 4, 12);
      thGrad.addColorStop(0, '#F3C7AD');
      thGrad.addColorStop(0.6, '#D69A7B');
      thGrad.addColorStop(1, '#9A6046');
      ctx.fillStyle = thGrad;
      ctx.fill();
      // Subtle neck-edge ambient occlusion where thumb tucks behind neck
      const thAo = ctx.createLinearGradient(0, NECK_TOP_Y - 4.5, 0, NECK_TOP_Y - 1);
      thAo.addColorStop(0, 'rgba(30, 12, 4, 0)');
      thAo.addColorStop(1, 'rgba(24, 10, 4, 0.55)');
      ctx.fillStyle = thAo;
      ctx.fill();
      ctx.restore();

      // 8b. Soft Diffused Cast Shadows of All 4 Left Fingers onto Rosewood Fretboard
      ctx.save();
      lc.fingers.forEach((fg) => {
        const sMcp = { x: fg.mcp.x + fg.mcp.z * 0.2 + 3, y: fg.mcp.y + fg.mcp.z * 0.38 + 4 };
        const sPip = { x: fg.pip.x + fg.pip.z * 0.2 + 3, y: fg.pip.y + fg.pip.z * 0.38 + 4 };
        const sDip = { x: fg.dip.x + fg.dip.z * 0.18 + 2, y: fg.dip.y + fg.dip.z * 0.35 + 3 };
        const sTip = { x: fg.tip.x + fg.tip.z * 0.16 + 1.5, y: fg.tip.y + fg.tip.z * 0.32 + 2.5 };

        ctx.beginPath();
        ctx.moveTo(sMcp.x, sMcp.y);
        ctx.bezierCurveTo(sPip.x, sPip.y, sDip.x, sDip.y, sTip.x, sTip.y);
        ctx.strokeStyle = fg.pressed ? 'rgba(12, 4, 2, 0.36)' : 'rgba(12, 4, 2, 0.24)';
        ctx.lineWidth = 11 * fg.widthScale;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(8, 3, 1, 0.42)';
        ctx.shadowBlur = fg.pressed ? 6 : 11;
        ctx.stroke();
      });
      ctx.restore();

      // 8c. Tucked Natural Left Palm & Angled Wrist (cradling bottom of fretboard — NOT dangling in void!)
      ctx.save();
      const px = lc.palmX;
      const py = lc.palmY;
      // Only the rounded dorsal knuckle arch & angled forearm appear beneath the neck
      ctx.beginPath();
      ctx.moveTo(px - 26, H + 4);
      ctx.quadraticCurveTo(px - 32, py + 24, px - 36, py - 2);
      ctx.quadraticCurveTo(px - 37, py - 17, px - 14, py - 19);
      ctx.quadraticCurveTo(px + 12, py - 21, px + 32, py - 12);
      ctx.quadraticCurveTo(px + 38, py - 2, px + 34, py + 16);
      ctx.quadraticCurveTo(px + 31, py + 32, px + 30, H + 4);
      ctx.closePath();

      const palmGrad = ctx.createLinearGradient(px - 36, py - 20, px + 38, py + 38);
      palmGrad.addColorStop(0, '#F5CBB1');
      palmGrad.addColorStop(0.32, '#E5AD8E');
      palmGrad.addColorStop(0.68, '#C8886A');
      palmGrad.addColorStop(1, '#9E6248');
      ctx.fillStyle = palmGrad;
      ctx.fill();

      // Subtle shaded metacarpal ridge glow
      const palmLight = ctx.createRadialGradient(px - 6, py - 12, 4, px, py + 4, 38);
      palmLight.addColorStop(0, 'rgba(255, 240, 230, 0.26)');
      palmLight.addColorStop(0.6, 'rgba(215, 145, 115, 0.06)');
      palmLight.addColorStop(1, 'rgba(90, 44, 24, 0.22)');
      ctx.fillStyle = palmLight;
      ctx.fill();

      // Dark ribbed cuff framing bottom wrist softly
      ctx.beginPath();
      ctx.moveTo(px - 29, H - 10);
      ctx.quadraticCurveTo(px + 2, H - 16, px + 33, H - 10);
      ctx.lineTo(px + 36, H + 4);
      ctx.lineTo(px - 32, H + 4);
      ctx.closePath();
      const cuffGrad = ctx.createLinearGradient(px - 28, H - 16, px + 34, H + 2);
      cuffGrad.addColorStop(0, '#334155');
      cuffGrad.addColorStop(0.5, '#1E293B');
      cuffGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = cuffGrad;
      ctx.fill();
      ctx.restore();

      // 8d. Render All 4 Seamless Continuous Fleshy Left Fingers!
      const renderLeftFinger = (fg: FingerPose3D, idx: number) => {
        const ws = fg.widthScale;
        const pMcp = proj(fg.mcp.x, fg.mcp.y, fg.mcp.z);
        const pPip = proj(fg.pip.x, fg.pip.y, fg.pip.z);
        const pDip = proj(fg.dip.x, fg.dip.y, fg.dip.z);
        const pTip = proj(fg.tip.x, fg.tip.y, fg.tip.z);

        const rBase = 7.4 * ws;
        const rMid = 6.3 * ws;
        const rTip = 5.3 * ws;

        if (st.isBarre && idx === 0 && fg.pressed) {
          const barreTip = { x: pTip.x, y: NECK_TOP_Y + 6 };
          const b1 = { x: lerp(pMcp.x, barreTip.x, 0.35), y: lerp(pMcp.y, barreTip.y, 0.35) };
          const b2 = { x: lerp(pMcp.x, barreTip.x, 0.72), y: lerp(pMcp.y, barreTip.y, 0.72) };
          drawContinuousFleshyFinger(ctx, pMcp, b1, b2, barreTip, rBase, rMid * 1.04, rTip * 1.04, {
            shade: 'bright',
            drawCreases: true,
            drawNail: true,
          });
        } else {
          drawContinuousFleshyFinger(ctx, pMcp, pPip, pDip, pTip, rBase, rMid, rTip, {
            shade: fg.pressed ? 'bright' : 'recessed',
            drawCreases: true,
            drawNail: true,
            nailScale: fg.pressed ? 1.0 : 0.88,
          });
        }

        // Sleek compact finger-number badge paired closely near distal joint (never stranded far from pressed fret!)
        if (fg.pressed) {
          const badgeX = lerp(pDip.x, pTip.x, 0.22);
          const badgeY = lerp(pDip.y, pTip.y, 0.22) + 3;
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(badgeX, badgeY, 5.8, 0, Math.PI * 2);
          ctx.fillStyle = fg.color;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();

          ctx.font = '900 8.5px ui-monospace, SFMono-Regular, Menlo, sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fg.label, badgeX, badgeY + 0.35);
        }
      };

      // Painter order: resting fingers first, then pressed fingers cleanly in foreground
      lc.fingers.forEach((fg, idx) => {
        if (!fg.pressed) renderLeftFinger(fg, idx);
      });
      lc.fingers.forEach((fg, idx) => {
        if (fg.pressed) renderLeftFinger(fg, idx);
      });

      // =====================================================================
      // 9. REALISTIC FULL-SCALE RIGHT HAND (Fleshy Continuous Fingers + True Pick Sandwich / P-i-m-a!)
      // =====================================================================
      ctx.save();
      const contactX = 144;
      const contactY = st.rightY;
      const wristX = 84;
      const wristY = lerp(66, contactY - 8, 0.5);
      const handX = 110;
      const handY = lerp(75, contactY - 3, 0.65);

      // 9a. Soft Studio Cast Shadow of Right Forearm & Hand onto Guitar Body
      ctx.save();
      ctx.shadowColor = 'rgba(12, 5, 2, 0.42)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 7;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.quadraticCurveTo(54, wristY - 12, handX + 20, handY - 11);
      ctx.quadraticCurveTo(handX + 32, handY + 14, handX + 16, handY + 34);
      ctx.quadraticCurveTo(60, wristY + 24, -4, 78);
      ctx.closePath();
      ctx.fillStyle = 'rgba(15, 8, 4, 0.16)';
      ctx.fill();
      ctx.restore();

      // 9b. Tapered Forearm & Ribbed Dark Studio Sleeve
      ctx.beginPath();
      ctx.moveTo(-6, 36);
      ctx.quadraticCurveTo(36, 44, wristX + 8, wristY - 13);
      ctx.lineTo(wristX + 4, wristY + 15);
      ctx.quadraticCurveTo(32, 78, -6, 72);
      ctx.closePath();
      const armGrad = ctx.createLinearGradient(34, 40, 42, 86);
      armGrad.addColorStop(0, '#FFE7D7');
      armGrad.addColorStop(0.36, '#F0C0A2');
      armGrad.addColorStop(0.76, '#D19070');
      armGrad.addColorStop(1, '#AA6D51');
      ctx.fillStyle = armGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-4, 30);
      ctx.quadraticCurveTo(22, 34, 34, 46);
      ctx.lineTo(24, 78);
      ctx.quadraticCurveTo(10, 76, -4, 74);
      ctx.closePath();
      const sleeveGrad = ctx.createLinearGradient(0, 32, 32, 78);
      sleeveGrad.addColorStop(0, '#334155');
      sleeveGrad.addColorStop(0.5, '#1E293B');
      sleeveGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = sleeveGrad;
      ctx.fill();

      if (st.usesPick) {
        // ---- ELECTRIC / STRUMMING REAL PICK GRIP (Fleshy Cascading Fingers + Sandwiched Pick!) ----
        // 3 Full-Scale Fleshy Cascading Support Fingers (Pinky, Ring, Middle — 1.38× fuller, ZERO dark outlines!)
        const supportFingers = [
          // Pinky (recessed furthest back)
          {
            p0: { x: handX - 2, y: handY + 16 },
            p1: { x: handX + 12, y: handY + 22 },
            p2: { x: handX + 20, y: handY + 32 },
            p3: { x: handX + 16, y: handY + 41 },
            r: [6.4, 5.6, 4.9] as const,
          },
          // Ring finger
          {
            p0: { x: handX + 6, y: handY + 13 },
            p1: { x: handX + 22, y: handY + 19 },
            p2: { x: handX + 31, y: handY + 29 },
            p3: { x: handX + 26, y: handY + 39 },
            r: [7.1, 6.4, 5.5] as const,
          },
          // Middle finger (closest beneath index)
          {
            p0: { x: handX + 14, y: handY + 8 },
            p1: { x: handX + 31, y: handY + 14 },
            p2: { x: handX + 40, y: handY + 23 },
            p3: { x: handX + 34, y: handY + 33 },
            r: [7.5, 6.8, 5.8] as const,
          },
        ];
        supportFingers.forEach((sf) => {
          drawContinuousFleshyFinger(ctx, sf.p0, sf.p1, sf.p2, sf.p3, sf.r[0], sf.r[1], sf.r[2], {
            shade: 'recessed',
            drawCreases: true,
            drawNail: true,
            nailScale: 0.9,
            castShadow: true,
          });
        });

        // Sculpted Dorsal Back of Hand (seamless blend from wrist into knuckles)
        ctx.beginPath();
        ctx.moveTo(wristX - 2, wristY - 13);
        ctx.quadraticCurveTo(handX + 6, handY - 20, handX + 24, handY - 10);
        ctx.quadraticCurveTo(handX + 30, handY + 4, handX + 19, handY + 17);
        ctx.quadraticCurveTo(handX - 1, handY + 22, wristX - 2, wristY + 14);
        ctx.closePath();
        const backGrad = ctx.createLinearGradient(handX, handY - 20, handX, handY + 22);
        backGrad.addColorStop(0, '#FFE9DB');
        backGrad.addColorStop(0.36, '#F2C3A6');
        backGrad.addColorStop(0.74, '#D49373');
        backGrad.addColorStop(1, '#B37356');
        ctx.fillStyle = backGrad;
        ctx.fill();

        // Subtle tendon highlights on back of hand
        ctx.strokeStyle = 'rgba(255, 245, 238, 0.26)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        for (const dy of [-5, 1, 7]) {
          ctx.beginPath();
          ctx.moveTo(wristX + 8, wristY + dy * 0.6);
          ctx.lineTo(handX + 14, handY + dy);
          ctx.stroke();
        }

        // Full Fleshy Curled Index Finger forming lower pick bed
        drawContinuousFleshyFinger(
          ctx,
          { x: handX + 17, y: handY - 4 },
          { x: handX + 33, y: handY - 1 },
          { x: contactX - 4, y: contactY + 4 },
          { x: contactX - 10, y: contactY + 11 },
          7.6,
          6.9,
          6.0,
          { shade: 'normal', drawCreases: true, drawNail: false, castShadow: true }
        );

        // Sculpted Deep Tortoiseshell-Crimson Teardrop Pick — physically pinched inside thumb/index (NO white sticker rim!)
        ctx.save();
        ctx.shadowColor = 'rgba(15, 4, 4, 0.35)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        ctx.beginPath();
        ctx.moveTo(contactX - 16, contactY - 8);
        ctx.quadraticCurveTo(contactX - 3, contactY - 9, contactX + 3, contactY);
        ctx.quadraticCurveTo(contactX - 3, contactY + 9, contactX - 16, contactY + 8);
        ctx.quadraticCurveTo(contactX - 21, contactY, contactX - 16, contactY - 8);
        ctx.closePath();
        const pkGrad = ctx.createLinearGradient(contactX - 18, contactY - 9, contactX + 3, contactY + 8);
        pkGrad.addColorStop(0, '#FF4769');
        pkGrad.addColorStop(0.45, '#DC143C');
        pkGrad.addColorStop(0.85, '#9F1239');
        pkGrad.addColorStop(1, '#6B0A25');
        ctx.fillStyle = pkGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(72, 10, 24, 0.55)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        // Glossy celluloid highlight along exposed lower bevel
        ctx.beginPath();
        ctx.ellipse(contactX - 5.5, contactY + 2.5, 4.2, 1.4, -0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 228, 234, 0.45)';
        ctx.fill();
        ctx.restore();

        // Full Fleshy Opposable Thumb overlapping cleanly OVER the upper two-thirds of the pick!
        drawContinuousFleshyFinger(
          ctx,
          { x: handX + 1, y: handY - 12 },
          { x: handX + 18, y: contactY - 11 },
          { x: contactX - 14, y: contactY - 6 },
          { x: contactX - 6, y: contactY - 1.5 },
          8.6,
          7.6,
          6.8,
          { shade: 'bright', drawCreases: true, drawNail: true, nailScale: 1.05 }
        );
      } else {
        // ---- ACOUSTIC FINGERSTYLE (Authentic Full-Scale P-i-m-a Hand — NO Pick!) ----
        const fsHandX = 104;
        const fsHandY = lerp(74, contactY - 5, 0.34);

        // Soft resting pinky tucked naturally below 1弦
        drawContinuousFleshyFinger(
          ctx,
          { x: fsHandX + 4, y: fsHandY + 18 },
          { x: fsHandX + 16, y: fsHandY + 25 },
          { x: fsHandX + 24, y: STRING_YS[5] + 6 },
          { x: fsHandX + 20, y: STRING_YS[5] + 13 },
          5.8,
          5.2,
          4.5,
          { shade: 'recessed', drawCreases: false, drawNail: true, nailScale: 0.85, castShadow: true }
        );

        // Full-Scale Dorsal Hand Arch poised cleanly over soundhole
        ctx.beginPath();
        ctx.moveTo(wristX - 2, wristY - 12);
        ctx.quadraticCurveTo(fsHandX + 8, fsHandY - 18, fsHandX + 26, fsHandY - 6);
        ctx.quadraticCurveTo(fsHandX + 31, fsHandY + 10, fsHandX + 18, fsHandY + 22);
        ctx.quadraticCurveTo(fsHandX - 2, fsHandY + 24, wristX - 2, wristY + 15);
        ctx.closePath();
        const fsBackGrad = ctx.createLinearGradient(fsHandX, fsHandY - 18, fsHandX, fsHandY + 24);
        fsBackGrad.addColorStop(0, '#FFE9DB');
        fsBackGrad.addColorStop(0.38, '#F2C3A6');
        fsBackGrad.addColorStop(0.75, '#D39171');
        fsBackGrad.addColorStop(1, '#AE6F52');
        ctx.fillStyle = fsBackGrad;
        ctx.fill();

        // Full-Scale Separated i (3弦), m (2弦), a (1弦) Fleshy Curved Fingerstyle Fingers!
        const pimaConfigs = [
          { idx: 2, lbl: 'a', strY: STRING_YS[5], mcpOffX: 11, mcpOffY: 16, tipX: 135, r: [6.9, 6.2, 5.4] as const },
          { idx: 1, lbl: 'm', strY: STRING_YS[4], mcpOffX: 18, mcpOffY: 11, tipX: 141, r: [7.4, 6.7, 5.8] as const },
          { idx: 0, lbl: 'i', strY: STRING_YS[3], mcpOffX: 23, mcpOffY: 4, tipX: 145, r: [7.2, 6.5, 5.7] as const },
        ];
        pimaConfigs.forEach((fc) => {
          const curl = st.fingerCurl[fc.idx];
          const p0 = { x: fsHandX + fc.mcpOffX, y: fsHandY + fc.mcpOffY };
          const p3 = { x: fc.tipX - curl * 5.5, y: fc.strY - curl * 7.0 };
          const p1 = { x: lerp(p0.x, p3.x, 0.45) + 6, y: lerp(p0.y, p3.y, 0.35) + 2 };
          const p2 = { x: lerp(p0.x, p3.x, 0.8) + 4, y: lerp(p0.y, p3.y, 0.72) + 2 };
          drawContinuousFleshyFinger(ctx, p0, p1, p2, p3, fc.r[0], fc.r[1], fc.r[2], {
            shade: curl > 0.15 ? 'bright' : 'normal',
            drawCreases: true,
            drawNail: true,
            nailScale: 0.95,
            castShadow: true,
          });

          if (curl > 0.12) {
            const bx = lerp(p1.x, p2.x, 0.5);
            const by = lerp(p1.y, p2.y, 0.5);
            ctx.beginPath();
            ctx.arc(bx, by, 5.4, 0, Math.PI * 2);
            ctx.fillStyle = '#06B6D4';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.font = '900 7.8px ui-monospace, SFMono-Regular, Menlo, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(fc.lbl, bx, by + 0.3);
          }
        });

        // Full-Scale Angled Fingerstyle Thumb (P) contacting exact active bass string dead-center!
        const thumbTargetY = Math.min(STRING_YS[3] - 3, Math.max(STRING_YS[0], contactY));
        const tDrop = st.thumbStroke * 5.8;
        const th0 = { x: fsHandX + 10, y: fsHandY - 12 };
        const th3 = { x: 152, y: thumbTargetY + tDrop };
        const th1 = { x: lerp(th0.x, th3.x, 0.42), y: lerp(th0.y, th3.y, 0.32) - 4 };
        const th2 = { x: lerp(th0.x, th3.x, 0.76), y: lerp(th0.y, th3.y, 0.72) - 2 };

        drawContinuousFleshyFinger(ctx, th0, th1, th2, th3, 8.6, 7.6, 6.7, {
          shade: 'bright',
          drawCreases: true,
          drawNail: true,
          nailScale: 1.05,
          castShadow: true,
        });

        if (st.thumbStroke > 0.08 || st.rightAction === 'pick-bass') {
          const pxB = lerp(th1.x, th2.x, 0.55);
          const pyB = lerp(th1.y, th2.y, 0.55);
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 3;
          ctx.beginPath();
          ctx.arc(pxB, pyB, 5.6, 0, Math.PI * 2);
          ctx.fillStyle = '#F59E0B';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
          ctx.font = '900 8px ui-monospace, SFMono-Regular, Menlo, sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('P', pxB, pyB + 0.35);
        }
      }
      ctx.restore();

      // ---- 10. Crisp Frosted Dark Legend Pills in Bottom Corners ----
      drawRoundedRectPath(ctx, 8, H - 22, 108, 17, 6.5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.font = '700 9.2px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        st.usesPick ? st.t('右手拨片/扫弦', 'Right Hand Pick') : st.t('右手 P-i-m-a 指弹', 'Right Hand P-i-m-a'),
        62,
        H - 13.3
      );

      drawRoundedRectPath(ctx, W - 174, H - 22, 166, 17, 6.5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(st.t('左手按弦（1青 2紫 3粉 4金）', 'Left Hand (1-4 Fingers)'), W - 91, H - 13.3);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative w-full flex items-center justify-center">
      <canvas
        ref={canvasRef}
        data-testid="real-hands-canvas"
        aria-label={t(
          '真人级左右手特写与1至12品位标尺演示',
          'Realistic articulated left and right guitar hands with 1-12 fret ruler'
        )}
        className={`w-full h-auto ${compact ? 'max-h-[178px]' : 'max-h-[228px]'} block`}
        style={{ aspectRatio: `${W} / ${H}` }}
      />
      <span data-testid="real-hands-meta" className="sr-only">
        品位 1 2 3 4 5 6 7 8 9 10 11 12 空
      </span>
    </div>
  );
};
