import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { guitarSynth, OPEN_STRING_MIDI, type GuitarVoice } from '../audio/guitarSynth';
import { FINGER_COLORS } from '../data/musicTheory';
import type { TabNoteEvent } from '../data/curriculumTypes';

interface SolfegeInfo {
  degreeNum: number; // 1..7
  accidental: '' | '#' | 'b';
  zh: string; // 哆 来 咪 发 唆 拉 西
  en: string; // Do Re Mi Fa Sol La Si
  octaveShift: -1 | 0 | 1 | 2; // -1=低音(下加点), 0=中音, 1=高音(上加点), 2=倍高音
  registerLabelZh: string;
}

const PC_TO_SOLFEGE: Record<number, { deg: number; acc: '' | '#' | 'b'; zh: string; en: string }> = {
  0: { deg: 1, acc: '', zh: '哆', en: 'Do' },
  1: { deg: 1, acc: '#', zh: '#哆', en: 'Di' },
  2: { deg: 2, acc: '', zh: '来', en: 'Re' },
  3: { deg: 3, acc: 'b', zh: 'b咪', en: 'Me' },
  4: { deg: 3, acc: '', zh: '咪', en: 'Mi' },
  5: { deg: 4, acc: '', zh: '发', en: 'Fa' },
  6: { deg: 4, acc: '#', zh: '#发', en: 'Fi' },
  7: { deg: 5, acc: '', zh: '唆', en: 'Sol' },
  8: { deg: 6, acc: 'b', zh: 'b拉', en: 'Le' },
  9: { deg: 6, acc: '', zh: '拉', en: 'La' },
  10: { deg: 7, acc: 'b', zh: 'b西', en: 'Te' },
  11: { deg: 7, acc: '', zh: '西', en: 'Si' },
};

const SOLFEGE_KEYS = [
  { deg: 1, pc: 0, zh: '哆', en: 'Do', color: '#FA2D48' },
  { deg: 2, pc: 2, zh: '来', en: 'Re', color: '#FF9500' },
  { deg: 3, pc: 4, zh: '咪', en: 'Mi', color: '#EAB308' },
  { deg: 4, pc: 5, zh: '发', en: 'Fa', color: '#34C759' },
  { deg: 5, pc: 7, zh: '唆', en: 'Sol', color: '#06B6D4' },
  { deg: 6, pc: 9, zh: '拉', en: 'La', color: '#3B82F6' },
  { deg: 7, pc: 11, zh: '西', en: 'Si', color: '#AF52DE' },
] as const;

/**
 * Guitar written C-major octave convention:
 * String 5 fret 3 (MIDI 48 = C3) is Middle Do (1).
 * 48..59 => Mid (0), <48 => Low (-1), 60..71 => High (+1), >=72 => High+2.
 */
export function midiToSolfege(midi: number): SolfegeInfo {
  const pc = ((midi % 12) + 12) % 12;
  const base = PC_TO_SOLFEGE[pc];
  let octaveShift: -1 | 0 | 1 | 2 = 0;
  let registerLabelZh = '中音';
  if (midi < 48) {
    octaveShift = -1;
    registerLabelZh = '低音';
  } else if (midi >= 72) {
    octaveShift = 2;
    registerLabelZh = '超高音';
  } else if (midi >= 60) {
    octaveShift = 1;
    registerLabelZh = '高音';
  }
  return {
    degreeNum: base.deg,
    accidental: base.acc,
    zh: base.zh,
    en: base.en,
    octaveShift,
    registerLabelZh,
  };
}

export function noteToMidi(s: number, f: number, harmonic?: 5 | 7 | 12): number {
  const open = OPEN_STRING_MIDI[s] ?? 40;
  if (harmonic === 12) return open + 12;
  if (harmonic === 7) return open + 19;
  if (harmonic === 5) return open + 24;
  return open + Math.max(0, f);
}

/** Pick the highest-pitched note in an event as the displayed Jianpu melody voice */
function getLeadSolfege(ev: TabNoteEvent | undefined): SolfegeInfo | null {
  if (!ev || ev.rest || ev.notes.length === 0) return null;
  let bestMidi = -1;
  for (const n of ev.notes) {
    const m = noteToMidi(n.s, n.f, n.harmonic);
    if (m > bestMidi) bestMidi = m;
  }
  return bestMidi >= 0 ? midiToSolfege(bestMidi) : null;
}

interface ScrollingTabJianpuProps {
  events: TabNoteEvent[];
  activeIdx: number;
  playing: boolean;
  bpm: number;
  timeSig: '4/4' | '3/4';
  voice: GuitarVoice;
  lang: 'zh' | 'en';
  /** Monotonic counter incremented when playback starts/restarts or bpm changes */
  playEpoch: number;
  /** Optional tapped fretboard note to light up the bottom 哆来咪发唆拉西 bar in real time */
  manualNote?: { s: number; f: number; harmonic?: 5 | 7 | 12 } | null;
  /** Optional loop window [startEventIdx, endEventIdx] for section A-B looping */
  loopRange?: [number, number] | null;
  /** Show bottom interactive 哆来咪发唆拉西 solfège key bar (default true) */
  showSolfegeBar?: boolean;
  /** Optional compact geometry + 1-row Solfège strip for 1-screen mobile lesson practice */
  compact?: boolean;
  /** Optional custom header title */
  titleZh?: string;
  titleEn?: string;
  onSelectEvent: (idx: number) => void;
}

const LEFT_PAD = 46;
const RIGHT_PAD = 64;
const NOTE_OFFSET_X = 18; // shared horizontal center axis inside each column for Jianpu + 唱名 + TAB + Playhead
const STRING_Y_NORMAL = [10, 26, 42, 58, 74, 90]; // 1e (top) -> 6E (bottom)
const STRING_Y_COMPACT = [8, 22, 36, 50, 64, 78]; // compact 14px string pitch for 1-screen mobile stage

export const ScrollingTabJianpu: React.FC<ScrollingTabJianpuProps> = ({
  events,
  activeIdx,
  playing,
  bpm,
  timeSig,
  voice,
  lang,
  playEpoch,
  manualNote,
  loopRange = null,
  showSolfegeBar = true,
  compact = false,
  titleZh,
  titleEn,
  onSelectEvent,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;
  const [solfegeOctave, setSolfegeOctave] = useState<'low' | 'mid' | 'high'>('mid');

  const beatsPerBar = timeSig === '3/4' ? 3 : 4;
  const hasChordHeaders = useMemo(
    () => events.some((ev) => Boolean(ev.chordName || ev.sectionTag)),
    [events]
  );

  // Pixel-locked vertical geometry shared identically by Sticky Left Column, SVG Strings, and Note Columns
  const hasEighths = useMemo(
    () => events.some((ev) => ev.beats <= 0.55),
    [events]
  );
  const STRING_Y = compact ? STRING_Y_COMPACT : STRING_Y_NORMAL;
  const CHORD_OFFSET = hasChordHeaders ? 28 : 0;
  const JIANPU_TOP = (compact ? 10 : 14) + CHORD_OFFSET;
  const SOLFEGE_TOP = (compact ? 37 : 48) + CHORD_OFFSET;
  const DIVIDER_Y = (compact ? 62 : 79) + CHORD_OFFSET;
  const TAB_TOP = (compact ? 70 : 88) + CHORD_OFFSET;
  const STAFF_HEIGHT = (compact ? 160 : 194) + CHORD_OFFSET;
  const PX_PER_BEAT = hasChordHeaders ? 76 : hasEighths ? 76 : compact ? 62 : 66;

  // Precompute exact beat positions and X coordinates on the horizontal timeline
  const layout = useMemo(() => {
    let cursor = 0;
    const cols = events.map((ev, idx) => {
      const startBeat = cursor;
      const x = LEFT_PAD + startBeat * PX_PER_BEAT;
      const w = Math.max(30, ev.beats * PX_PER_BEAT);
      cursor += ev.beats;
      return {
        idx,
        ev,
        startBeat,
        x,
        centerX: x + NOTE_OFFSET_X,
        w,
        solfege: getLeadSolfege(ev),
      };
    });
    const totalBeats = Math.max(beatsPerBar, cursor);
    const totalWidth = LEFT_PAD + totalBeats * PX_PER_BEAT + RIGHT_PAD;

    // Bar line x-positions (every beatsPerBar beats), preserving real song bar numbers if provided
    const barLines: { beat: number; x: number; barNum: number }[] = [];
    for (let b = 0; b <= totalBeats + 0.001; b += beatsPerBar) {
      const firstInBar = cols.find((c) => Math.abs(c.startBeat - b) < 0.05);
      barLines.push({
        beat: b,
        x: LEFT_PAD + b * PX_PER_BEAT - 2,
        barNum: firstInBar?.ev.barNumber ?? Math.round(b / beatsPerBar) + 1,
      });
    }

    // Optional section loop beat window for smooth playhead wraparound
    let loopStartBeat = 0;
    let loopBeats = totalBeats;
    if (loopRange && cols.length > 0) {
      const sCol = cols[Math.max(0, Math.min(cols.length - 1, loopRange[0]))];
      const eCol = cols[Math.max(0, Math.min(cols.length - 1, loopRange[1]))];
      if (sCol && eCol && eCol.startBeat >= sCol.startBeat) {
        loopStartBeat = sCol.startBeat;
        loopBeats = Math.max(beatsPerBar, eCol.startBeat + eCol.ev.beats - sCol.startBeat);
      }
    }

    return { cols, totalBeats, totalWidth, barLines, loopStartBeat, loopBeats };
  }, [events, beatsPerBar, PX_PER_BEAT, loopRange]);

  const activeCol = layout.cols[activeIdx] || layout.cols[0];
  const activeSolfege = useMemo(() => {
    if (manualNote) {
      return midiToSolfege(noteToMidi(manualNote.s, manualNote.f, manualNote.harmonic));
    }
    return activeCol?.solfege ?? null;
  }, [manualNote, activeCol]);

  // Sync playhead position smoothly at 60fps via requestAnimationFrame while playing
  useEffect(() => {
    const lineEl = playheadRef.current;
    const scroller = scrollRef.current;
    if (!lineEl) return;

    if (!playing) {
      const staticX = activeCol ? activeCol.centerX : LEFT_PAD;
      lineEl.style.transform = `translate3d(${staticX}px, 0, 0)`;
      if (scroller && activeCol) {
        const targetScroll = Math.max(0, staticX - scroller.clientWidth * 0.35);
        scroller.scrollTo({ left: targetScroll, behavior: 'smooth' });
      }
      return;
    }

    // Smooth continuous sweep synchronized with the current event's start beat and BPM.
    // Re-anchoring on activeIdx guarantees zero drift even under heavy WebGL frames!
    const startCol = layout.cols[activeIdx] || layout.cols[0];
    const originBeat = startCol ? startCol.startBeat : 0;
    const startPerf = performance.now();
    const beatsPerMs = Math.max(40, Math.min(180, bpm)) / 60000;
    // Keep smooth red playhead gliding cleanly inside the active beat's zone (never visually jumping onto the next beat before it sounds!)
    const maxBeatAdvance = startCol ? Math.max(0.15, startCol.ev.beats * 0.78) : 0.78;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsedBeats = Math.min(maxBeatAdvance, (now - startPerf) * beatsPerMs);
      const curBeat = loopRange
        ? layout.loopStartBeat + ((Math.max(0, originBeat - layout.loopStartBeat) + elapsedBeats) % layout.loopBeats)
        : (originBeat + elapsedBeats) % layout.totalBeats;
      const curX = LEFT_PAD + curBeat * PX_PER_BEAT + NOTE_OFFSET_X;
      lineEl.style.transform = `translate3d(${curX}px, 0, 0)`;

      if (scroller) {
        const desired = Math.max(0, curX - scroller.clientWidth * 0.36);
        const diff = desired - scroller.scrollLeft;
        // Fast catch-up on loop wraparound, silky follow otherwise
        if (Math.abs(diff) > 220) {
          scroller.scrollLeft = desired;
        } else {
          scroller.scrollLeft += diff * 0.14;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, activeIdx, bpm, playEpoch, layout, PX_PER_BEAT, loopRange]);

  // Keep playhead & scroll synced when user taps a note while paused
  useEffect(() => {
    if (playing) return;
    const lineEl = playheadRef.current;
    const scroller = scrollRef.current;
    if (lineEl && activeCol) {
      lineEl.style.transform = `translate3d(${activeCol.centerX}px, 0, 0)`;
    }
    if (scroller && activeCol) {
      const target = Math.max(0, activeCol.centerX - scroller.clientWidth * 0.35);
      scroller.scrollTo({ left: target, behavior: 'smooth' });
    }
  }, [activeIdx, playing, activeCol]);

  // Re-center active playhead immediately when rotating phone/tablet or resizing iPad Split View
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const recenter = () => {
      if (playing) return;
      const col = layout.cols[activeIdxRef.current] || layout.cols[0];
      if (!col) return;
      const target = Math.max(0, col.centerX - scroller.clientWidth * 0.35);
      scroller.scrollLeft = target;
    };
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(recenter);
      ro.observe(scroller);
    }
    window.addEventListener('orientationchange', recenter, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('orientationchange', recenter);
    };
  }, [layout, playing]);

  const playSolfegeKey = (pc: number) => {
    guitarSynth.unlock();
    const baseOct = solfegeOctave === 'low' ? 36 : solfegeOctave === 'high' ? 60 : 48;
    const midi = baseOct + pc;
    // Clamp into playable standard guitar range (E2=40 .. G5=79)
    const playable = midi < 40 ? midi + 12 : midi;
    guitarSynth.playNote(playable, { volume: 0.72, voice });
  };

  return (
    <div data-testid="scrolling-tab-jianpu" className={compact ? 'space-y-2' : 'space-y-3'}>
      {/* Header strip showing active Jianpu + 唱名 live callout */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className={`${compact ? 'text-[11.5px]' : 'text-[12px]'} font-bold text-[var(--text-primary)] flex items-center gap-1.5 min-w-0`}>
          <span className="truncate">
            {lang === 'zh'
              ? titleZh || '简谱 + 六线谱（跟着红线走）'
              : titleEn || 'Live Jianpu + 6-Line TAB'}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-soft)] text-[10px] font-bold text-[var(--text-muted)] shrink-0">
            {timeSig}
          </span>
        </div>

        {activeSolfege ? (
          <div className={`inline-flex items-center gap-1 rounded-full bg-[var(--accent)] text-white font-extrabold shadow-xs shrink-0 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12px]'}`}>
            <span>
              {activeSolfege.accidental}
              {activeSolfege.degreeNum}
            </span>
            <span>·</span>
            <span>
              {activeSolfege.octaveShift !== 0 ? `${activeSolfege.registerLabelZh}` : ''}
              {activeSolfege.zh}
            </span>
            <span className="opacity-85 text-[10.5px]">{activeSolfege.en}</span>
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-[var(--text-muted)] shrink-0">
            {activeCol?.ev.rest ? '0 · 休止' : `${activeIdx + 1}/${events.length}`}
          </span>
        )}
      </div>

      {/* Synchronized Horizontal Scrolling Jianpu + 6-Line TAB Staff */}
      <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-inner overflow-hidden relative">
        {/* Soft right-edge fade mask so scrolled notes dissolve cleanly instead of hard-clipping */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-7 z-[25]"
          style={{ background: 'linear-gradient(to left, var(--bg-card) 24%, transparent 100%)' }}
        />
        <div
          ref={scrollRef}
          className="overflow-x-auto no-scrollbar relative select-none"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div
            className="relative"
            style={{ width: `${layout.totalWidth}px`, height: `${STAFF_HEIGHT}px` }}
          >
            {/* Solid Opaque Sticky Left Clef Labels — prevents scrolled notes from bleeding behind labels */}
            <div
              className="sticky left-0 top-0 w-[40px] z-30 bg-[var(--bg-card)] border-r border-[var(--border-subtle)] shadow-[6px_0_12px_-6px_rgba(0,0,0,0.16)] pointer-events-none"
              style={{ height: `${STAFF_HEIGHT}px` }}
            >
              {hasChordHeaders && (
                <span
                  className="absolute inset-x-0 text-center text-[9.5px] font-extrabold text-[var(--text-primary)] leading-none"
                  style={{ top: '12px' }}
                >
                  和弦
                </span>
              )}
              <span
                className="absolute inset-x-0 text-center text-[10px] font-extrabold text-[var(--accent)] leading-none"
                style={{ top: `${JIANPU_TOP + 4}px` }}
              >
                简谱
              </span>
              <span
                className="absolute inset-x-0 text-center text-[10px] font-bold text-[var(--text-muted)] leading-none"
                style={{ top: `${SOLFEGE_TOP + 5}px` }}
              >
                唱名
              </span>
              {['1弦', '2弦', '3弦', '4弦', '5弦', '6弦'].map((lbl, idx) => (
                <span
                  key={lbl}
                  className="absolute inset-x-0 text-center text-[9.5px] font-bold text-[var(--text-secondary)] leading-none -translate-y-1/2"
                  style={{ top: `${TAB_TOP + STRING_Y[idx]}px` }}
                >
                  {lbl}
                </span>
              ))}
            </div>

            {/* Smooth 60fps Vertical Glowing Red Playhead Line: subtle tint through Jianpu band (zero digit collision), full vivid line across 6-Line TAB */}
            <div
              ref={playheadRef}
              className="absolute top-0 bottom-0 left-0 z-[5] pointer-events-none will-change-transform"
              style={{ transform: `translate3d(${LEFT_PAD + NOTE_OFFSET_X}px, 0, 0)` }}
            >
              {/* Top anchor dot */}
              <span className="absolute top-[2px] -left-[4.5px] w-[9px] h-[9px] rounded-full bg-[#FA2D48] border-[1.5px] border-white dark:border-slate-900 shadow-sm z-10" />
              {/* Whisper-soft guide through upper Jianpu/Solfege region so digits & underlines stay 100% crisp */}
              <div
                className="absolute left-[-1px] w-[2px] bg-[#FA2D48]/18"
                style={{ top: '10px', height: `${Math.max(0, DIVIDER_Y - 10)}px` }}
              />
              {/* Vivid glowing red playhead line spanning the entire 6-Line TAB */}
              <div
                className="absolute left-[-1.25px] bottom-0 w-[2.5px] bg-[#FA2D48] shadow-[0_0_8px_rgba(250,45,72,0.7)]"
                style={{ top: `${DIVIDER_Y}px` }}
              />
            </div>

            {/* SVG Backdrop: Tinted Jianpu Band + 6 Horizontal TAB String Lines + Measure Barlines */}
            <svg
              className="absolute inset-0 z-[1] pointer-events-none"
              width={layout.totalWidth}
              height={STAFF_HEIGHT}
            >
              {/* Soft tinted backdrop separating upper Scrolling Jianpu band from lower 6-Line TAB */}
              <rect
                x={38}
                y={0}
                width={layout.totalWidth - 38}
                height={DIVIDER_Y}
                fill="var(--accent)"
                opacity={0.035}
              />

              {/* Clear solid divider between Jianpu (above) and 6-line TAB (below) */}
              <line
                x1={38}
                y1={DIVIDER_Y}
                x2={layout.totalWidth}
                y2={DIVIDER_Y}
                stroke="var(--border-subtle)"
                strokeWidth={1.2}
              />

              {/* 6 Guitar Strings (1e top -> 6E bottom) */}
              {STRING_Y.map((y, idx) => (
                <line
                  key={`line-${idx}`}
                  x1={38}
                  y1={TAB_TOP + y}
                  x2={layout.totalWidth - 16}
                  y2={TAB_TOP + y}
                  stroke="var(--text-muted)"
                  strokeOpacity={0.34 + idx * 0.06}
                  strokeWidth={1 + idx * 0.16}
                />
              ))}

              {/* Measure Vertical Bar Lines */}
              {layout.barLines.map((bl) => (
                <g key={`bar-${bl.beat}`}>
                  <line
                    x1={bl.x}
                    y1={hasChordHeaders ? 6 : 12}
                    x2={bl.x}
                    y2={TAB_TOP + STRING_Y[5] + 4}
                    stroke="var(--text-muted)"
                    strokeOpacity={0.35}
                    strokeWidth={1.2}
                  />
                  {bl.beat < layout.totalBeats - 0.1 && (
                    <text
                      x={bl.x + 4}
                      y={hasChordHeaders ? 12 : 12}
                      fontSize={9}
                      fontWeight={700}
                      fill="var(--text-muted)"
                      opacity={0.75}
                    >
                      {bl.barNum}
                    </text>
                  )}
                </g>
              ))}
            </svg>

            {/* Interactive Note Columns: Jianpu + 唱名 + TAB Frets */}
            {layout.cols.map((col) => {
              const isCur = col.idx === activeIdx;
              const sol = col.solfege;
              const isEighth = col.ev.beats <= 0.55 && col.ev.beats > 0.34;
              const isSixteenth = col.ev.beats <= 0.3;
              const isTriplet = col.ev.beats > 0.3 && col.ev.beats <= 0.35;
              const isDotted = Math.abs(col.ev.beats - 1.5) < 0.05 || Math.abs(col.ev.beats - 0.75) < 0.05;
              const isHalfOrWhole = col.ev.beats >= 1.9;

              return (
                <button
                  key={`col-${col.idx}`}
                  type="button"
                  onClick={() => onSelectEvent(col.idx)}
                  style={{ left: `${col.x}px`, width: `${col.w}px` }}
                  className={`absolute top-0 bottom-0 z-20 text-left transition-none focus:outline-none ${
                    isCur ? 'bg-[#FA2D48]/[0.08]' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                  }`}
                >
                  {/* Row 0 (Song Mode): Measure Chord Symbol + Optional Section Badge */}
                  {hasChordHeaders && (col.ev.chordName || col.ev.sectionTag) && (
                    <div
                      className="absolute top-[5px] left-[10px] flex items-center gap-1 whitespace-nowrap pointer-events-none z-10"
                    >
                      {col.ev.sectionTag && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FA2D48] text-white text-[9px] font-black leading-none shadow-xs">
                          {col.ev.sectionTag}
                        </span>
                      )}
                      {col.ev.chordName && (
                        <span
                          className={`text-[12px] font-black leading-none px-1.5 py-0.5 rounded ${
                            isCur
                              ? 'bg-[#FA2D48]/15 text-[#FA2D48]'
                              : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                          }`}
                        >
                          {col.ev.chordName}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Row 1: Authentic Jianpu Numeral (centered on shared NOTE_OFFSET_X axis) */}
                  <div
                    className="absolute flex items-center gap-0.5 -translate-x-1/2"
                    style={{ top: `${JIANPU_TOP}px`, left: `${NOTE_OFFSET_X}px` }}
                  >
                    <div className="relative flex flex-col items-center leading-none">
                      {/* Upper octave dot for high register */}
                      {sol && sol.octaveShift >= 1 && (
                        <span
                          className={`absolute -top-[8px] text-[10px] font-black leading-none ${
                            isCur ? 'text-[#FA2D48]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {sol.octaveShift >= 2 ? '∶' : '·'}
                        </span>
                      )}

                      <span
                        className={`text-[16px] font-black leading-tight tabular-nums transition-none px-1 rounded ${
                          isCur
                            ? 'text-[#FA2D48] scale-110'
                            : col.ev.rest
                              ? 'text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {col.ev.rest
                          ? '0'
                          : sol
                            ? `${sol.accidental}${sol.degreeNum}`
                            : col.ev.label}
                      </span>

                      {/* Lower octave dot for low register */}
                      {sol && sol.octaveShift === -1 && (
                        <span
                          className={`text-[10px] font-black leading-none -mt-1 ${
                            isCur ? 'text-[#FA2D48]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          ·
                        </span>
                      )}

                      {/* 8th single underline / 16th double underline / Triplet marker */}
                      {isEighth && (
                        <span
                          className={`w-3.5 h-[1.5px] mt-0.5 ${
                            isCur ? 'bg-[#FA2D48]' : 'bg-[var(--text-primary)]'
                          }`}
                        />
                      )}
                      {isSixteenth && (
                        <span className="flex flex-col gap-[1.5px] mt-0.5">
                          <span className={`w-3.5 h-[1.5px] ${isCur ? 'bg-[#FA2D48]' : 'bg-[var(--text-primary)]'}`} />
                          <span className={`w-3.5 h-[1.5px] ${isCur ? 'bg-[#FA2D48]' : 'bg-[var(--text-primary)]'}`} />
                        </span>
                      )}
                      {isTriplet && (
                        <span className="text-[8px] font-black text-amber-600 dark:text-amber-400 leading-none mt-0.5">
                          3
                        </span>
                      )}
                    </div>

                    {/* Dotted rhythm dot or Half/Whole sustain dash */}
                    {isDotted && (
                      <span className={`text-[14px] font-black ${isCur ? 'text-[#FA2D48]' : 'text-[var(--text-primary)]'}`}>
                        ·
                      </span>
                    )}
                    {isHalfOrWhole && (
                      <span className="text-[12px] font-bold text-[var(--text-muted)] pl-1">
                        {col.ev.beats >= 3.5 ? '- - -' : '-'}
                      </span>
                    )}
                  </div>

                  {/* Row 2: Solfège Pronunciation OR Strumming Direction Cue (centered on shared NOTE_OFFSET_X axis) */}
                  <div
                    className="absolute flex items-center gap-0.5 -translate-x-1/2 whitespace-nowrap"
                    style={{ top: `${SOLFEGE_TOP}px`, left: `${NOTE_OFFSET_X}px` }}
                  >
                    <span
                      className={`text-[11px] font-extrabold px-1.5 py-0.5 rounded leading-none transition-none ${
                        isCur
                          ? 'bg-[#FA2D48] text-white shadow-xs'
                          : col.ev.strumDir === 'D'
                            ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : col.ev.strumDir === 'U'
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : col.ev.strumDir === 'X'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : col.ev.rest
                                  ? 'text-[var(--text-muted)]'
                                  : 'bg-[var(--bg-card)]/85 text-[var(--text-secondary)]'
                      }`}
                    >
                      {col.ev.strumDir
                        ? col.ev.label
                        : col.ev.rest
                          ? '休'
                          : sol
                            ? sol.zh
                            : col.ev.label}
                    </span>
                    {col.ev.tech && (
                      <span className="text-[8.5px] font-black px-1 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 leading-none">
                        {col.ev.tech}
                      </span>
                    )}
                  </div>

                  {/* Row 3: Fret Numbers Directly Centered on Exact 6 Guitar String Lines */}
                  {!col.ev.rest &&
                    col.ev.notes.map((n, ni) => {
                      const lineRow = 5 - n.s; // 5=1e -> row 0 (top), 0=6E -> row 5 (bottom)
                      const lineY = TAB_TOP + (STRING_Y[lineRow] ?? 42);
                      const dotColor = n.finger
                        ? FINGER_COLORS[n.finger]?.hex || '#FA2D48'
                        : n.f === 0
                          ? '#10B981'
                          : '#06B6D4';
                      const fretText = n.harmonic ? `<${n.harmonic}>` : n.muted ? `×${n.f}` : `${n.f}`;
                      return (
                        <span
                          key={`tn-${ni}`}
                          style={{
                            top: `${lineY}px`,
                            left: `${NOTE_OFFSET_X}px`,
                            backgroundColor: isCur ? '#FA2D48' : dotColor,
                            boxShadow: isCur ? '0 0 10px rgba(250,45,72,0.75)' : undefined,
                          }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full font-black text-white inline-flex items-center justify-center leading-none transition-none ${
                            compact
                              ? 'min-w-[17px] h-[16px] px-1 text-[9.5px]'
                              : 'min-w-[20px] h-[19px] px-1 text-[10.5px]'
                          } ${
                            isCur ? 'scale-115 ring-2 ring-white dark:ring-slate-900 z-10' : 'opacity-95'
                          }`}
                        >
                          {fretText}
                        </span>
                      );
                    })}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Interactive "哆 来 咪 发 唆 拉 西" Live Glowing Solfège Bar */}
      {showSolfegeBar && compact && (
        <div className="rounded-[12px] bg-[var(--bg-soft)] p-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setSolfegeOctave((prev) => (prev === 'low' ? 'mid' : prev === 'mid' ? 'high' : 'low'))
            }
            aria-label={lang === 'zh' ? '切换唱名八度音区' : 'Cycle solfège octave'}
            className="h-9 px-2 rounded-[9px] bg-[var(--text-primary)] text-[var(--bg-card)] text-[10.5px] font-bold shrink-0 inline-flex flex-col items-center justify-center leading-tight active:scale-95 transition"
          >
            <span>{solfegeOctave === 'low' ? '低音' : solfegeOctave === 'mid' ? '中音' : '高音'}</span>
            <span className="text-[8.5px] opacity-75">点切换</span>
          </button>
          <div className="flex-1 grid grid-cols-7 gap-1">
            {SOLFEGE_KEYS.map((k) => {
              const isLit = activeSolfege?.degreeNum === k.deg;
              return (
                <button
                  key={k.deg}
                  type="button"
                  onClick={() => playSolfegeKey(k.pc)}
                  className={`h-9 rounded-[9px] border flex flex-col items-center justify-center leading-none transition-all active:scale-95 ${
                    isLit
                      ? 'text-white border-white shadow-sm scale-[1.04]'
                      : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                  style={
                    isLit
                      ? { backgroundColor: k.color, boxShadow: `0 3px 10px ${k.color}66` }
                      : undefined
                  }
                >
                  <span className="text-[9.5px] font-black opacity-80">
                    {isLit && activeSolfege?.accidental ? activeSolfege.accidental : ''}
                    {k.deg}
                  </span>
                  <span className="text-[13px] font-black mt-0.5">{k.zh}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showSolfegeBar && !compact && (
        <div className="rounded-[14px] bg-[var(--bg-soft)]/85 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11.5px] font-bold text-[var(--text-secondary)] inline-flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{lang === 'zh' ? '唱名实时亮灯 · 点任意音试听' : 'Live Solfège Bar (Tap to Play)'}</span>
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'low', zh: '低音' },
                { id: 'mid', zh: '中音' },
                { id: 'high', zh: '高音' },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSolfegeOctave(o.id)}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold transition-colors ${
                  solfegeOctave === o.id
                    ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                }`}
              >
                {o.zh}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {SOLFEGE_KEYS.map((k) => {
            const isLit = activeSolfege?.degreeNum === k.deg;
            return (
              <button
                key={k.deg}
                type="button"
                onClick={() => playSolfegeKey(k.pc)}
                className={`py-2 rounded-[11px] border flex flex-col items-center justify-center transition-all active:scale-95 ${
                  isLit
                    ? 'text-white border-white shadow-md scale-105'
                    : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                }`}
                style={
                  isLit
                    ? { backgroundColor: k.color, boxShadow: `0 4px 12px ${k.color}66` }
                    : undefined
                }
              >
                <span className="text-[11px] font-black opacity-85 leading-none">
                  {isLit && activeSolfege?.accidental ? activeSolfege.accidental : ''}
                  {k.deg}
                </span>
                <span className="text-[15px] font-black leading-tight mt-0.5">{k.zh}</span>
                <span className={`text-[9.5px] font-bold leading-none ${isLit ? 'text-white/90' : 'text-[var(--text-muted)]'}`}>
                  {k.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
};
