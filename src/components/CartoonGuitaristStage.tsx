import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Eye, EyeOff, Hand, User } from 'lucide-react';
import type { GuitarVoice } from '../audio/guitarSynth';
import { FINGER_COLORS } from '../data/musicTheory';

export type RightHandActionKind =
  | 'idle'
  | 'pick-bass'
  | 'pick-finger'
  | 'pinch'
  | 'slap'
  | 'strum-down'
  | 'strum-down-accent'
  | 'strum-up'
  | 'strum-up-accent'
  | 'chuck'
  | 'palm-mute'
  | 'slide';

export interface ActiveGuitarNote {
  /** 0 = 6E (thickest) .. 5 = 1e (thinnest) */
  s: number;
  /** Fret number 0..15 */
  f: number;
  /** Left-hand finger 1..4 */
  finger?: number;
  harmonic?: 5 | 7 | 12;
  muted?: boolean;
}

export interface CartoonGuitaristStageProps {
  /** Acoustic / Classical uses wooden dreadnought; Electric uses sky-blue Strat */
  guitarType: GuitarVoice;
  /** Whether playback is actively running (auto-switches into Hands-Only Close-Up with fret labels!) */
  playing: boolean;
  /** Current tempo in BPM for natural head groove & ponytail follow-through */
  bpm: number;
  /** Current beat in bar (0..3) */
  activeBeat: number;
  /** Active fretted notes for accurate left-hand placement */
  activeNotes: ActiveGuitarNote[];
  /** Currently plucked/strummed string indices (0=6E..5=1e) for 60fps string physics */
  pluckedStrings: number[];
  /** Current right-hand motion action */
  rightAction: RightHandActionKind;
  /** Monotonic trigger counter — increments on every new note/strum/slot event */
  actionTrigger: number;
  /** Optional active chord name badge */
  chordName?: string;
  /** Optional live coaching speech bubble cue from 小音老师 */
  coachCueZh?: string;
  coachCueEn?: string;
  /** Whether barre posture is active (e.g. F, Bm) */
  isBarre?: boolean;
  /** Compact height variant for dense mobile screens */
  compact?: boolean;
  lang: 'zh' | 'en';
  t: (zh: string, en: string) => string;
}

// =====================================================================
// GEOMETRY A: FULL-TEACHER PREVIEW STAGE (viewBox="0 0 520 262")
// =====================================================================
const FULL_NUT_X = 456;
const FULL_BRIDGE_X = 148;
const FULL_NECK_TOP_Y = 178;
const FULL_NECK_BOTTOM_Y = 218;
const FULL_STRING_YS = [181, 188, 195, 202, 209, 216] as const;
const FULL_RIGHT_ELBOW_X = 134;
const FULL_RIGHT_ELBOW_Y = 174;

// =====================================================================
// GEOMETRY B: HANDS-ONLY MACRO CLOSE-UP STAGE (viewBox="0 0 560 198")
// Used automatically during active playback ("演奏时只显示左右手 标明品位")
// =====================================================================
const HANDS_BRIDGE_X = 48;
const HANDS_NUT_X = 500;
const HANDS_NECK_LEFT_X = 198;
const HANDS_NECK_TOP_Y = 50;
const HANDS_NECK_BOTTOM_Y = 128;
const HANDS_STRING_YS = [57, 70, 83, 96, 109, 122] as const; // 13px crisp string pitch (6E top -> 1e bottom)
const HANDS_MID_Y = 89.5;
const HANDS_RIGHT_ELBOW_X = 36;
const HANDS_RIGHT_ELBOW_Y = 89.5;
const HANDS_PICK_RADIUS = 112; // Exact pivot (36,89.5) -> pick/thumb tip (148,89.5)

const STRING_WIDTHS_FULL = [2.4, 2.05, 1.75, 1.45, 1.15, 0.9] as const;
const STRING_WIDTHS_HANDS = [2.9, 2.45, 2.05, 1.7, 1.35, 1.05] as const;

function makeFretX(fret: number, nutX: number, neckSpan: number, maxFrets = 12, decay = 0.935): number {
  const clamped = Math.max(0, Math.min(maxFrets, fret));
  if (clamped === 0) return nutX;
  const ratio = 1 - Math.pow(decay, clamped);
  const maxRatio = 1 - Math.pow(decay, maxFrets);
  return nutX - (ratio / maxRatio) * neckSpan;
}

function fullFretToX(f: number): number {
  return makeFretX(f, FULL_NUT_X, 192, 14, 0.935);
}
function fullFretPressX(f: number): number {
  if (f <= 0) return FULL_NUT_X - 4;
  const wF = fullFretToX(f);
  const wP = fullFretToX(f - 1);
  return wF + (wP - wF) * 0.34;
}

function handsFretToX(f: number): number {
  return makeFretX(f, HANDS_NUT_X, HANDS_NUT_X - HANDS_NECK_LEFT_X, 12, 0.945);
}
function handsFretPressX(f: number): number {
  if (f <= 0) return HANDS_NUT_X + 12;
  const wF = handsFretToX(f);
  const wP = handsFretToX(f - 1);
  return wF + (wP - wF) * 0.38;
}
function handsFretCenterX(f: number): number {
  if (f <= 0) return HANDS_NUT_X + 12;
  return (handsFretToX(f) + handsFretToX(f - 1)) * 0.5;
}

const FULL_FRET_WIRE_XS = Array.from({ length: 13 }, (_, i) => fullFretToX(i));
const HANDS_FRET_WIRE_XS = Array.from({ length: 13 }, (_, i) => handsFretToX(i));
const FRET_LABELS_1_TO_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function splitSpeechLines(text: string, maxUnitsPerLine: number): [string, string] {
  const clean = text.trim();
  const charUnit = (ch: string) => (/[\x00-\x7F]/.test(ch) ? 0.55 : 1);
  let total = 0;
  for (const ch of clean) total += charUnit(ch);
  if (total <= maxUnitsPerLine) return [clean, ''];

  let acc = 0;
  let splitIdx = 0;
  for (let i = 0; i < clean.length; i++) {
    acc += charUnit(clean[i]);
    if (acc > maxUnitsPerLine) break;
    splitIdx = i + 1;
  }
  const rem = clean.slice(splitIdx).trim();
  if (rem.length <= 2) return [clean, ''];

  let acc2 = 0;
  let end2 = 0;
  for (let i = 0; i < rem.length; i++) {
    acc2 += charUnit(rem[i]);
    if (acc2 > maxUnitsPerLine) break;
    end2 = i + 1;
  }
  const line2 = end2 < rem.length ? `${rem.slice(0, Math.max(1, end2 - 1))}…` : rem;
  return [clean.slice(0, splitIdx).trim(), line2];
}

export const CartoonGuitaristStage: React.FC<CartoonGuitaristStageProps> = ({
  guitarType,
  playing,
  bpm,
  activeBeat,
  activeNotes,
  pluckedStrings,
  rightAction,
  actionTrigger,
  chordName,
  coachCueZh,
  coachCueEn,
  isBarre = false,
  compact = false,
  lang,
  t,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [blinking, setBlinking] = useState(false);
  // Default camera: automatically enters Hands-Only Close-Up when playing; user can manually toggle anytime!
  const [manualCamera, setManualCamera] = useState<'auto' | 'hands' | 'full'>('auto');

  const isHandsOnly = manualCamera === 'hands' || (manualCamera === 'auto' && playing);

  const stringPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const stringGlowRefs = useRef<(SVGPathElement | null)[]>([]);
  const stringAmpRef = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const stringPhaseRef = useRef<number[]>([0, 1.1, 2.2, 3.3, 4.4, 5.5]);
  const headGroupRef = useRef<SVGGElement | null>(null);
  const ponytailRef = useRef<SVGGElement | null>(null);
  const rightArmPivotRef = useRef<SVGGElement | null>(null);
  const strumTrailRef = useRef<SVGPathElement | null>(null);
  const pickRippleRef = useRef<SVGCircleElement | null>(null);

  const rightRotRef = useRef<number>(0);
  const rightTargetRotRef = useRef<number>(0);
  const rightRestRotRef = useRef<number>(0);
  const trailAlphaRef = useRef<number>(0);
  const trailDirRef = useRef<'down' | 'up'>('down');
  const rippleStateRef = useRef<{ r: number; alpha: number; y: number; color: string }>({
    r: 4,
    alpha: 0,
    y: 90,
    color: '#FA2D48',
  });

  const playingRef = useRef(playing);
  const bpmRef = useRef(bpm);
  const isHandsOnlyRef = useRef(isHandsOnly);
  const beatAnchorRef = useRef(performance.now());
  useEffect(() => {
    playingRef.current = playing;
    if (playing) beatAnchorRef.current = performance.now();
  }, [playing]);
  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    isHandsOnlyRef.current = isHandsOnly;
  }, [isHandsOnly]);

  // Natural anime blinking loop (for full-teacher view)
  useEffect(() => {
    if (isHandsOnly) return;
    let alive = true;
    let blinkTimer: number | null = null;
    let openTimer: number | null = null;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2400;
      blinkTimer = window.setTimeout(() => {
        if (!alive) return;
        setBlinking(true);
        openTimer = window.setTimeout(() => {
          if (!alive) return;
          setBlinking(false);
          scheduleBlink();
        }, 125);
      }, delay);
    };
    scheduleBlink();
    return () => {
      alive = false;
      if (blinkTimer !== null) window.clearTimeout(blinkTimer);
      if (openTimer !== null) window.clearTimeout(openTimer);
    };
  }, [isHandsOnly]);

  // Trigger string physical oscillation + elbow-pivoted right-hand motion
  useEffect(() => {
    if (actionTrigger <= 0) return;

    const stringsToExcite =
      pluckedStrings.length > 0
        ? pluckedStrings
        : activeNotes.length > 0
          ? activeNotes.map((n) => n.s)
          : [];

    const isAccent = rightAction === 'strum-down-accent' || rightAction === 'strum-up-accent';
    const isMuted = rightAction === 'chuck' || rightAction === 'palm-mute';
    const baseAmp = isMuted ? 2.0 : isAccent ? 6.4 : 4.8;

    stringsToExcite.forEach((s) => {
      if (s >= 0 && s < 6) {
        stringAmpRef.current[s] = Math.min(6.8, Math.max(stringAmpRef.current[s], baseAmp));
        stringPhaseRef.current[s] = 0;
      }
    });

    const handsMode = isHandsOnlyRef.current;
    const ys = handsMode ? HANDS_STRING_YS : FULL_STRING_YS;
    const midY = handsMode ? HANDS_MID_Y : 198.5;
    const avgY =
      stringsToExcite.length > 0
        ? stringsToExcite.reduce((acc, s) => acc + (ys[s] ?? midY), 0) / stringsToExcite.length
        : midY;
    // Exact inverse-sine rotation so pick/thumb tip (radius=112 from neutral pivot) hits target string dead-center!
    const exactHandsDeg =
      Math.asin(Math.max(-0.42, Math.min(0.42, (avgY - HANDS_MID_Y) / HANDS_PICK_RADIUS))) * (180 / Math.PI);
    const stringRotDeg = handsMode ? exactHandsDeg : ((avgY - midY) / 22) * 16;

    if (rightAction === 'strum-down' || rightAction === 'strum-down-accent' || rightAction === 'slide') {
      rightRestRotRef.current = 0;
      rightRotRef.current = -16;
      rightTargetRotRef.current = isAccent ? 19 : 14;
      trailAlphaRef.current = isAccent ? 0.94 : 0.72;
      trailDirRef.current = 'down';
      rippleStateRef.current = { r: 7, alpha: 0.88, y: midY + 4, color: isAccent ? '#FA2D48' : '#FF9500' };
    } else if (rightAction === 'strum-up' || rightAction === 'strum-up-accent') {
      rightRestRotRef.current = 0;
      rightRotRef.current = 17;
      rightTargetRotRef.current = -14;
      trailAlphaRef.current = isAccent ? 0.9 : 0.68;
      trailDirRef.current = 'up';
      rippleStateRef.current = { r: 7, alpha: 0.82, y: midY - 4, color: '#06B6D4' };
    } else if (rightAction === 'chuck' || rightAction === 'palm-mute' || rightAction === 'slap') {
      rightRestRotRef.current = 0;
      rightRotRef.current = -7;
      rightTargetRotRef.current = 7;
      trailAlphaRef.current = 0.45;
      trailDirRef.current = 'down';
      rippleStateRef.current = { r: 8, alpha: 0.92, y: midY, color: '#F43F5E' };
    } else if (rightAction === 'pick-bass' || rightAction === 'pick-finger' || rightAction === 'pinch') {
      rightRestRotRef.current = stringRotDeg;
      const kick = rightAction === 'pick-bass' ? 4.4 : -4.4;
      rightRotRef.current = stringRotDeg - kick * 0.55;
      rightTargetRotRef.current = stringRotDeg + kick * 0.5;
      rippleStateRef.current = {
        r: 6,
        alpha: 0.86,
        y: avgY,
        color: rightAction === 'pick-bass' ? '#F59E0B' : '#22D3EE',
      };
    }
  }, [actionTrigger, rightAction, pluckedStrings, activeNotes]);

  // 60fps Physics Loop (handles both Hands-Only Close-Up and Full-Teacher views cleanly!)
  useEffect(() => {
    if (collapsed) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const handsMode = isHandsOnlyRef.current;
      const ys = handsMode ? HANDS_STRING_YS : FULL_STRING_YS;
      const bx = handsMode ? HANDS_BRIDGE_X : FULL_BRIDGE_X;
      const nx = handsMode ? HANDS_NUT_X : FULL_NUT_X;
      const pivotX = handsMode ? HANDS_RIGHT_ELBOW_X : FULL_RIGHT_ELBOW_X;
      const pivotY = handsMode ? HANDS_RIGHT_ELBOW_Y : FULL_RIGHT_ELBOW_Y;

      // 1) 6 strings damped standing-wave physics
      const amps = stringAmpRef.current;
      const phases = stringPhaseRef.current;
      for (let s = 0; s < 6; s++) {
        const y = ys[s];
        const amp = amps[s];
        const pathEl = stringPathRefs.current[s];
        const glowEl = stringGlowRefs.current[s];
        if (amp > 0.04) {
          phases[s] += dt * (44 + s * 9);
          amps[s] = amp * Math.pow(0.05, dt);
          const dy = Math.sin(phases[s]) * amp;
          const midX = (bx + nx) * 0.45;
          const d = `M ${bx} ${y} Q ${midX.toFixed(1)} ${(y + dy).toFixed(2)} ${nx} ${y}`;
          if (pathEl) pathEl.setAttribute('d', d);
          if (glowEl) {
            glowEl.setAttribute('d', d);
            glowEl.setAttribute('opacity', Math.min(0.88, amp / 4.2).toFixed(2));
          }
        } else {
          amps[s] = 0;
          const flatD = `M ${bx} ${y} L ${nx} ${y}`;
          if (pathEl && pathEl.getAttribute('d') !== flatD) pathEl.setAttribute('d', flatD);
          if (glowEl && glowEl.getAttribute('opacity') !== '0') glowEl.setAttribute('opacity', '0');
        }
      }

      // 2) Elbow-Pivoted Right Arm Sweep (settles cleanly onto exact active string angle in hands mode!)
      const restDeg = handsMode ? rightRestRotRef.current : 2;
      rightRotRef.current += (rightTargetRotRef.current - rightRotRef.current) * Math.min(1, dt * 18);
      rightTargetRotRef.current += (restDeg - rightTargetRotRef.current) * Math.min(1, dt * 6.5);
      if (rightArmPivotRef.current) {
        rightArmPivotRef.current.setAttribute(
          'transform',
          `rotate(${rightRotRef.current.toFixed(2)} ${pivotX} ${pivotY})`
        );
      }

      // 3) Strum Motion Arc Trail
      if (strumTrailRef.current) {
        if (trailAlphaRef.current > 0.02) {
          trailAlphaRef.current *= Math.pow(0.015, dt);
          strumTrailRef.current.setAttribute('opacity', trailAlphaRef.current.toFixed(2));
          if (handsMode) {
            strumTrailRef.current.setAttribute(
              'd',
              trailDirRef.current === 'down'
                ? 'M 142 46 Q 162 90 144 134'
                : 'M 144 134 Q 162 90 142 46'
            );
          } else {
            strumTrailRef.current.setAttribute(
              'd',
              trailDirRef.current === 'down'
                ? 'M 196 172 Q 210 198 197 224'
                : 'M 197 224 Q 210 198 196 172'
            );
          }
        } else {
          trailAlphaRef.current = 0;
          strumTrailRef.current.setAttribute('opacity', '0');
        }
      }

      // 4) Acoustic Soundhole / Pickup Ripple
      if (pickRippleRef.current) {
        const rp = rippleStateRef.current;
        if (rp.alpha > 0.02) {
          rp.r += dt * (handsMode ? 68 : 54);
          rp.alpha *= Math.pow(0.03, dt);
          pickRippleRef.current.setAttribute('cy', rp.y.toFixed(1));
          pickRippleRef.current.setAttribute('r', rp.r.toFixed(1));
          pickRippleRef.current.setAttribute('stroke', rp.color);
          pickRippleRef.current.setAttribute('opacity', rp.alpha.toFixed(2));
        } else {
          rp.alpha = 0;
          pickRippleRef.current.setAttribute('opacity', '0');
        }
      }

      // 5) Head Groove & Ponytail Lag (only in full-teacher view)
      if (!handsMode) {
        const beatSec = 60 / Math.max(44, bpmRef.current);
        const tSec = (now - beatAnchorRef.current) / 1000;
        const headBob = playingRef.current
          ? Math.sin((tSec / beatSec) * Math.PI * 2) * 2.1
          : Math.sin(now / 1450) * 0.85;
        const headTilt = playingRef.current
          ? Math.sin((tSec / beatSec) * Math.PI) * 2.0
          : Math.sin(now / 1850) * 0.7;
        const hairLag = playingRef.current
          ? Math.sin((tSec / beatSec) * Math.PI - 0.55) * 4.4
          : Math.sin(now / 1600 - 0.5) * 1.5;

        if (headGroupRef.current) {
          headGroupRef.current.setAttribute(
            'transform',
            `translate(0, ${headBob.toFixed(2)}) rotate(${headTilt.toFixed(2)} 260 92)`
          );
        }
        if (ponytailRef.current) {
          ponytailRef.current.setAttribute('transform', `rotate(${hairLag.toFixed(2)} 292 66)`);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed]);

  // Active fret set & open-string set (for luminous fret-number badges!)
  const { activeFretSet, openStringSet, activeFretSummaryZh } = useMemo(() => {
    const fSet = new Set<number>();
    const oSet = new Set<number>();
    activeNotes.forEach((n) => {
      if (n.f > 0) fSet.add(n.f);
      else oSet.add(n.s);
    });
    const parts = activeNotes.slice(0, 3).map((n) =>
      n.f === 0 ? `${6 - n.s}弦空` : `${6 - n.s}弦${n.f}品`
    );
    return {
      activeFretSet: fSet,
      openStringSet: oSet,
      activeFretSummaryZh: parts.join(' · '),
    };
  }, [activeNotes]);

  // Dynamic 2-Segment IK for Full-Teacher Left Arm
  const fullLeftIK = useMemo(() => {
    const fretted = activeNotes.filter((n) => n.f > 0);
    const rawPalmX =
      fretted.length > 0
        ? fretted.reduce((sum, n) => sum + fullFretPressX(n.f), 0) / fretted.length
        : fullFretPressX(1.5);
    const palmX = Math.max(288, Math.min(444, rawPalmX));
    const palmY = 224;
    const elbowX = 308 + (palmX - 310) * 0.44;
    const elbowY = 238;
    const minF = fretted.length > 0 ? Math.min(...fretted.map((n) => n.f)) : 1;
    const fingers = fretted.map((n) => {
      const fNum =
        n.finger && n.finger >= 1 && n.finger <= 4 ? n.finger : Math.min(4, Math.max(1, n.f - minF + 1));
      const color = n.harmonic ? '#38BDF8' : FINGER_COLORS[fNum]?.hex || '#FA2D48';
      const tipX = n.harmonic ? fullFretToX(n.f) : fullFretPressX(n.f);
      const tipY = FULL_STRING_YS[n.s] ?? 195;
      const rootOffset = Math.max(-11, Math.min(11, (tipX - palmX) * 0.42));
      return { tipX, tipY, rootX: palmX + rootOffset, rootY: palmY - 2, color, label: n.harmonic ? '◇' : String(fNum) };
    });
    const lookRatio = Math.max(-1, Math.min(1, (palmX - 340) / 110));
    return { palmX, palmY, elbowX, elbowY, eyeLookX: 1.5 + lookRatio * 2.1, fingers };
  }, [activeNotes]);

  // Dynamic Macro Close-Up 4-Finger Anatomical Left Hand Layout (always renders all 4 natural fingers!)
  const handsLeftLayout = useMemo(() => {
    const fretted = activeNotes.filter((n) => n.f > 0);
    const minF = fretted.length > 0 ? Math.min(...fretted.map((n) => n.f)) : 1;

    // Assign each pressed note to its finger 1..4
    const pressedMap = new Map<
      number,
      { tipX: number; tipY: number; color: string; label: string; fret: number }
    >();
    let baseFretSum = 0;
    let baseFretCnt = 0;

    fretted.forEach((n) => {
      const fNum =
        n.finger && n.finger >= 1 && n.finger <= 4 ? n.finger : Math.min(4, Math.max(1, n.f - minF + 1));
      const color = n.harmonic ? '#38BDF8' : FINGER_COLORS[fNum]?.hex || '#FA2D48';
      const tipX = n.harmonic ? handsFretToX(n.f) : handsFretPressX(n.f);
      const tipY = HANDS_STRING_YS[n.s] ?? 83;
      if (!pressedMap.has(fNum)) {
        pressedMap.set(fNum, {
          tipX,
          tipY,
          color,
          label: n.harmonic ? '◇' : String(fNum),
          fret: n.f,
        });
      }
      baseFretSum += n.f - (fNum - 1);
      baseFretCnt += 1;
    });

    const baseFret =
      baseFretCnt > 0 ? Math.max(1, Math.min(9, Math.round(baseFretSum / baseFretCnt))) : 1;

    // Natural 4-finger span center (Fret baseFret on right for Index 1 -> baseFret+3 on left for Pinky 4)
    const spanRightX = handsFretPressX(baseFret);
    const spanLeftX = handsFretPressX(Math.min(12, baseFret + 3));
    const palmX = Math.max(238, Math.min(458, (spanRightX + spanLeftX) * 0.5));
    const palmY = 158;
    const thumbX = Math.max(218, Math.min(484, handsFretPressX(Math.min(12, baseFret + 1))));

    // Build all 4 fingers (1=Index right .. 4=Pinky left) so hand NEVER looks like a stump or single rod!
    const allFingers = ([1, 2, 3, 4] as const).map((fNum) => {
      // Knuckle root arched across palm (Index=+21 right, Middle=+7, Ring=-7, Pinky=-21 left)
      const rootX = palmX + (2.5 - fNum) * 14.5;
      const rootY = palmY - 12 + Math.abs(fNum - 2.3) * 2.4;
      const hit = pressedMap.get(fNum);
      if (hit) {
        return {
          fNum,
          pressed: true,
          rootX,
          rootY,
          tipX: hit.tipX,
          tipY: hit.tipY,
          color: hit.color,
          label: hit.label,
        };
      }
      // Relaxed resting arch hovering cleanly at the bottom edge of its home fret
      const homeFret = Math.min(12, baseFret + (fNum - 1));
      const restTipX = handsFretPressX(homeFret);
      const restTipY = HANDS_NECK_BOTTOM_Y + 3 + (fNum === 4 ? 4 : fNum === 1 ? 1 : 0);
      return {
        fNum,
        pressed: false,
        rootX,
        rootY,
        tipX: restTipX,
        tipY: restTipY,
        color: FINGER_COLORS[fNum]?.hex || '#94A3B8',
        label: String(fNum),
      };
    });

    const pressedFingers = allFingers.filter((fg) => fg.pressed);
    const restingFingers = allFingers.filter((fg) => !fg.pressed);
    return { palmX, palmY, thumbX, pressedFingers, restingFingers };
  }, [activeNotes]);

  const isElectric = guitarType === 'electric';
  const usesPick =
    isElectric ||
    rightAction === 'strum-down' ||
    rightAction === 'strum-down-accent' ||
    rightAction === 'strum-up' ||
    rightAction === 'strum-up-accent' ||
    rightAction === 'chuck' ||
    rightAction === 'palm-mute';
  const defaultCueZh = playing
    ? chordName
      ? `正在示范 ${chordName}，盯住左右手节奏`
      : '跟着节拍走，指尖立起按紧品丝旁'
    : '点开始跟练，自动切左右手特写并标品位';
  const defaultCueEn = playing
    ? chordName
      ? `Playing ${chordName} — match both hands!`
      : 'Stay relaxed and follow the beat!'
    : 'Tap Play for live hands close-up with fret labels!';

  const liveCue = lang === 'zh' ? coachCueZh || defaultCueZh : coachCueEn || defaultCueEn;
  const [cueLine1, cueLine2] = useMemo(
    () => splitSpeechLines(liveCue, lang === 'zh' ? 16.5 : 17.5),
    [liveCue, lang]
  );

  const actionTagZh = useMemo(() => {
    if (!playing && actionTrigger === 0) return t('待命示范', 'Ready');
    switch (rightAction) {
      case 'strum-down':
        return t('右手 ↓ 下扫', 'Strum ↓');
      case 'strum-down-accent':
        return t('右手 ↓ 重下扫', 'Accent ↓');
      case 'strum-up':
      case 'strum-up-accent':
        return t('右手 ↑ 上扫', 'Strum ↑');
      case 'chuck':
        return t('右手 × 切音', 'Chuck ×');
      case 'palm-mute':
        return t('掌根闷音 PM', 'Palm Mute');
      case 'slap':
        return t('拇指拍弦 Slap', 'Slap');
      case 'pick-bass':
        return isElectric ? t('拨片交替拨弦', 'Alt Pick') : t('拇指 P 拨低音', 'Thumb P');
      case 'pick-finger':
        return isElectric ? t('拨片单音拨弦', 'Pick Note') : t('指弹分解拨弦', 'Fingerpick');
      case 'pinch':
        return isElectric ? t('拨片双音齐拨', 'Double Stop') : t('双音齐拨 Pinch', 'Pinch');
      case 'slide':
        return t('左手滑音 ↗', 'Slide ↗');
      default:
        return t('同步演奏中', 'Playing');
    }
  }, [rightAction, playing, actionTrigger, isElectric, t]);

  if (collapsed) {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[12px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[11.5px]">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/teacher/xiaoyin-avatar.webp"
            alt="小音老师"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            className="w-6 h-6 rounded-full object-cover border border-[#FA2D48]/40 shrink-0"
          />
          <span className="font-bold text-[var(--text-primary)] truncate">
            {t('小音老师演奏画面（已收起）', 'XiaoYin Stage (Collapsed)')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold inline-flex items-center gap-1 shrink-0"
        >
          <Eye className="w-3 h-3" />
          {t('展开画面', 'Show')}
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="cartoon-guitarist-stage"
      data-camera={isHandsOnly ? 'hands' : 'full'}
      className="rounded-[16px] overflow-hidden border border-[var(--border-subtle)] relative select-none"
      style={{
        background: isElectric
          ? 'linear-gradient(145deg, #0B1220 0%, #172554 60%, #1E293B 100%)'
          : isHandsOnly
            ? 'linear-gradient(145deg, #1C1411 0%, #2C1E17 55%, #1A1310 100%)'
            : 'linear-gradient(145deg, #FFF7ED 0%, #FFEDD5 48%, #FEE2E2 100%)',
      }}
    >
      {/* Top Status & Camera Switcher Strip */}
      <div className="px-2.5 pt-2 pb-1 flex items-center justify-between gap-1.5 text-[10.5px] relative z-10">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-[#FA2D48] text-white font-bold inline-flex items-center gap-1 shrink-0 shadow-xs">
            {isHandsOnly ? <Hand className="w-2.5 h-2.5" /> : <Sparkles className="w-2.5 h-2.5" />}
            {isHandsOnly ? t('左右手特写', 'Hands View') : t('小音老师', 'XiaoYin')}
          </span>
          {(chordName || activeFretSummaryZh) && (
            <span
              className={`px-2 py-0.5 rounded-full font-black font-readout shrink-0 border ${
                isElectric || isHandsOnly
                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/35'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}
            >
              {chordName || activeFretSummaryZh}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full font-bold font-readout truncate ${
              isElectric || isHandsOnly
                ? 'bg-white/12 text-slate-100 border border-white/15'
                : 'bg-white/85 text-rose-700 border border-rose-200'
            }`}
          >
            {actionTagZh}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="cartoon-camera-toggle"
            onClick={() => setManualCamera(isHandsOnly ? 'full' : 'hands')}
            aria-label={isHandsOnly ? t('切换小音老师全景', 'Switch to full teacher view') : t('切换只看左右手', 'Switch to hands close-up')}
            className={`h-6 px-2 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition ${
              isElectric || isHandsOnly
                ? 'bg-white/12 text-white hover:bg-white/22'
                : 'bg-white/80 text-slate-700 hover:bg-white'
            }`}
          >
            {isHandsOnly ? <User className="w-2.5 h-2.5" /> : <Hand className="w-2.5 h-2.5" />}
            <span>{isHandsOnly ? t('全景', 'Full') : t('看手', 'Hands')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label={t('收起卡通老师', 'Hide anime teacher')}
            className={`h-6 px-1.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-0.5 transition ${
              isElectric || isHandsOnly
                ? 'bg-white/10 text-slate-300 hover:bg-white/20'
                : 'bg-white/75 text-slate-600 hover:bg-white'
            }`}
          >
            <EyeOff className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* VIEW 1: HANDS-ONLY MACRO CLOSE-UP WITH FRET RULER (演奏时自动启用!)  */}
      {/* =================================================================== */}
      {isHandsOnly ? (
        <div className="relative w-full flex items-center justify-center">
          <svg
            data-testid="cartoon-stage-svg"
            viewBox="0 0 560 198"
            className={`w-full h-auto ${compact ? 'max-h-[172px]' : 'max-h-[218px]'} block`}
            role="img"
            aria-label={t('吉他演奏左右手特写与品位标尺', 'Close-up left and right hands playing guitar with fret numbers')}
          >
            <defs>
              <linearGradient id="hcAcousticBody" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F5D399" />
                <stop offset="55%" stopColor="#E1A95F" />
                <stop offset="100%" stopColor="#B87433" />
              </linearGradient>
              <linearGradient id="hcElectricBody" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="55%" stopColor="#0EA5E9" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
              <linearGradient id="hcRosewood" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3E2316" />
                <stop offset="50%" stopColor="#522F1E" />
                <stop offset="100%" stopColor="#2B160D" />
              </linearGradient>
              <linearGradient id="hcSkin" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF1E7" />
                <stop offset="100%" stopColor="#F6CEB7" />
              </linearGradient>
              <linearGradient id="hcSkinShade" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F5CCB4" />
                <stop offset="100%" stopColor="#E2AE93" />
              </linearGradient>
              <linearGradient id="hcCardigan" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF9" />
                <stop offset="100%" stopColor="#F3E2CE" />
              </linearGradient>
            </defs>

            {/* 1. Guitar Body Left Zone (Soundhole / Electric Pickups) */}
            {isElectric ? (
              <g>
                <path
                  d="M 6 24 Q 84 4, 170 24 Q 202 32, 202 52 L 202 130 Q 202 156, 166 166 Q 90 184, 6 164 Z"
                  fill="url(#hcElectricBody)"
                  stroke="#0C4A6E"
                  strokeWidth="2.4"
                />
                <path
                  d="M 76 32 Q 160 30, 190 48 L 190 134 Q 158 154, 90 146 Q 68 114, 76 32 Z"
                  fill="#F1F5F9"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                {[98, 128, 158].map((px) => (
                  <rect key={px} x={px} y="46" width="14" height="86" rx="6" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.3" />
                ))}
                <rect x="36" y="45" width="22" height="88" rx="4" fill="#CBD5E1" stroke="#475569" strokeWidth="1.6" />
              </g>
            ) : (
              <g>
                <path
                  d="M 4 18 Q 96 0, 184 24 Q 206 32, 206 54 L 206 132 Q 206 158, 180 166 Q 92 184, 4 164 Z"
                  fill="url(#hcAcousticBody)"
                  stroke="#6D3819"
                  strokeWidth="2.4"
                />
                <path
                  d="M 8 24 Q 96 7, 180 30 Q 199 36, 199 56 L 199 130 Q 199 152, 176 160 Q 92 177, 8 158 Z"
                  fill="none"
                  stroke="#FFF7ED"
                  strokeWidth="1.4"
                  opacity="0.65"
                />
                {/* Tortoiseshell Pickguard below soundhole */}
                <path d="M 118 132 Q 152 130, 176 148 Q 160 164, 124 158 Q 108 148, 118 132 Z" fill="#5C1D0C" opacity="0.88" />
                {/* Soundhole + Decorative Rosette */}
                <circle cx="138" cy="89.5" r="42" fill="none" stroke="#FEF3C7" strokeWidth="3" opacity="0.86" />
                <circle cx="138" cy="89.5" r="37.5" fill="none" stroke="#78350F" strokeWidth="1.5" />
                <circle cx="138" cy="89.5" r="34" fill="#201109" />
                {/* Rosewood Bridge + Bone Saddle */}
                <rect x="38" y="44" width="18" height="90" rx="4" fill="#3B1E10" stroke="#1E0E07" strokeWidth="1.4" />
                <rect x="48" y="50" width="3.5" height="78" rx="1.5" fill="#FFFDF5" />
              </g>
            )}

            {/* 2. Top Fret Number Ruler ("标明品位": 品位 + 12..1 + 空) */}
            <g>
              {/* High-contrast dark pill for "品位" unit label (readable over any wood color!) */}
              <rect
                x="158"
                y="16"
                width="34"
                height="18"
                rx="6"
                fill="rgba(15,23,42,0.86)"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1"
              />
              <text x="175" y="28.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#F1F5F9">
                {t('品位', 'Fret')}
              </text>

              {FRET_LABELS_1_TO_12.map((f) => {
                const cx = handsFretCenterX(f);
                const isHot = activeFretSet.has(f);
                const pillW = f >= 10 ? 15.5 : 18.5;
                return (
                  <g key={`fr-lbl-${f}`}>
                    <rect
                      x={cx - pillW / 2}
                      y="16"
                      width={pillW}
                      height="18"
                      rx="5.5"
                      fill={isHot ? '#FA2D48' : 'rgba(15,23,42,0.72)'}
                      stroke={isHot ? '#FFFFFF' : 'rgba(255,255,255,0.20)'}
                      strokeWidth={isHot ? 1.2 : 0.8}
                    />
                    <text
                      x={cx}
                      y="28.5"
                      textAnchor="middle"
                      fontSize={f >= 10 ? '8.6' : '10'}
                      fontWeight="900"
                      fill={isHot ? '#FFFFFF' : '#F1F5F9'}
                      className="font-readout"
                    >
                      {f}
                    </text>
                  </g>
                );
              })}

              {/* "空" Open String Header Badge directly above nut open-string column (x=514) */}
              <rect
                x={HANDS_NUT_X + 4}
                y="16"
                width="20"
                height="18"
                rx="5.5"
                fill={openStringSet.size > 0 ? '#10B981' : 'rgba(15,23,42,0.72)'}
                stroke={openStringSet.size > 0 ? '#FFFFFF' : 'rgba(255,255,255,0.22)'}
                strokeWidth="1"
              />
              <text
                x={HANDS_NUT_X + 14}
                y="28.5"
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="900"
                fill="#FFFFFF"
              >
                {t('空', 'O')}
              </text>
            </g>

            {/* 3. Enlarged 12-Fret Rosewood Fretboard */}
            <rect
              x={HANDS_NECK_LEFT_X}
              y={HANDS_NECK_TOP_Y}
              width={HANDS_NUT_X - HANDS_NECK_LEFT_X + 4}
              height={HANDS_NECK_BOTTOM_Y - HANDS_NECK_TOP_Y}
              rx="3"
              fill="url(#hcRosewood)"
              stroke="#E5C9A1"
              strokeWidth="1.8"
            />

            {/* Active Fret Highlight Column directly on Rosewood Board */}
            {FRET_LABELS_1_TO_12.map((f) =>
              activeFretSet.has(f) ? (
                <rect
                  key={`fr-hi-${f}`}
                  x={handsFretToX(f) + 1}
                  y={HANDS_NECK_TOP_Y + 1}
                  width={Math.max(4, handsFretToX(f - 1) - handsFretToX(f) - 2)}
                  height={HANDS_NECK_BOTTOM_Y - HANDS_NECK_TOP_Y - 2}
                  fill="#FA2D48"
                  opacity="0.26"
                />
              ) : null
            )}

            {/* Metallic Fret Wires 1..12 + Ivory Bone Nut */}
            {HANDS_FRET_WIRE_XS.map((fx, idx) => (
              <line
                key={`hfw-${idx}`}
                x1={fx}
                y1={HANDS_NECK_TOP_Y}
                x2={fx}
                y2={HANDS_NECK_BOTTOM_Y}
                stroke={idx === 0 ? '#FFFDF5' : '#CBD5E1'}
                strokeWidth={idx === 0 ? 5.5 : 1.7}
              />
            ))}

            {/* Pearl Position Inlay Dots (3, 5, 7, 9, 12) */}
            {[3, 5, 7, 9].map((f) => (
              <circle key={`hi-${f}`} cx={handsFretCenterX(f)} cy={(HANDS_NECK_TOP_Y + HANDS_NECK_BOTTOM_Y) / 2} r="3.4" fill="#F8FAFC" opacity="0.45" />
            ))}
            <circle cx={handsFretCenterX(12)} cy={HANDS_NECK_TOP_Y + 21} r="3" fill="#F8FAFC" opacity="0.45" />
            <circle cx={handsFretCenterX(12)} cy={HANDS_NECK_BOTTOM_Y - 21} r="3" fill="#F8FAFC" opacity="0.45" />

            {/* Dedicated Nut Open-String Badge (x=514) SEPARATE from String Labels Column (x=542) — ZERO overlap! */}
            {HANDS_STRING_YS.map((sy, sIdx) => {
              const isOpenHit = openStringSet.has(sIdx);
              return (
                <g key={`hsl-${sIdx}`}>
                  {isOpenHit && (
                    <g>
                      <circle cx={HANDS_NUT_X + 14} cy={sy} r="6.3" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.4" />
                      <text
                        x={HANDS_NUT_X + 14}
                        y={sy + 3.1}
                        textAnchor="middle"
                        fontSize="8.3"
                        fontWeight="900"
                        fill="#FFFFFF"
                      >
                        空
                      </text>
                    </g>
                  )}
                  <text
                    x={542}
                    y={sy + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill={isOpenHit ? '#34D399' : '#CBD5E1'}
                    className="font-readout"
                  >
                    {6 - sIdx}弦
                  </text>
                </g>
              );
            })}

            {/* Acoustic Soundhole / Pickup Ripple Ring */}
            <circle ref={pickRippleRef} cx="138" cy="89.5" r="10" fill="none" stroke="#FA2D48" strokeWidth="2.6" opacity="0" />

            {/* 4. 6 Physically Vibrating Strings spanning Bridge -> Nut */}
            {HANDS_STRING_YS.map((sy, sIdx) => (
              <g key={`hgs-${sIdx}`}>
                {/* Subtle contrast under-stroke on white electric pickguard so idle strings never confuse with active orange glow */}
                {isElectric && (
                  <line
                    x1={HANDS_BRIDGE_X}
                    y1={sy}
                    x2={HANDS_NECK_LEFT_X}
                    y2={sy}
                    stroke="#0F172A"
                    strokeWidth={STRING_WIDTHS_HANDS[sIdx] + 1.2}
                    opacity="0.22"
                  />
                )}
                <path
                  ref={(el) => { stringGlowRefs.current[sIdx] = el; }}
                  d={`M ${HANDS_BRIDGE_X} ${sy} L ${HANDS_NUT_X} ${sy}`}
                  fill="none"
                  stroke={sIdx <= 2 ? '#F59E0B' : '#38BDF8'}
                  strokeWidth={STRING_WIDTHS_HANDS[sIdx] + 4.8}
                  strokeLinecap="round"
                  opacity="0"
                />
                <path
                  ref={(el) => { stringPathRefs.current[sIdx] = el; }}
                  d={`M ${HANDS_BRIDGE_X} ${sy} L ${HANDS_NUT_X} ${sy}`}
                  fill="none"
                  stroke={
                    isElectric
                      ? sIdx <= 2
                        ? '#94A3B8'
                        : '#CBD5E1'
                      : sIdx <= 2
                        ? '#E6B873'
                        : '#F8FAFC'
                  }
                  strokeWidth={STRING_WIDTHS_HANDS[sIdx]}
                  strokeLinecap="round"
                />
              </g>
            ))}

            {/* Strum Motion Arc Trail */}
            <path ref={strumTrailRef} d="M 142 46 Q 162 90 144 134" fill="none" stroke="#FA2D48" strokeWidth="5.2" strokeLinecap="round" opacity="0" />

            {/* 5. MACRO ARTICULATED 4-FINGER LEFT FRETTING HAND (Natural Curved Posture, Zero Stump/Rod Look!) */}
            <g>
              {/* Soft Thumb Tip resting cleanly behind top edge of neck */}
              <path
                d={`M ${handsLeftLayout.thumbX - 10} ${HANDS_NECK_TOP_Y} Q ${handsLeftLayout.thumbX} ${HANDS_NECK_TOP_Y - 10}, ${handsLeftLayout.thumbX + 10} ${HANDS_NECK_TOP_Y} Z`}
                fill="url(#hcSkinShade)"
                stroke="#6B4433"
                strokeWidth="1.5"
              />

              {/* Natural Angled Left Forearm & Wrist approaching from lower-right */}
              <path
                d={`M ${handsLeftLayout.palmX - 18} 198
                    Q ${handsLeftLayout.palmX - 24} 176, ${handsLeftLayout.palmX - 28} ${handsLeftLayout.palmY - 8}
                    L ${handsLeftLayout.palmX + 26} ${handsLeftLayout.palmY - 10}
                    Q ${handsLeftLayout.palmX + 34} 176, ${handsLeftLayout.palmX + 36} 198 Z`}
                fill="url(#hcSkin)"
                stroke="#6B4433"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              {/* Soft Cardigan Wrist Cuff at bottom edge */}
              <path
                d={`M ${handsLeftLayout.palmX - 23} 186 Q ${handsLeftLayout.palmX + 8} 180, ${handsLeftLayout.palmX + 40} 186 L ${handsLeftLayout.palmX + 43} 198 L ${handsLeftLayout.palmX - 26} 198 Z`}
                fill="url(#hcCardigan)"
                stroke="#47281B"
                strokeWidth="1.5"
              />
              {/* Tilted Anatomical Palm & Knuckle Arch cradling bottom of fretboard */}
              <path
                d={`M ${handsLeftLayout.palmX - 30} ${handsLeftLayout.palmY - 4}
                    Q ${handsLeftLayout.palmX - 32} ${handsLeftLayout.palmY - 22}, ${handsLeftLayout.palmX - 10} ${handsLeftLayout.palmY - 22}
                    Q ${handsLeftLayout.palmX + 14} ${handsLeftLayout.palmY - 24}, ${handsLeftLayout.palmX + 28} ${handsLeftLayout.palmY - 14}
                    Q ${handsLeftLayout.palmX + 32} ${handsLeftLayout.palmY + 4}, ${handsLeftLayout.palmX + 12} ${handsLeftLayout.palmY + 10}
                    Q ${handsLeftLayout.palmX - 18} ${handsLeftLayout.palmY + 12}, ${handsLeftLayout.palmX - 30} ${handsLeftLayout.palmY - 4} Z`}
                fill="url(#hcSkin)"
                stroke="#6B4433"
                strokeWidth="1.7"
              />

              {/* Resting (Unpressed) Fingers gently arched along lower fretboard edge so ALL 4 fingers are always clear! */}
              {handsLeftLayout.restingFingers.map((fg) => {
                const ctrlX = (fg.rootX + fg.tipX) * 0.5 + (fg.fNum >= 3 ? -3 : 3);
                const ctrlY = Math.min(fg.rootY, fg.tipY) - 6;
                const d = `M ${fg.rootX.toFixed(1)} ${fg.rootY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${fg.tipX.toFixed(1)} ${fg.tipY.toFixed(1)}`;
                return (
                  <g key={`hlr-${fg.fNum}`} opacity="0.92">
                    <path d={d} fill="none" stroke="#6B4433" strokeWidth="10.2" strokeLinecap="round" />
                    <path d={d} fill="none" stroke="#F0C7B0" strokeWidth="7.4" strokeLinecap="round" />
                    <circle cx={fg.tipX} cy={fg.tipY} r="3.2" fill="#FFF3EB" opacity="0.7" />
                  </g>
                );
              })}

              {/* Barre Index Bar Overlay */}
              {isBarre && handsLeftLayout.pressedFingers.length > 0 && (
                <rect
                  x={Math.max(...handsLeftLayout.pressedFingers.map((f) => f.tipX)) - 6}
                  y={HANDS_NECK_TOP_Y + 2}
                  width="12"
                  height={HANDS_NECK_BOTTOM_Y - HANDS_NECK_TOP_Y - 4}
                  rx="6"
                  fill={FINGER_COLORS[1]?.hex || '#22D3EE'}
                  opacity="0.9"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}

              {/* Active Pressed Fingers — graceful curved arch landing dead-center on exact fret & string! */}
              {handsLeftLayout.pressedFingers.map((fg) => {
                const archBend = fg.fNum >= 3 ? -7 : 6;
                const ctrlX = (fg.rootX + fg.tipX) * 0.5 + archBend;
                const ctrlY = (fg.rootY + fg.tipY) * 0.5 + 3;
                const d = `M ${fg.rootX.toFixed(1)} ${fg.rootY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${fg.tipX.toFixed(1)} ${fg.tipY.toFixed(1)}`;
                return (
                  <g key={`hlf-${fg.fNum}`}>
                    {/* Outer shadow outline */}
                    <path d={d} fill="none" stroke="#6B4433" strokeWidth="10.8" strokeLinecap="round" />
                    {/* Warm cel-shaded finger body */}
                    <path d={d} fill="none" stroke="#FAD8C4" strokeWidth="7.8" strokeLinecap="round" />
                    {/* Soft highlight along finger arch */}
                    <path d={d} fill="none" stroke="#FFF4EC" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
                    {/* Color-coded fingertip badge */}
                    <circle cx={fg.tipX} cy={fg.tipY} r="7.8" fill={fg.color} stroke="#FFFFFF" strokeWidth="1.7" />
                    <text x={fg.tipX} y={fg.tipY + 3.4} textAnchor="middle" fontSize="9.6" fontWeight="900" fill="#FFFFFF">
                      {fg.label}
                    </text>
                  </g>
                );
              })}

              {/* Frosted Dark Pill for Left Hand Legend — always 100% legible, never lost on skin! */}
              <rect x="386" y="177" width="166" height="17" rx="6.5" fill="rgba(15,23,42,0.82)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
              <text x="469" y="188.8" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#E2E8F0">
                {t('左手按弦（1青 2紫 3粉 4金）', 'Left Hand (1-4 Fingers)')}
              </text>
            </g>

            {/* 6. MACRO ARTICULATED RIGHT HAND (Exact Trig Targeting on Active String + Pick vs Fingerstyle P/i!) */}
            <g>
              {/* Cardigan Sleeve approaching naturally from upper-left bout */}
              <path
                d="M 0 58 Q 22 60, 44 76 L 34 106 Q 14 96, 0 90 Z"
                fill="url(#hcCardigan)"
                stroke="#47281B"
                strokeWidth="1.7"
              />

              {/* Animated Forearm + Multi-Finger Hand pivoting around exact midline (36, 89.5) -> contact tip (148, 89.5)! */}
              <g ref={rightArmPivotRef} transform={`rotate(0 ${HANDS_RIGHT_ELBOW_X} ${HANDS_RIGHT_ELBOW_Y})`}>
                {/* Tapered Forearm & Wrist */}
                <path
                  d="M 32 76 Q 72 78, 108 77 L 106 101 Q 70 102, 28 98 Z"
                  fill="url(#hcSkin)"
                  stroke="#6B4433"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                {/* Curled Support Fingers (Middle / Ring / Pinky tucked naturally underneath hand) */}
                <path
                  d="M 118 98 Q 134 106, 140 112 Q 132 117, 118 110 Z"
                  fill="url(#hcSkinShade)"
                  stroke="#6B4433"
                  strokeWidth="1.4"
                />
                <path
                  d="M 111 101 Q 124 111, 130 118 Q 122 122, 108 112 Z"
                  fill="url(#hcSkinShade)"
                  stroke="#6B4433"
                  strokeWidth="1.4"
                />
                <path
                  d="M 104 102 Q 114 114, 119 120 Q 111 123, 100 112 Z"
                  fill="url(#hcSkinShade)"
                  stroke="#6B4433"
                  strokeWidth="1.3"
                />
                {/* Sculpted Back of Hand & Knuckle Arch */}
                <path
                  d="M 102 76 Q 124 72, 136 81 Q 142 91, 132 103 Q 118 108, 104 102 Z"
                  fill="url(#hcSkin)"
                  stroke="#6B4433"
                  strokeWidth="1.7"
                />
                {/* Curled Index Finger (i) */}
                <path
                  d="M 126 83 Q 142 84, 146 93 Q 138 98, 126 95"
                  fill="url(#hcSkin)"
                  stroke="#6B4433"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />

                {usesPick ? (
                  /* Pick Mode (Electric & Strumming): Crimson Teardrop Pick pinched cleanly between Thumb & Index! */
                  <g>
                    {/* Teardrop Crimson Pick — exact tip at (148, 89.5) */}
                    <path
                      d="M 134 83 Q 144 82, 148 89.5 Q 144 97, 134 96 Q 129 89.5, 134 83 Z"
                      fill="#FA2D48"
                      stroke="#FFFFFF"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                    {/* Opposable Thumb pressing top of pick */}
                    <path
                      d="M 112 79 Q 128 77, 139 85 Q 136 91, 122 89 Q 112 87, 112 79 Z"
                      fill="url(#hcSkin)"
                      stroke="#6B4433"
                      strokeWidth="1.5"
                    />
                  </g>
                ) : (
                  /* Acoustic Fingerstyle Mode (拇指 P / 指弹分解): NO Pick! Extended Thumb (P) + Curled Index (i) */
                  <g>
                    {/* Extended Acoustic Fingerstyle Thumb reaching exact string contact point (148, 89.5) */}
                    <path
                      d="M 114 78 Q 132 76, 148 87 Q 148 93, 136 93 Q 122 92, 114 86 Z"
                      fill="url(#hcSkin)"
                      stroke="#6B4433"
                      strokeWidth="1.6"
                    />
                    {/* Small Finger Role Highlight Dot (Amber P for bass thumb / Cyan i for treble fingers) */}
                    <circle
                      cx={rightAction === 'pick-finger' ? 144 : 144}
                      cy={rightAction === 'pick-finger' ? 92 : 89.5}
                      r="5.5"
                      fill={rightAction === 'pick-finger' ? '#06B6D4' : '#F59E0B'}
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                    />
                    <text
                      x={144}
                      y={rightAction === 'pick-finger' ? 94.8 : 92.4}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="900"
                      fill="#FFFFFF"
                    >
                      {rightAction === 'pick-finger' ? 'i' : 'P'}
                    </text>
                  </g>
                )}
              </g>

              {/* Soft Cardigan Cuff Cap sealing elbow seam */}
              <ellipse
                cx={HANDS_RIGHT_ELBOW_X}
                cy={HANDS_RIGHT_ELBOW_Y}
                rx="13"
                ry="15"
                transform={`rotate(12 ${HANDS_RIGHT_ELBOW_X} ${HANDS_RIGHT_ELBOW_Y})`}
                fill="#FFFDF9"
                stroke="#47281B"
                strokeWidth="1.7"
              />

              {/* Frosted Dark Pill for Right Hand Legend — crisp contrast over dark stage & wood edge */}
              <rect x="8" y="177" width="94" height="17" rx="6.5" fill="rgba(15,23,42,0.82)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
              <text x="55" y="188.8" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#E2E8F0">
                {usesPick ? t('右手拨片/扫弦', 'Right Hand Pick') : t('右手手指拨弦', 'Right Hand Fingers')}
              </text>
            </g>
          </svg>
        </div>
      ) : (
        /* =================================================================== */
        /* VIEW 2: FULL ANIME GIRL TEACHER "小音老师" PREVIEW STAGE            */
        /* =================================================================== */
        <div className={`relative w-full ${compact ? 'max-h-[168px]' : 'max-h-[238px]'} flex items-center justify-center`}>
          <svg
            data-testid="cartoon-stage-svg"
            viewBox="0 0 520 262"
            className={`w-full h-auto ${compact ? 'max-h-[168px]' : 'max-h-[238px]'} block`}
            role="img"
            aria-label={t('日漫少女吉他老师小音全景示范舞台', 'Anime guitar teacher XiaoYin full view')}
          >
            <defs>
              <radialGradient id="xySunGlow" cx="22%" cy="18%" r="62%">
                <stop offset="0%" stopColor={isElectric ? '#38BDF8' : '#FDE68A'} stopOpacity={isElectric ? '0.26' : '0.52'} />
                <stop offset="100%" stopColor={isElectric ? '#0F172A' : '#FFF7ED'} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="xyCrimsonGlow" cx="82%" cy="22%" r="48%">
                <stop offset="0%" stopColor="#FA2D48" stopOpacity={isElectric ? '0.25' : '0.16'} />
                <stop offset="100%" stopColor="#FA2D48" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="xyAcousticTop" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F5D399" />
                <stop offset="52%" stopColor="#E3AC63" />
                <stop offset="100%" stopColor="#B97635" />
              </linearGradient>
              <linearGradient id="xyElectricBody" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="50%" stopColor="#0EA5E9" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
              <linearGradient id="xyNeckWood" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3B2114" />
                <stop offset="50%" stopColor="#4F2D1C" />
                <stop offset="100%" stopColor="#2B160C" />
              </linearGradient>
              <linearGradient id="xyHair" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#854D38" />
                <stop offset="55%" stopColor="#633626" />
                <stop offset="100%" stopColor="#452317" />
              </linearGradient>
              <linearGradient id="xySkin" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF0E5" />
                <stop offset="100%" stopColor="#FAD8C4" />
              </linearGradient>
              <linearGradient id="xyCardigan" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF9" />
                <stop offset="100%" stopColor="#F5E6D3" />
              </linearGradient>
            </defs>

            <rect x="0" y="0" width="520" height="262" fill="url(#xySunGlow)" />
            <rect x="0" y="0" width="520" height="262" fill="url(#xyCrimsonGlow)" />

            <g opacity={isElectric ? 0.22 : 0.42}>
              <rect x="16" y="14" width="94" height="118" rx="10" fill={isElectric ? '#1E3A8A' : '#FFFFFF'} stroke={isElectric ? '#38BDF8' : '#FDBA74'} strokeWidth="1.5" />
              <line x1="63" y1="14" x2="63" y2="132" stroke={isElectric ? '#38BDF8' : '#FDBA74'} strokeWidth="1.3" />
              <line x1="16" y1="73" x2="110" y2="73" stroke={isElectric ? '#38BDF8' : '#FDBA74'} strokeWidth="1.3" />
              <text x="442" y="50" fontSize="18" fill={isElectric ? '#38BDF8' : '#FA2D48'} opacity={playing ? 0.9 : 0.45}>♪</text>
              <text x="472" y="74" fontSize="14" fill={isElectric ? '#F472B6' : '#F59E0B'} opacity={playing ? 0.85 : 0.4}>♫</text>
            </g>

            {/* Speech Bubble */}
            <g transform="translate(12, 16)">
              <path
                d="M 12 0 L 184 0 Q 196 0, 196 12 L 196 28 L 208 38 L 196 42 Q 196 52, 184 52 L 12 52 Q 0 52, 0 40 L 0 12 Q 0 0, 12 0 Z"
                fill={isElectric ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)'}
                stroke={isElectric ? 'rgba(56, 189, 248, 0.48)' : 'rgba(250, 45, 72, 0.30)'}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <text x="10" y="15" fontSize="9.2" fontWeight="800" fill="#FA2D48">
                {t('小音老师提示', 'XIAOYIN TIP')}
              </text>
              <text x="10" y="29" fontSize="9.8" fontWeight="650" fill={isElectric ? '#F1F5F9' : '#1E293B'}>
                {cueLine1}
              </text>
              {cueLine2 && (
                <text x="10" y="42.5" fontSize="9.8" fontWeight="650" fill={isElectric ? '#CBD5E1' : '#334155'}>
                  {cueLine2}
                </text>
              )}
            </g>

            {/* Ponytail + Ribbon */}
            <g ref={ponytailRef}>
              <path d="M 290 64 Q 332 58, 344 96 Q 350 132, 326 154 Q 316 124, 304 102 Q 294 86, 286 76 Z" fill="url(#xyHair)" stroke="#3B1D13" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M 310 74 Q 328 84, 330 112" fill="none" stroke="#B5765B" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
              <path d="M 288 60 L 306 50 L 302 68 Z M 288 62 L 310 66 L 298 78 Z" fill="#FA2D48" stroke="#9F1239" strokeWidth="1.2" strokeLinejoin="round" />
              <circle cx="290" cy="64" r="4.5" fill="#FF4D6A" stroke="#9F1239" strokeWidth="1.2" />
            </g>

            {/* Torso */}
            <g>
              <path d="M 218 144 Q 232 126, 260 126 Q 288 126, 304 144 L 316 248 L 204 248 Z" fill="url(#xyCardigan)" stroke="#47281B" strokeWidth="2" strokeLinejoin="round" />
              <path d="M 243 126 L 260 158 L 277 126 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <path d="M 242 126 L 252 146 L 260 138 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
              <path d="M 278 126 L 268 146 L 260 138 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
              <path d="M 260 140 L 249 135 L 251 146 Z M 260 140 L 271 135 L 269 146 Z" fill="#FA2D48" />
              <circle cx="260" cy="140" r="3" fill="#BE123C" />
              <path d="M 225 134 L 242 130 L 222 186 L 207 182 Z" fill="#27272A" stroke="#52525B" strokeWidth="1" />
              <path d="M 206 234 L 314 234 L 320 262 L 200 262 Z" fill="#2A3347" />
            </g>

            {/* Connected Left Sleeve */}
            <path
              d={`M 294 140 Q ${(294 + fullLeftIK.elbowX) * 0.5 + 14} 178, ${fullLeftIK.elbowX + 9} ${fullLeftIK.elbowY - 2} L ${fullLeftIK.elbowX - 11} ${fullLeftIK.elbowY + 6} Q ${(284 + fullLeftIK.elbowX) * 0.5 - 4} 188, 286 158 Z`}
              fill="url(#xyCardigan)"
              stroke="#47281B"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Anime Head */}
            <g ref={headGroupRef}>
              <rect x="251" y="112" width="18" height="20" rx="6" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />
              <path d="M 252 120 Q 260 125, 268 120" fill="none" stroke="#E5B299" strokeWidth="2.5" opacity="0.7" />
              <path d="M 221 66 Q 219 112, 232 126 L 288 126 Q 301 112, 299 66 Z" fill="url(#xyHair)" stroke="#3B1D13" strokeWidth="1.8" />
              <ellipse cx="226" cy="88" rx="4.5" ry="6.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />
              <ellipse cx="294" cy="88" rx="4.5" ry="6.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />
              <path d="M 229 66 Q 228 104, 244 115 Q 260 123, 276 115 Q 292 104, 291 66 Q 290 42, 260 42 Q 230 42, 229 66 Z" fill="url(#xySkin)" stroke="#5A3728" strokeWidth="1.8" />
              <ellipse cx="241" cy="98" rx="6.5" ry="3.2" fill="#FB7185" opacity="0.34" />
              <ellipse cx="279" cy="98" rx="6.5" ry="3.2" fill="#FB7185" opacity="0.34" />
              {blinking ? (
                <g stroke="#3B1D13" strokeWidth="2.2" strokeLinecap="round" fill="none">
                  <path d="M 239 87 Q 246 83, 253 87" />
                  <path d="M 267 87 Q 274 83, 281 87" />
                </g>
              ) : (
                <g>
                  <ellipse cx="246" cy="86" rx="7.2" ry="8.2" fill="#FFFFFF" />
                  <ellipse cx={246 + fullLeftIK.eyeLookX} cy={playing ? 88.2 : 86.8} rx="4.8" ry="6" fill="#5A301F" />
                  <circle cx={246 + fullLeftIK.eyeLookX} cy={playing ? 89 : 87.5} r="2.3" fill="#2A120A" />
                  <circle cx={244 + fullLeftIK.eyeLookX * 0.6} cy="83.5" r="2.1" fill="#FFFFFF" />
                  <circle cx={248.5 + fullLeftIK.eyeLookX * 0.6} cy="89.5" r="1" fill="#FFFFFF" />
                  <path d="M 238 82 Q 246 76, 254 81" fill="none" stroke="#2D150D" strokeWidth="2.5" strokeLinecap="round" />

                  <ellipse cx="274" cy="86" rx="7.2" ry="8.2" fill="#FFFFFF" />
                  <ellipse cx={274 + fullLeftIK.eyeLookX} cy={playing ? 88.2 : 86.8} rx="4.8" ry="6" fill="#5A301F" />
                  <circle cx={274 + fullLeftIK.eyeLookX} cy={playing ? 89 : 87.5} r="2.3" fill="#2A120A" />
                  <circle cx={272 + fullLeftIK.eyeLookX * 0.6} cy="83.5" r="2.1" fill="#FFFFFF" />
                  <circle cx={276.5 + fullLeftIK.eyeLookX * 0.6} cy="89.5" r="1" fill="#FFFFFF" />
                  <path d="M 266 81 Q 274 76, 282 82" fill="none" stroke="#2D150D" strokeWidth="2.5" strokeLinecap="round" />
                </g>
              )}
              <path d="M 239 74 Q 246 71.5, 252 74" fill="none" stroke="#5A3122" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M 268 74 Q 274 71.5, 281 74" fill="none" stroke="#5A3122" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M 259.5 94 L 260.5 96" stroke="#B68068" strokeWidth="1.2" strokeLinecap="round" />
              {playing && activeBeat === 0 ? (
                <path d="M 254 103 Q 260 110, 266 103 Q 260 105, 254 103 Z" fill="#F43F5E" stroke="#6B2B2B" strokeWidth="1.2" />
              ) : (
                <path d="M 253.5 103.5 Q 260 108.5, 266.5 103.5" fill="none" stroke="#7A3E3E" strokeWidth="1.7" strokeLinecap="round" />
              )}
              <path
                d="M 222 76 Q 220 38, 258 34 Q 296 35, 298 76 Q 295 100, 290 110 Q 289 82, 284 68 Q 279 79, 273 76 Q 270 61, 262 56 Q 255 72, 245 76 Q 242 64, 236 66 Q 231 84, 230 110 Q 224 98, 222 76 Z"
                fill="url(#xyHair)"
                stroke="#3B1D13"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path d="M 237 52 Q 250 45, 262 50 M 268 50 Q 278 46, 286 54" fill="none" stroke="#D6A084" strokeWidth="2.3" strokeLinecap="round" opacity="0.65" />
            </g>

            {/* Full-View Guitar */}
            <g>
              {isElectric ? (
                <g>
                  <path d="M 104 162 Q 120 132, 164 136 Q 192 140, 212 152 Q 234 138, 252 148 Q 260 156, 248 172 L 264 176 L 264 220 L 248 224 Q 256 240, 238 244 Q 216 246, 198 238 Q 152 252, 114 236 Q 86 218, 92 186 Q 94 170, 104 162 Z" fill="url(#xyElectricBody)" stroke="#0C4A6E" strokeWidth="2.2" />
                  <path d="M 164 150 Q 214 148, 242 168 L 244 222 Q 212 238, 174 230 Q 158 214, 164 150 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
                  {[178, 200, 222].map((px) => (
                    <rect key={px} x={px} y="175" width="9" height="46" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />
                  ))}
                  <rect x="136" y="174" width="16" height="48" rx="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1.3" />
                </g>
              ) : (
                <g>
                  <path d="M 96 164 Q 112 126, 164 134 Q 196 142, 214 148 Q 254 142, 266 172 L 266 226 Q 254 252, 214 246 Q 194 250, 164 252 Q 110 256, 94 218 Q 88 190, 96 164 Z" fill="#7C3F1D" transform="translate(-3, 4)" />
                  <path d="M 96 164 Q 112 126, 164 134 Q 196 142, 214 148 Q 254 142, 266 172 L 266 226 Q 254 252, 214 246 Q 194 250, 164 252 Q 110 256, 94 218 Q 88 190, 96 164 Z" fill="url(#xyAcousticTop)" stroke="#6D3819" strokeWidth="2.2" />
                  <path d="M 192 222 Q 214 220, 232 232 Q 222 246, 198 242 Q 186 234, 192 222 Z" fill="#5C1D0C" opacity="0.88" />
                  <circle cx="204" cy="198" r="27" fill="none" stroke="#FEF3C7" strokeWidth="2.2" opacity="0.85" />
                  <circle cx="204" cy="198" r="21.5" fill="#231209" />
                  <rect x="137" y="172" width="14" height="52" rx="3" fill="#3B1E10" stroke="#1E0E07" strokeWidth="1.2" />
                  <rect x="145" y="177" width="3" height="42" rx="1" fill="#FFFDF5" />
                </g>
              )}

              {/* Neck & Fret Wires + Compact Fret Number Marks (1, 3, 5, 7, 9, 12) */}
              <rect x="258" y={FULL_NECK_TOP_Y} width="202" height={FULL_NECK_BOTTOM_Y - FULL_NECK_TOP_Y} rx="2" fill="url(#xyNeckWood)" stroke="#D6B999" strokeWidth="1.4" />
              {FULL_FRET_WIRE_XS.map((fx, idx) => (
                <line key={`fw-${idx}`} x1={fx} y1={FULL_NECK_TOP_Y} x2={fx} y2={FULL_NECK_BOTTOM_Y} stroke={idx === 0 ? '#FFFDF5' : '#CBD5E1'} strokeWidth={idx === 0 ? 4 : 1.3} />
              ))}
              {[1, 3, 5, 7, 9, 12].map((f) => (
                <text
                  key={`fn-${f}`}
                  x={fullFretPressX(f)}
                  y={FULL_NECK_TOP_Y - 6}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill={activeFretSet.has(f) ? '#FA2D48' : isElectric ? '#CBD5E1' : '#78350F'}
                  stroke={isElectric ? '#0F172A' : '#FFF7ED'}
                  strokeWidth="2.6"
                  paintOrder="stroke"
                >
                  {f}
                </text>
              ))}

              {/* Headstock */}
              {isElectric ? (
                <g>
                  <path d="M 456 177 L 488 166 Q 511 164, 513 184 Q 515 204, 498 209 Q 480 212, 466 219 L 456 219 Z" fill="#E5C392" stroke="#78350F" strokeWidth="1.6" />
                  {[462, 470, 478, 486, 494, 502].map((px, i) => (
                    <circle key={`st-peg-${px}`} cx={px} cy={171 - i * 1.1} r="2.7" fill="#F1F5F9" stroke="#475569" strokeWidth="0.9" />
                  ))}
                </g>
              ) : (
                <g>
                  <path d="M 456 177 L 500 168 Q 512 172, 512 198 Q 512 224, 500 228 L 456 219 Z" fill="#4A2615" stroke="#29150B" strokeWidth="1.6" />
                  {[468, 482, 496].map((px) => (
                    <g key={`tp-${px}`}>
                      <circle cx={px} cy="166" r="3.2" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
                      <circle cx={px} cy="230" r="3.2" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
                    </g>
                  ))}
                </g>
              )}

              <circle ref={pickRippleRef} cx="204" cy="198" r="8" fill="none" stroke="#FA2D48" strokeWidth="2.2" opacity="0" />

              {FULL_STRING_YS.map((sy, sIdx) => (
                <g key={`gs-${sIdx}`}>
                  <path ref={(el) => { stringGlowRefs.current[sIdx] = el; }} d={`M ${FULL_BRIDGE_X} ${sy} L ${FULL_NUT_X} ${sy}`} fill="none" stroke={sIdx <= 2 ? '#F59E0B' : '#38BDF8'} strokeWidth={STRING_WIDTHS_FULL[sIdx] + 3.5} strokeLinecap="round" opacity="0" />
                  <path ref={(el) => { stringPathRefs.current[sIdx] = el; }} d={`M ${FULL_BRIDGE_X} ${sy} L ${FULL_NUT_X} ${sy}`} fill="none" stroke={sIdx <= 2 ? '#E2B46D' : '#F1F5F9'} strokeWidth={STRING_WIDTHS_FULL[sIdx]} strokeLinecap="round" />
                </g>
              ))}

              <path ref={strumTrailRef} d="M 196 172 Q 210 198 197 224" fill="none" stroke="#FA2D48" strokeWidth="4" strokeLinecap="round" opacity="0" />
            </g>

            {/* Full-View Connected Left Hand */}
            <g>
              <ellipse cx={fullLeftIK.palmX} cy={FULL_NECK_TOP_Y - 2} rx="6.5" ry="4" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.3" />
              <path
                d={`M ${fullLeftIK.elbowX - 6} ${fullLeftIK.elbowY - 3} Q ${(fullLeftIK.elbowX + fullLeftIK.palmX) * 0.5} ${fullLeftIK.elbowY + 5}, ${fullLeftIK.palmX - 11} ${fullLeftIK.palmY - 4} L ${fullLeftIK.palmX + 12} ${fullLeftIK.palmY - 2} Q ${(fullLeftIK.elbowX + fullLeftIK.palmX) * 0.5 + 8} ${fullLeftIK.elbowY + 14}, ${fullLeftIK.elbowX + 6} ${fullLeftIK.elbowY + 7} Z`}
                fill="url(#xySkin)"
                stroke="#6B4433"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <ellipse cx={fullLeftIK.elbowX} cy={fullLeftIK.elbowY + 1} rx="10" ry="5.5" transform={`rotate(-18 ${fullLeftIK.elbowX} ${fullLeftIK.elbowY + 1})`} fill="#FFFDF9" stroke="#47281B" strokeWidth="1.5" />
              <ellipse cx={fullLeftIK.palmX} cy={fullLeftIK.palmY} rx="13.5" ry="8.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.5" />
              {isBarre && fullLeftIK.fingers.length > 0 && (
                <rect x={Math.max(...fullLeftIK.fingers.map((f) => f.tipX)) - 4.5} y={FULL_NECK_TOP_Y + 1} width="9" height={FULL_NECK_BOTTOM_Y - FULL_NECK_TOP_Y - 2} rx="4.5" fill={FINGER_COLORS[1]?.hex || '#22D3EE'} opacity="0.88" stroke="#FFFFFF" strokeWidth="1.3" />
              )}
              {fullLeftIK.fingers.map((fg, idx) => {
                const ctrlX = (fg.rootX + fg.tipX) * 0.5;
                const ctrlY = (fg.rootY + fg.tipY) * 0.5 + 3;
                const d = `M ${fg.rootX.toFixed(1)} ${fg.rootY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${fg.tipX.toFixed(1)} ${fg.tipY.toFixed(1)}`;
                return (
                  <g key={`lf-${idx}`}>
                    <path d={d} fill="none" stroke="#6B4433" strokeWidth="9.2" strokeLinecap="round" />
                    <path d={d} fill="none" stroke="#FAD8C4" strokeWidth="6.8" strokeLinecap="round" />
                    <circle cx={fg.tipX} cy={fg.tipY} r="6.0" fill={fg.color} stroke="#FFFFFF" strokeWidth="1.4" />
                    <text x={fg.tipX} y={fg.tipY + 3.1} textAnchor="middle" fontSize="8.3" fontWeight="900" fill="#FFFFFF">
                      {fg.label}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Full-View Connected Right Arm */}
            <g>
              <path d="M 222 140 Q 178 134, 144 148 Q 126 158, 124 176 L 146 180 Q 152 164, 174 158 Q 198 154, 224 158 Z" fill="url(#xyCardigan)" stroke="#47281B" strokeWidth="1.8" strokeLinejoin="round" />
              <g ref={rightArmPivotRef} transform={`rotate(2 ${FULL_RIGHT_ELBOW_X} ${FULL_RIGHT_ELBOW_Y})`}>
                <path d="M 132 168 Q 162 178, 192 189 L 188 203 Q 156 194, 128 182 Z" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.5" strokeLinejoin="round" />
                <ellipse cx="195" cy="196" rx="10.5" ry="8.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.5" />
                <polygon points="200,192 213,198 200,204" fill="#FA2D48" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
              </g>
              <ellipse cx={FULL_RIGHT_ELBOW_X} cy={FULL_RIGHT_ELBOW_Y} rx="11" ry="7" transform={`rotate(24 ${FULL_RIGHT_ELBOW_X} ${FULL_RIGHT_ELBOW_Y})`} fill="#FFFDF9" stroke="#47281B" strokeWidth="1.6" />
            </g>
          </svg>
        </div>
      )}
    </div>
  );
};
