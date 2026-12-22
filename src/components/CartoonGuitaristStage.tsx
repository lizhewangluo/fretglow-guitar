import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Eye, EyeOff } from 'lucide-react';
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
  /** Whether playback is actively running */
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

/**
 * Guitar geometry inside viewBox="0 0 520 264":
 * Viewer watches a right-handed guitar teacher sitting across from them:
 * - Guitar body on viewer's LEFT (cx ~ 178), neck extending to viewer's RIGHT (x = 258..456)
 * - Right arm (viewer's LEFT) drapes IN FRONT OF upper-left guitar bout to elbow pivot (134, 174),
 *   and forearm pivots smoothly around (134, 174) so the hand sweeps strings at x ~ 196!
 * - Left arm (viewer's RIGHT) connects dynamically via 2-segment IK:
 *   Shoulder (296, 144) -> Elbow cuff (elbowX, 236) -> Skin forearm -> Palm cradling neck at (palmX, 224)
 *   -> Curved anime fingers reaching directly onto exact (fretX, stringY)!
 * - Strings top -> bottom: 6E (s=0, y=181) .. 1e (s=5, y=216).
 */
const NUT_X = 456;
const BRIDGE_X = 148;
const NECK_TOP_Y = 178;
const NECK_BOTTOM_Y = 218;
const STRING_YS = [181, 188, 195, 202, 209, 216] as const;
const STRING_WIDTHS = [2.4, 2.05, 1.75, 1.45, 1.15, 0.9] as const;
const RIGHT_ELBOW_X = 134;
const RIGHT_ELBOW_Y = 174;

function fretToX(fret: number): number {
  const clamped = Math.max(0, Math.min(14, fret));
  if (clamped === 0) return NUT_X + 6;
  const ratio = 1 - Math.pow(0.932, clamped);
  const maxRatio = 1 - Math.pow(0.932, 14);
  return NUT_X - (ratio / maxRatio) * 192;
}

function fretPressX(fret: number): number {
  if (fret <= 0) return NUT_X - 4;
  const wireF = fretToX(fret);
  const wirePrev = fretToX(fret - 1);
  return wireF + (wirePrev - wireF) * 0.34;
}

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
  // Never push a lonely 1-2 char tail or trailing punctuation onto line 2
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

const FRET_WIRE_XS = Array.from({ length: 13 }, (_, i) => fretToX(i));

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

  const stringPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const stringGlowRefs = useRef<(SVGPathElement | null)[]>([]);
  const stringAmpRef = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const stringPhaseRef = useRef<number[]>([0, 1.1, 2.2, 3.3, 4.4, 5.5]);
  const headGroupRef = useRef<SVGGElement | null>(null);
  const ponytailRef = useRef<SVGGElement | null>(null);
  const rightArmPivotRef = useRef<SVGGElement | null>(null);
  const strumTrailRef = useRef<SVGPathElement | null>(null);
  const pickRippleRef = useRef<SVGCircleElement | null>(null);

  // Pure elbow-pivot rotation for right arm: -16 deg (above 6E) .. +18 deg (below 1e)
  const rightRotRef = useRef<number>(2);
  const rightTargetRotRef = useRef<number>(2);
  const trailAlphaRef = useRef<number>(0);
  const trailDirRef = useRef<'down' | 'up'>('down');
  const rippleStateRef = useRef<{ r: number; alpha: number; y: number; color: string }>({
    r: 4,
    alpha: 0,
    y: 198,
    color: '#FA2D48',
  });

  const playingRef = useRef(playing);
  const bpmRef = useRef(bpm);
  const beatAnchorRef = useRef(performance.now());
  useEffect(() => {
    playingRef.current = playing;
    if (playing) beatAnchorRef.current = performance.now();
  }, [playing]);
  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  // Natural anime blinking loop (every 2.6s–5.0s)
  useEffect(() => {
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
  }, []);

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
    const baseAmp = isMuted ? 1.8 : isAccent ? 5.6 : 4.2;

    stringsToExcite.forEach((s) => {
      if (s >= 0 && s < 6) {
        stringAmpRef.current[s] = Math.min(6.2, Math.max(stringAmpRef.current[s], baseAmp));
        stringPhaseRef.current[s] = 0;
      }
    });

    const avgY =
      stringsToExcite.length > 0
        ? stringsToExcite.reduce((acc, s) => acc + (STRING_YS[s] ?? 198), 0) / stringsToExcite.length
        : 198;
    // Map target string Y (181..216) to exact elbow rotation angle around (134, 174) for hand at (196, 198)
    const stringRotDeg = ((avgY - 196) / 22) * 14;

    if (rightAction === 'strum-down' || rightAction === 'strum-down-accent' || rightAction === 'slide') {
      rightRotRef.current = -15;
      rightTargetRotRef.current = isAccent ? 18 : 14;
      trailAlphaRef.current = isAccent ? 0.92 : 0.68;
      trailDirRef.current = 'down';
      rippleStateRef.current = { r: 6, alpha: 0.85, y: 202, color: isAccent ? '#FA2D48' : '#FF9500' };
    } else if (rightAction === 'strum-up' || rightAction === 'strum-up-accent') {
      rightRotRef.current = 16;
      rightTargetRotRef.current = -13;
      trailAlphaRef.current = isAccent ? 0.88 : 0.65;
      trailDirRef.current = 'up';
      rippleStateRef.current = { r: 6, alpha: 0.78, y: 196, color: '#06B6D4' };
    } else if (rightAction === 'chuck' || rightAction === 'palm-mute' || rightAction === 'slap') {
      rightRotRef.current = -6;
      rightTargetRotRef.current = 6;
      trailAlphaRef.current = 0.42;
      trailDirRef.current = 'down';
      rippleStateRef.current = { r: 7, alpha: 0.9, y: 198, color: '#F43F5E' };
    } else if (rightAction === 'pick-bass' || rightAction === 'pick-finger' || rightAction === 'pinch') {
      const kick = rightAction === 'pick-bass' ? 5.5 : -5.5;
      rightRotRef.current = stringRotDeg - kick * 0.65;
      rightTargetRotRef.current = stringRotDeg + kick * 0.5;
      rippleStateRef.current = {
        r: 5,
        alpha: 0.82,
        y: avgY,
        color: rightAction === 'pick-bass' ? '#F59E0B' : '#22D3EE',
      };
    }
  }, [actionTrigger, rightAction, pluckedStrings, activeNotes]);

  // 60fps Physics Loop
  useEffect(() => {
    if (collapsed) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // 1) 6 strings damped standing-wave physics
      const amps = stringAmpRef.current;
      const phases = stringPhaseRef.current;
      for (let s = 0; s < 6; s++) {
        const y = STRING_YS[s];
        const amp = amps[s];
        const pathEl = stringPathRefs.current[s];
        const glowEl = stringGlowRefs.current[s];
        if (amp > 0.04) {
          phases[s] += dt * (44 + s * 9);
          amps[s] = amp * Math.pow(0.05, dt);
          const dy = Math.sin(phases[s]) * amp;
          const midX = (BRIDGE_X + NUT_X) * 0.48;
          const d = `M ${BRIDGE_X} ${y} Q ${midX.toFixed(1)} ${(y + dy).toFixed(2)} ${NUT_X} ${y}`;
          if (pathEl) pathEl.setAttribute('d', d);
          if (glowEl) {
            glowEl.setAttribute('d', d);
            glowEl.setAttribute('opacity', Math.min(0.85, amp / 4.2).toFixed(2));
          }
        } else {
          amps[s] = 0;
          const flatD = `M ${BRIDGE_X} ${y} L ${NUT_X} ${y}`;
          if (pathEl && pathEl.getAttribute('d') !== flatD) pathEl.setAttribute('d', flatD);
          if (glowEl && glowEl.getAttribute('opacity') !== '0') glowEl.setAttribute('opacity', '0');
        }
      }

      // 2) Pure Elbow-Pivot Right Arm Rotation (zero floating disconnected seam!)
      rightRotRef.current += (rightTargetRotRef.current - rightRotRef.current) * Math.min(1, dt * 16);
      rightTargetRotRef.current += (2 - rightTargetRotRef.current) * Math.min(1, dt * 3.8);
      if (rightArmPivotRef.current) {
        rightArmPivotRef.current.setAttribute(
          'transform',
          `rotate(${rightRotRef.current.toFixed(2)} ${RIGHT_ELBOW_X} ${RIGHT_ELBOW_Y})`
        );
      }

      // 3) Strum Motion Arc Trail
      if (strumTrailRef.current) {
        if (trailAlphaRef.current > 0.02) {
          trailAlphaRef.current *= Math.pow(0.015, dt);
          strumTrailRef.current.setAttribute('opacity', trailAlphaRef.current.toFixed(2));
          strumTrailRef.current.setAttribute(
            'd',
            trailDirRef.current === 'down'
              ? 'M 196 172 Q 210 198 197 224'
              : 'M 197 224 Q 210 198 196 172'
          );
        } else {
          trailAlphaRef.current = 0;
          strumTrailRef.current.setAttribute('opacity', '0');
        }
      }

      // 4) Acoustic Ripple Ring
      if (pickRippleRef.current) {
        const rp = rippleStateRef.current;
        if (rp.alpha > 0.02) {
          rp.r += dt * 54;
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

      // 5) Subtle Natural Head Groove & Delayed Ponytail Follow-Through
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

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed]);

  // Dynamic 2-Segment IK for Left Arm (Shoulder 296,144 -> Elbow -> Connected Forearm -> Palm -> Exact Fingers)
  const leftArmIK = useMemo(() => {
    const fretted = activeNotes.filter((n) => n.f > 0);
    const rawPalmX =
      fretted.length > 0
        ? fretted.reduce((sum, n) => sum + fretPressX(n.f), 0) / fretted.length
        : fretPressX(1.5);
    const palmX = Math.max(288, Math.min(444, rawPalmX));
    const palmY = 224;
    // Elbow tracks smoothly below neck so upper-arm + forearm remain anatomically connected at ALL frets 1..12!
    const elbowX = 308 + (palmX - 310) * 0.44;
    const elbowY = 238;

    const minF = fretted.length > 0 ? Math.min(...fretted.map((n) => n.f)) : 1;
    const fingers = fretted.map((n) => {
      const fNum =
        n.finger && n.finger >= 1 && n.finger <= 4 ? n.finger : Math.min(4, Math.max(1, n.f - minF + 1));
      const color = n.harmonic ? '#38BDF8' : FINGER_COLORS[fNum]?.hex || '#FA2D48';
      const tipX = n.harmonic ? fretToX(n.f) : fretPressX(n.f);
      const tipY = STRING_YS[n.s] ?? 195;
      // Finger root starts cleanly inside the connected palm
      const rootOffset = Math.max(-11, Math.min(11, (tipX - palmX) * 0.42));
      const rootX = palmX + rootOffset;
      const rootY = palmY - 2;
      return { tipX, tipY, rootX, rootY, color, label: n.harmonic ? '◇' : String(fNum) };
    });

    const lookRatio = Math.max(-1, Math.min(1, (palmX - 340) / 110));
    return {
      palmX,
      palmY,
      elbowX,
      elbowY,
      eyeLookX: 1.5 + lookRatio * 2.1,
      fingers,
    };
  }, [activeNotes]);

  const isElectric = guitarType === 'electric';
  const defaultCueZh = playing
    ? chordName
      ? `正在示范 ${chordName}，盯住左右手节奏`
      : '跟着节拍走，指尖立起按紧品丝旁'
    : '点开始跟练或点品格，小音示范给你看';
  const defaultCueEn = playing
    ? chordName
      ? `Playing ${chordName} — match both hands!`
      : 'Stay relaxed and follow the beat!'
    : 'Tap Play or any fret for live demo!';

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
        return t('拇指 P 拨低音', 'Thumb P');
      case 'pick-finger':
        return t('指弹分解拨弦', 'Fingerpick');
      case 'pinch':
        return t('双音齐拨 Pinch', 'Pinch');
      case 'slide':
        return t('左手滑音 ↗', 'Slide ↗');
      default:
        return t('同步演奏中', 'Playing');
    }
  }, [rightAction, playing, actionTrigger, t]);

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
            {t('小音老师实时示范舞台（已收起）', 'XiaoYin Live Stage (Collapsed)')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-bold inline-flex items-center gap-1 shrink-0"
        >
          <Eye className="w-3 h-3" />
          {t('展开老师', 'Show')}
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="cartoon-guitarist-stage"
      className="rounded-[18px] overflow-hidden border border-[var(--border-subtle)] relative select-none"
      style={{
        background: isElectric
          ? 'linear-gradient(145deg, #0F172A 0%, #1E293B 55%, #172554 100%)'
          : 'linear-gradient(145deg, #FFF7ED 0%, #FFEDD5 48%, #FEE2E2 100%)',
      }}
    >
      {/* Top Floating Teacher Status Strip */}
      <div className="px-3 pt-2 pb-0.5 flex items-center justify-between gap-2 text-[11px] relative z-10">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-[#FA2D48] text-white font-bold inline-flex items-center gap-1 shrink-0 shadow-xs">
            <Sparkles className="w-2.5 h-2.5" />
            {t('小音老师 · 实时弹奏', 'XiaoYin · Live')}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-bold font-readout shrink-0 ${
              isElectric
                ? 'bg-cyan-400/18 text-cyan-200 border border-cyan-400/25'
                : 'bg-white/80 text-rose-700 border border-rose-200'
            }`}
          >
            {actionTagZh}
          </span>
          {chordName && (
            <span
              className={`px-2 py-0.5 rounded-full font-black font-readout shrink-0 ${
                isElectric ? 'bg-white/15 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              {chordName}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label={t('收起卡通老师', 'Hide anime teacher')}
          className={`h-6 px-2 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1 shrink-0 transition ${
            isElectric
              ? 'bg-white/10 text-slate-300 hover:bg-white/20'
              : 'bg-white/75 text-slate-600 hover:bg-white'
          }`}
        >
          <EyeOff className="w-3 h-3" />
          <span>{t('收起', 'Hide')}</span>
        </button>
      </div>

      {/* Main 60fps Interactive Cel-Shaded Anime Girl Guitarist SVG */}
      <div className={`relative w-full ${compact ? 'max-h-[172px]' : 'max-h-[244px]'} flex items-center justify-center`}>
        <svg
          viewBox="0 0 520 262"
          className={`w-full h-auto ${compact ? 'max-h-[172px]' : 'max-h-[244px]'} block`}
          role="img"
          aria-label={t('日漫少女吉他老师小音实时弹奏舞台', 'Anime guitar teacher XiaoYin playing live')}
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

          {/* Studio Backdrop */}
          <rect x="0" y="0" width="520" height="262" fill="url(#xySunGlow)" />
          <rect x="0" y="0" width="520" height="262" fill="url(#xyCrimsonGlow)" />

          {/* Sunlit Music Room Window & Subtle Floating Notes */}
          <g opacity={isElectric ? 0.22 : 0.42}>
            <rect
              x="16"
              y="14"
              width="94"
              height="118"
              rx="10"
              fill={isElectric ? '#1E3A8A' : '#FFFFFF'}
              stroke={isElectric ? '#38BDF8' : '#FDBA74'}
              strokeWidth="1.5"
            />
            <line x1="63" y1="14" x2="63" y2="132" stroke={isElectric ? '#38BDF8' : '#FDBA74'} strokeWidth="1.3" />
            <line x1="16" y1="73" x2="110" y2="73" stroke={isElectric ? '#38BDF8' : '#FDBA74'} strokeWidth="1.3" />
            <text x="442" y="50" fontSize="18" fill={isElectric ? '#38BDF8' : '#FA2D48'} opacity={playing ? 0.9 : 0.45}>♪</text>
            <text x="472" y="74" fontSize="14" fill={isElectric ? '#F472B6' : '#F59E0B'} opacity={playing ? 0.85 : 0.4}>♫</text>
          </g>

          {/* Unified Seamless Stroked Speech Bubble (2-line wrap, tail aimed right at XiaoYin) */}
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

          {/* ==========================================================
              ANIME GIRL TEACHER "小音" — BACK HAIR, TORSO & HEAD RIG
             ========================================================== */}
          {/* Swaying Side Ponytail (Follow-Through Physics) */}
          <g ref={ponytailRef}>
            <path
              d="M 290 64 Q 332 58, 344 96 Q 350 132, 326 154 Q 316 124, 304 102 Q 294 86, 286 76 Z"
              fill="url(#xyHair)"
              stroke="#3B1D13"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M 310 74 Q 328 84, 330 112"
              fill="none"
              stroke="#B5765B"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.55"
            />
            {/* Signature Apple Crimson Hair Ribbon (#FA2D48) */}
            <path
              d="M 288 60 L 306 50 L 302 68 Z M 288 62 L 310 66 L 298 78 Z"
              fill="#FA2D48"
              stroke="#9F1239"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="290" cy="64" r="4.5" fill="#FF4D6A" stroke="#9F1239" strokeWidth="1.2" />
          </g>

          {/* Upper Body: Cream Knit Cardigan + White Shirt Collar + Crimson Bow + Navy Skirt */}
          <g>
            <path
              d="M 218 144 Q 232 126, 260 126 Q 288 126, 304 144 L 316 248 L 204 248 Z"
              fill="url(#xyCardigan)"
              stroke="#47281B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M 243 126 L 260 158 L 277 126 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <path d="M 242 126 L 252 146 L 260 138 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
            <path d="M 278 126 L 268 146 L 260 138 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
            <path d="M 260 140 L 249 135 L 251 146 Z M 260 140 L 271 135 L 269 146 Z" fill="#FA2D48" />
            <circle cx="260" cy="140" r="3" fill="#BE123C" />
            {/* Guitar Strap */}
            <path d="M 225 134 L 242 130 L 222 186 L 207 182 Z" fill="#27272A" stroke="#52525B" strokeWidth="1" />
            {/* Navy Pleated Skirt */}
            <path d="M 206 234 L 314 234 L 320 262 L 200 262 Z" fill="#2A3347" />
          </g>

          {/* DYNAMIC CONNECTED LEFT UPPER ARM SLEEVE (Shoulder 296,144 -> Elbow Cuff) */}
          <path
            d={`M 294 140
                Q ${(294 + leftArmIK.elbowX) * 0.5 + 14} 178, ${leftArmIK.elbowX + 9} ${leftArmIK.elbowY - 2}
                L ${leftArmIK.elbowX - 11} ${leftArmIK.elbowY + 6}
                Q ${(284 + leftArmIK.elbowX) * 0.5 - 4} 188, 286 158 Z`}
            fill="url(#xyCardigan)"
            stroke="#47281B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Animated Anime Head Group */}
          <g ref={headGroupRef}>
            {/* Neck */}
            <rect x="251" y="112" width="18" height="20" rx="6" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />
            <path d="M 252 120 Q 260 125, 268 120" fill="none" stroke="#E5B299" strokeWidth="2.5" opacity="0.7" />

            {/* Back Hair Framing Cheeks */}
            <path
              d="M 221 66 Q 219 112, 232 126 L 288 126 Q 301 112, 299 66 Z"
              fill="url(#xyHair)"
              stroke="#3B1D13"
              strokeWidth="1.8"
            />

            {/* Ears */}
            <ellipse cx="226" cy="88" rx="4.5" ry="6.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />
            <ellipse cx="294" cy="88" rx="4.5" ry="6.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.4" />

            {/* Anime Face Shape */}
            <path
              d="M 229 66 Q 228 104, 244 115 Q 260 123, 276 115 Q 292 104, 291 66 Q 290 42, 260 42 Q 230 42, 229 66 Z"
              fill="url(#xySkin)"
              stroke="#5A3728"
              strokeWidth="1.8"
            />

            {/* Soft Rosy Blush */}
            <ellipse cx="241" cy="98" rx="6.5" ry="3.2" fill="#FB7185" opacity="0.34" />
            <ellipse cx="279" cy="98" rx="6.5" ry="3.2" fill="#FB7185" opacity="0.34" />

            {/* Expressive Anime Eyes (Natural Blink + Eye-Lead Gaze) */}
            {blinking ? (
              <g stroke="#3B1D13" strokeWidth="2.2" strokeLinecap="round" fill="none">
                <path d="M 239 87 Q 246 83, 253 87" />
                <path d="M 267 87 Q 274 83, 281 87" />
              </g>
            ) : (
              <g>
                <ellipse cx="246" cy="86" rx="7.2" ry="8.2" fill="#FFFFFF" />
                <ellipse cx={246 + leftArmIK.eyeLookX} cy={playing ? 88.2 : 86.8} rx="4.8" ry="6" fill="#5A301F" />
                <circle cx={246 + leftArmIK.eyeLookX} cy={playing ? 89 : 87.5} r="2.3" fill="#2A120A" />
                <circle cx={244 + leftArmIK.eyeLookX * 0.6} cy="83.5" r="2.1" fill="#FFFFFF" />
                <circle cx={248.5 + leftArmIK.eyeLookX * 0.6} cy="89.5" r="1" fill="#FFFFFF" />
                <path d="M 238 82 Q 246 76, 254 81" fill="none" stroke="#2D150D" strokeWidth="2.5" strokeLinecap="round" />

                <ellipse cx="274" cy="86" rx="7.2" ry="8.2" fill="#FFFFFF" />
                <ellipse cx={274 + leftArmIK.eyeLookX} cy={playing ? 88.2 : 86.8} rx="4.8" ry="6" fill="#5A301F" />
                <circle cx={274 + leftArmIK.eyeLookX} cy={playing ? 89 : 87.5} r="2.3" fill="#2A120A" />
                <circle cx={272 + leftArmIK.eyeLookX * 0.6} cy="83.5" r="2.1" fill="#FFFFFF" />
                <circle cx={276.5 + leftArmIK.eyeLookX * 0.6} cy="89.5" r="1" fill="#FFFFFF" />
                <path d="M 266 81 Q 274 76, 282 82" fill="none" stroke="#2D150D" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}

            {/* Eyebrows */}
            <path d="M 239 74 Q 246 71.5, 252 74" fill="none" stroke="#5A3122" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 268 74 Q 274 71.5, 281 74" fill="none" stroke="#5A3122" strokeWidth="1.5" strokeLinecap="round" />

            {/* Nose + Warm Smile */}
            <path d="M 259.5 94 L 260.5 96" stroke="#B68068" strokeWidth="1.2" strokeLinecap="round" />
            {playing && activeBeat === 0 ? (
              <path d="M 254 103 Q 260 110, 266 103 Q 260 105, 254 103 Z" fill="#F43F5E" stroke="#6B2B2B" strokeWidth="1.2" />
            ) : (
              <path d="M 253.5 103.5 Q 260 108.5, 266.5 103.5" fill="none" stroke="#7A3E3E" strokeWidth="1.7" strokeLinecap="round" />
            )}

            {/* Organic Side-Swept Anime Bangs + Soft Cheek Framing Locks (zero mechanical sawtooth!) */}
            <path
              d="M 222 76
                 Q 220 38, 258 34
                 Q 296 35, 298 76
                 Q 295 100, 290 110
                 Q 289 82, 284 68
                 Q 279 79, 273 76
                 Q 270 61, 262 56
                 Q 255 72, 245 76
                 Q 242 64, 236 66
                 Q 231 84, 230 110
                 Q 224 98, 222 76 Z"
              fill="url(#xyHair)"
              stroke="#3B1D13"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Glossy Anime Hair Halo */}
            <path
              d="M 237 52 Q 250 45, 262 50 M 268 50 Q 278 46, 286 54"
              fill="none"
              stroke="#D6A084"
              strokeWidth="2.3"
              strokeLinecap="round"
              opacity="0.65"
            />
          </g>

          {/* ==========================================================
              ACCURATE 6-STRING GUITAR ACROSS HER LAP (Acoustic / Electric)
             ========================================================== */}
          <g>
            {isElectric ? (
              /* Sky-Blue Stratocaster Electric Guitar Body */
              <g>
                <path
                  d="M 104 162 Q 120 132, 164 136 Q 192 140, 212 152 Q 234 138, 252 148 Q 260 156, 248 172 L 264 176 L 264 220 L 248 224 Q 256 240, 238 244 Q 216 246, 198 238 Q 152 252, 114 236 Q 86 218, 92 186 Q 94 170, 104 162 Z"
                  fill="url(#xyElectricBody)"
                  stroke="#0C4A6E"
                  strokeWidth="2.2"
                />
                <path
                  d="M 164 150 Q 214 148, 242 168 L 244 222 Q 212 238, 174 230 Q 158 214, 164 150 Z"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.2"
                />
                {[178, 200, 222].map((px) => (
                  <rect key={px} x={px} y="175" width="9" height="46" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />
                ))}
                <rect x="136" y="174" width="16" height="48" rx="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1.3" />
                <circle cx="176" cy="233" r="4.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
                <circle cx="192" cy="235" r="4.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
                <circle cx="208" cy="233" r="4.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
              </g>
            ) : (
              /* Warm Sitka Spruce Dreadnought Acoustic Guitar Body */
              <g>
                <path
                  d="M 96 164 Q 112 126, 164 134 Q 196 142, 214 148 Q 254 142, 266 172 L 266 226 Q 254 252, 214 246 Q 194 250, 164 252 Q 110 256, 94 218 Q 88 190, 96 164 Z"
                  fill="#7C3F1D"
                  transform="translate(-3, 4)"
                />
                <path
                  d="M 96 164 Q 112 126, 164 134 Q 196 142, 214 148 Q 254 142, 266 172 L 266 226 Q 254 252, 214 246 Q 194 250, 164 252 Q 110 256, 94 218 Q 88 190, 96 164 Z"
                  fill="url(#xyAcousticTop)"
                  stroke="#6D3819"
                  strokeWidth="2.2"
                />
                <path
                  d="M 101 167 Q 116 132, 164 140 Q 195 147, 213 153 Q 249 148, 260 174 L 260 223 Q 249 246, 213 241 Q 193 245, 164 247 Q 115 250, 100 216 Q 94 190, 101 167 Z"
                  fill="none"
                  stroke="#FFF7ED"
                  strokeWidth="1.2"
                  opacity="0.7"
                />
                <path
                  d="M 192 222 Q 214 220, 232 232 Q 222 246, 198 242 Q 186 234, 192 222 Z"
                  fill="#5C1D0C"
                  opacity="0.88"
                />
                <circle cx="204" cy="198" r="27" fill="none" stroke="#FEF3C7" strokeWidth="2.2" opacity="0.85" />
                <circle cx="204" cy="198" r="24" fill="none" stroke="#78350F" strokeWidth="1.2" />
                <circle cx="204" cy="198" r="21.5" fill="#231209" />
                <rect x="137" y="172" width="14" height="52" rx="3" fill="#3B1E10" stroke="#1E0E07" strokeWidth="1.2" />
                <rect x="145" y="177" width="3" height="42" rx="1" fill="#FFFDF5" />
              </g>
            )}

            {/* Guitar Neck & Rosewood Fretboard */}
            <rect
              x="258"
              y={NECK_TOP_Y}
              width="202"
              height={NECK_BOTTOM_Y - NECK_TOP_Y}
              rx="2"
              fill="url(#xyNeckWood)"
              stroke="#D6B999"
              strokeWidth="1.4"
            />
            {FRET_WIRE_XS.map((fx, idx) => (
              <line
                key={`fw-${idx}`}
                x1={fx}
                y1={NECK_TOP_Y}
                x2={fx}
                y2={NECK_BOTTOM_Y}
                stroke={idx === 0 ? '#FFFDF5' : '#CBD5E1'}
                strokeWidth={idx === 0 ? 4 : 1.3}
              />
            ))}
            {[3, 5, 7, 9].map((f) => (
              <circle key={`inlay-${f}`} cx={fretPressX(f)} cy={(NECK_TOP_Y + NECK_BOTTOM_Y) / 2} r="2.4" fill="#F8FAFC" opacity="0.55" />
            ))}
            <circle cx={fretPressX(12)} cy={NECK_TOP_Y + 12} r="2.2" fill="#F8FAFC" opacity="0.55" />
            <circle cx={fretPressX(12)} cy={NECK_BOTTOM_Y - 12} r="2.2" fill="#F8FAFC" opacity="0.55" />

            {/* Authentic Headstock: 6-in-Line Stratocaster (Electric) vs 3+3 Acoustic Rosewood */}
            {isElectric ? (
              <g>
                <path
                  d="M 456 177 L 488 166 Q 511 164, 513 184 Q 515 204, 498 209 Q 480 212, 466 219 L 456 219 Z"
                  fill="#E5C392"
                  stroke="#78350F"
                  strokeWidth="1.6"
                />
                {[462, 470, 478, 486, 494, 502].map((px, i) => (
                  <circle
                    key={`st-peg-${px}`}
                    cx={px}
                    cy={171 - i * 1.1}
                    r="2.7"
                    fill="#F1F5F9"
                    stroke="#475569"
                    strokeWidth="0.9"
                  />
                ))}
              </g>
            ) : (
              <g>
                <path
                  d="M 456 177 L 500 168 Q 512 172, 512 198 Q 512 224, 500 228 L 456 219 Z"
                  fill="#4A2615"
                  stroke="#29150B"
                  strokeWidth="1.6"
                />
                {[468, 482, 496].map((px) => (
                  <g key={`tp-${px}`}>
                    <circle cx={px} cy="166" r="3.2" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
                    <circle cx={px} cy="230" r="3.2" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
                  </g>
                ))}
              </g>
            )}

            {/* Soundhole Acoustic Ripple */}
            <circle ref={pickRippleRef} cx="204" cy="198" r="8" fill="none" stroke="#FA2D48" strokeWidth="2.2" opacity="0" />

            {/* 6 Physically Vibrating Strings */}
            {STRING_YS.map((sy, sIdx) => (
              <g key={`gs-${sIdx}`}>
                <path
                  ref={(el) => { stringGlowRefs.current[sIdx] = el; }}
                  d={`M ${BRIDGE_X} ${sy} L ${NUT_X} ${sy}`}
                  fill="none"
                  stroke={sIdx <= 2 ? '#F59E0B' : '#38BDF8'}
                  strokeWidth={STRING_WIDTHS[sIdx] + 3.5}
                  strokeLinecap="round"
                  opacity="0"
                />
                <path
                  ref={(el) => { stringPathRefs.current[sIdx] = el; }}
                  d={`M ${BRIDGE_X} ${sy} L ${NUT_X} ${sy}`}
                  fill="none"
                  stroke={sIdx <= 2 ? '#E2B46D' : '#F1F5F9'}
                  strokeWidth={STRING_WIDTHS[sIdx]}
                  strokeLinecap="round"
                />
              </g>
            ))}

            {/* Strum Motion Trail */}
            <path ref={strumTrailRef} d="M 196 172 Q 210 198 197 224" fill="none" stroke="#FA2D48" strokeWidth="4" strokeLinecap="round" opacity="0" />
          </g>

          {/* ==========================================================
              FOREGROUND ARTICULATED ARMS & HANDS (100% SEAMLESS JOINTS!)
             ========================================================== */}

          {/* 1) CONTINUOUS LEFT FOREARM + PALM + CURVED ANIME FINGERS */}
          <g>
            {/* Thumb tip peeking behind top of fretboard */}
            <ellipse cx={leftArmIK.palmX} cy={NECK_TOP_Y - 2} rx="6.5" ry="4" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.3" />

            {/* Skin Forearm connecting seamlessly from Cardigan Elbow Cuff to Palm */}
            <path
              d={`M ${leftArmIK.elbowX - 6} ${leftArmIK.elbowY - 3}
                  Q ${(leftArmIK.elbowX + leftArmIK.palmX) * 0.5} ${leftArmIK.elbowY + 5}, ${leftArmIK.palmX - 11} ${leftArmIK.palmY - 4}
                  L ${leftArmIK.palmX + 12} ${leftArmIK.palmY - 2}
                  Q ${(leftArmIK.elbowX + leftArmIK.palmX) * 0.5 + 8} ${leftArmIK.elbowY + 14}, ${leftArmIK.elbowX + 6} ${leftArmIK.elbowY + 7} Z`}
              fill="url(#xySkin)"
              stroke="#6B4433"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Soft Cardigan Cuff Ring at Left Elbow */}
            <ellipse
              cx={leftArmIK.elbowX}
              cy={leftArmIK.elbowY + 1}
              rx="10"
              ry="5.5"
              transform={`rotate(-18 ${leftArmIK.elbowX} ${leftArmIK.elbowY + 1})`}
              fill="#FFFDF9"
              stroke="#47281B"
              strokeWidth="1.5"
            />

            {/* Soft Palm Base cradling bottom edge of neck */}
            <ellipse
              cx={leftArmIK.palmX}
              cy={leftArmIK.palmY}
              rx="13.5"
              ry="8.5"
              fill="url(#xySkin)"
              stroke="#6B4433"
              strokeWidth="1.5"
            />

            {/* Barre Finger Overlay (when barre chord active) */}
            {isBarre && leftArmIK.fingers.length > 0 && (
              <rect
                x={Math.max(...leftArmIK.fingers.map((f) => f.tipX)) - 4.5}
                y={NECK_TOP_Y + 1}
                width="9"
                height={NECK_BOTTOM_Y - NECK_TOP_Y - 2}
                rx="4.5"
                fill={FINGER_COLORS[1]?.hex || '#22D3EE'}
                opacity="0.88"
                stroke="#FFFFFF"
                strokeWidth="1.3"
              />
            )}

            {/* Individual Curved Anime Fingers with Proper Outer-Contour Outline (Zero Center Line!) */}
            {leftArmIK.fingers.map((fg, idx) => {
              const ctrlX = (fg.rootX + fg.tipX) * 0.5;
              const ctrlY = (fg.rootY + fg.tipY) * 0.5 + 3;
              const d = `M ${fg.rootX.toFixed(1)} ${fg.rootY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${fg.tipX.toFixed(1)} ${fg.tipY.toFixed(1)}`;
              return (
                <g key={`lf-${idx}`}>
                  {/* Outer warm-brown anime contour */}
                  <path d={d} fill="none" stroke="#6B4433" strokeWidth="9.2" strokeLinecap="round" />
                  {/* Inner skin fill */}
                  <path d={d} fill="none" stroke="#FAD8C4" strokeWidth="6.8" strokeLinecap="round" />
                  {/* Glowing Color-Coded Fingertip Pad */}
                  <circle cx={fg.tipX} cy={fg.tipY} r="6.0" fill={fg.color} stroke="#FFFFFF" strokeWidth="1.4" />
                  <text x={fg.tipX} y={fg.tipY + 3.1} textAnchor="middle" fontSize="8.3" fontWeight="900" fill="#FFFFFF">
                    {fg.label}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 2) CONTINUOUS RIGHT ARM DRAPING OVER GUITAR UPPER BOUT -> STATIONARY ELBOW PIVOT -> ANIMATED FOREARM & HAND */}
          <g>
            {/* Stationary Cardigan Upper Sleeve draping cleanly IN FRONT OF upper-left guitar bout down to elbow (134, 174) */}
            <path
              d="M 222 140 Q 178 134, 144 148 Q 126 158, 124 176 L 146 180 Q 152 164, 174 158 Q 198 154, 224 158 Z"
              fill="url(#xyCardigan)"
              stroke="#47281B"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Animated Right Forearm + Hand pivoting purely around stationary elbow joint (134, 174)! */}
            <g ref={rightArmPivotRef} transform={`rotate(2 ${RIGHT_ELBOW_X} ${RIGHT_ELBOW_Y})`}>
              {/* Connected Skin Forearm extending from elbow cuff (134, 174) to wrist/hand (194, 196) */}
              <path
                d="M 132 168 Q 162 178, 192 189 L 188 203 Q 156 194, 128 182 Z"
                fill="url(#xySkin)"
                stroke="#6B4433"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Soft Anime Right Hand & Curled Fingers */}
              <ellipse cx="195" cy="196" rx="10.5" ry="8.5" fill="url(#xySkin)" stroke="#6B4433" strokeWidth="1.5" />
              {/* Crimson Guitar Pick */}
              <polygon points="200,192 213,198 200,204" fill="#FA2D48" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            </g>

            {/* Cardigan Cuff Cap cleanly sealing the elbow joint seam */}
            <ellipse
              cx={RIGHT_ELBOW_X}
              cy={RIGHT_ELBOW_Y}
              rx="11"
              ry="7"
              transform={`rotate(24 ${RIGHT_ELBOW_X} ${RIGHT_ELBOW_Y})`}
              fill="#FFFDF9"
              stroke="#47281B"
              strokeWidth="1.6"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};
