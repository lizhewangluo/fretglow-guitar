import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  CheckCircle2,
  Sparkles,
  Lightbulb,
} from 'lucide-react';
import type { BoardDiagram, BoardLesson, BoardStyle, HighlightTone } from '../types/boardLesson';
import { guitarSynth } from '../audio/guitarSynth';

interface BoardThemeTokens {
  label: string;
  boardBg: string;
  boardStyleCss: React.CSSProperties;
  border: string;
  headerBg: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  cyan: string;
  amber: string;
  green: string;
  panelBg: string;
  subtitleBg: string;
  isLight: boolean;
}

const BOARD_THEMES: Record<BoardStyle, BoardThemeTokens> = {
  chalk: {
    label: '粉笔黑板',
    boardBg: '#173528',
    boardStyleCss: {
      backgroundColor: '#173528',
      backgroundImage:
        'radial-gradient(circle at 20% 15%, rgba(255,255,255,0.06), transparent 45%), radial-gradient(circle at 80% 85%, rgba(255,255,255,0.04), transparent 50%)',
    },
    border: 'rgba(196, 155, 97, 0.55)',
    headerBg: 'rgba(0, 0, 0, 0.24)',
    textPrimary: '#F7F5EA',
    textSecondary: 'rgba(247, 245, 234, 0.74)',
    accent: '#FF8598',
    cyan: '#7DD3FC',
    amber: '#FDE047',
    green: '#6EE7B7',
    panelBg: 'rgba(255, 255, 255, 0.06)',
    subtitleBg: 'rgba(8, 20, 15, 0.88)',
    isLight: false,
  },
  notebook: {
    label: '小学方格本',
    boardBg: '#FFFDF5',
    boardStyleCss: {
      backgroundColor: '#FFFDF5',
      backgroundImage:
        'linear-gradient(to right, rgba(59,130,246,0.10) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.10) 1px, transparent 1px)',
      backgroundSize: '22px 22px',
    },
    border: 'rgba(239, 68, 68, 0.35)',
    headerBg: 'rgba(255, 247, 230, 0.92)',
    textPrimary: '#1E293B',
    textSecondary: '#475569',
    accent: '#E11D48',
    cyan: '#0284C7',
    amber: '#D97706',
    green: '#059669',
    panelBg: 'rgba(255, 255, 255, 0.84)',
    subtitleBg: 'rgba(30, 41, 59, 0.92)',
    isLight: true,
  },
  whiteboard: {
    label: '教室白板',
    boardBg: '#FFFFFF',
    boardStyleCss: {
      backgroundColor: '#FFFFFF',
      backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(14,165,233,0.04), transparent 60%)',
    },
    border: 'rgba(148, 163, 184, 0.45)',
    headerBg: '#F8FAFC',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    accent: '#E11D48',
    cyan: '#0369A1',
    amber: '#C2410C',
    green: '#15803D',
    panelBg: '#F8FAFC',
    subtitleBg: 'rgba(15, 23, 42, 0.92)',
    isLight: true,
  },
  lab: {
    label: '极光实验室',
    boardBg: '#0B1220',
    boardStyleCss: {
      backgroundColor: '#0B1220',
      backgroundImage:
        'linear-gradient(to right, rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.06) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    border: 'rgba(56, 189, 248, 0.35)',
    headerBg: 'rgba(15, 23, 42, 0.85)',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    accent: '#FF4D6D',
    cyan: '#38BDF8',
    amber: '#FBBF24',
    green: '#34D399',
    panelBg: 'rgba(30, 41, 59, 0.55)',
    subtitleBg: 'rgba(2, 6, 23, 0.92)',
    isLight: false,
  },
};

function toneColor(t: BoardThemeTokens, tone?: HighlightTone): string {
  switch (tone) {
    case 'accent':
      return t.accent;
    case 'cyan':
      return t.cyan;
    case 'amber':
      return t.amber;
    case 'green':
      return t.green;
    default:
      return t.textPrimary;
  }
}

const LatexInline: React.FC<{ expr: string; color: string }> = ({ expr, color }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(expr, { throwOnError: false, displayMode: false });
    } catch {
      return expr;
    }
  }, [expr]);
  return <span style={{ color }} className="inline-block align-middle font-medium" dangerouslySetInnerHTML={{ __html: html }} />;
};

const DiagramRenderer: React.FC<{
  diagram: BoardDiagram;
  revealLevel: number;
  theme: BoardThemeTokens;
  activePulse: number;
}> = ({ diagram, revealLevel, theme, activePulse }) => {
  if (diagram.kind === 'guitar-fretboard') {
    const baseFret = diagram.baseFret || 1;
    const fretCount = 5;
    const strings = [6, 5, 4, 3, 2, 1];
    return (
      <div className="w-full space-y-2">
        <div className="text-[11.5px] font-bold tracking-wide" style={{ color: theme.amber }}>
          {diagram.title}
        </div>
        <svg viewBox="0 0 260 175" className="w-full h-auto max-h-[195px]">
          {/* Fretboard wood frame */}
          <rect
            x="34"
            y="18"
            width="208"
            height="122"
            rx="8"
            fill={theme.isLight ? 'rgba(15,23,42,0.04)' : 'rgba(0,0,0,0.22)'}
            stroke={theme.textSecondary}
            strokeOpacity="0.3"
          />
          {/* Nut */}
          <line
            x1="34"
            y1="18"
            x2="34"
            y2="140"
            stroke={theme.textPrimary}
            strokeWidth={baseFret === 1 ? '4.5' : '2'}
          />
          {/* Fret wires & numbers */}
          {Array.from({ length: fretCount }, (_, i) => {
            const x = 34 + ((i + 1) * 208) / fretCount;
            return (
              <g key={i}>
                <line x1={x} y1="18" x2={x} y2="140" stroke={theme.textSecondary} strokeOpacity="0.45" strokeWidth="1.4" />
                <text
                  x={x - 208 / fretCount / 2}
                  y="158"
                  textAnchor="middle"
                  fontSize="10.5"
                  fill={theme.textSecondary}
                >
                  {baseFret + i}品
                </text>
              </g>
            );
          })}
          {/* 6 Strings (top=1st high E, bottom=6th low E) */}
          {strings.map((strNum, idx) => {
            // visual top = 1st string (idx 5 -> y=28) to bottom = 6th string (idx 0 -> y=130)
            const y = 130 - idx * 20.4;
            return (
              <g key={strNum}>
                <text x="16" y={y + 3.5} textAnchor="middle" fontSize="10" fill={theme.textSecondary}>
                  {strNum}弦
                </text>
                <line
                  x1="34"
                  y1={y}
                  x2="242"
                  y2={y}
                  stroke={theme.textPrimary}
                  strokeOpacity={0.35 + idx * 0.08}
                  strokeWidth={2.3 - idx * 0.25}
                />
              </g>
            );
          })}
          {/* Animated finger dots */}
          {diagram.dots.map((dot, i) => {
            if ((dot.revealAt ?? 0) > revealLevel) return null;
            const y = 28 + (dot.stringIdx - 1) * 20.4;
            const x =
              dot.fret <= 0
                ? 24
                : 34 + (dot.fret - baseFret + 0.5) * (208 / fretCount);
            const col = toneColor(theme, dot.tone);
            const isNewest = (dot.revealAt ?? 0) === revealLevel;
            return (
              <g
                key={i}
                className="cursor-pointer"
                onClick={() => {
                  const openMidi = [64, 59, 55, 50, 45, 40][dot.stringIdx - 1] ?? 60;
                  guitarSynth.playNote(openMidi + Math.max(0, dot.fret), { volume: 0.8 });
                }}
              >
                {isNewest && (
                  <circle cx={x} cy={y} r={14 + (activePulse % 2) * 2} fill={col} fillOpacity="0.22" />
                )}
                <circle cx={x} cy={y} r="10.5" fill={col} />
                <text
                  x={x}
                  y={y + 3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={theme.isLight ? '#FFFFFF' : '#0B1220'}
                >
                  {dot.finger || dot.note?.slice(0, 2) || '●'}
                </text>
                {dot.note && (
                  <text x={x} y={y - 13} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={col}>
                    {dot.note}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {diagram.caption && (
          <p className="text-[11px] leading-snug" style={{ color: theme.textSecondary }}>
            {diagram.caption}（点击指板圆点可试听原声）
          </p>
        )}
      </div>
    );
  }

  if (diagram.kind === 'guitar-rhythm') {
    const activeBeatIdx = activePulse % Math.max(1, diagram.beats.length);
    return (
      <div className="w-full space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-bold" style={{ color: theme.amber }}>
            {diagram.title}
          </span>
          {diagram.timeSig && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded" style={{ background: theme.panelBg, color: theme.cyan }}>
              {diagram.timeSig} 拍
            </span>
          )}
        </div>
        {diagram.chords && diagram.chords.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {diagram.chords.map((c, idx) => (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded-full text-[11.5px] font-bold font-mono"
                style={{
                  background: idx === activePulse % diagram.chords!.length ? theme.accent : theme.panelBg,
                  color: idx === activePulse % diagram.chords!.length ? '#FFFFFF' : theme.textPrimary,
                }}
              >
                {c}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {diagram.beats.map((b, idx) => {
            const visible = (b.revealAt ?? 0) <= revealLevel;
            const isNow = idx === activeBeatIdx;
            const symbol =
              b.action === 'D' ? '↓' : b.action === 'U' ? '↑' : b.action === 'P' ? '●' : b.action === 'X' ? '×' : '⋯';
            return (
              <div
                key={idx}
                className="rounded-lg py-2 px-1 text-center transition-all border"
                style={{
                  opacity: visible ? 1 : 0.24,
                  background: isNow ? theme.accent : theme.panelBg,
                  borderColor: b.accent ? theme.amber : 'transparent',
                  color: isNow ? '#FFFFFF' : theme.textPrimary,
                }}
              >
                <div className="text-[10px] font-mono opacity-80">{b.label}</div>
                <div className="text-[18px] font-bold leading-tight">{symbol}</div>
                <div className="text-[9.5px] opacity-85 truncate">{b.detail || ''}</div>
              </div>
            );
          })}
        </div>
        {diagram.caption && (
          <p className="text-[11px] leading-snug" style={{ color: theme.textSecondary }}>
            {diagram.caption}
          </p>
        )}
      </div>
    );
  }

  if (diagram.kind === 'math-geometry') {
    const pointMap = new Map(diagram.points.map((p) => [p.id, p]));
    return (
      <div className="w-full space-y-2">
        <div className="text-[11.5px] font-bold" style={{ color: theme.amber }}>
          {diagram.title}
        </div>
        <svg viewBox="0 0 220 165" className="w-full h-auto max-h-[195px]">
          {/* Segments */}
          {diagram.segments.map((seg, i) => {
            if ((seg.revealAt ?? 0) > revealLevel) return null;
            const a = pointMap.get(seg.from);
            const b = pointMap.get(seg.to);
            if (!a || !b) return null;
            const x1 = 15 + a.x * 1.9;
            const y1 = 10 + a.y * 1.42;
            const x2 = 15 + b.x * 1.9;
            const y2 = 10 + b.y * 1.42;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const col = toneColor(theme, seg.tone);
            return (
              <g key={i}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={col}
                  strokeWidth={seg.dashed ? '2.2' : '2.5'}
                  strokeDasharray={seg.dashed ? '6 4' : undefined}
                  strokeLinecap="round"
                />
                {seg.label && (
                  <text
                    x={mx + (y2 === y1 ? 0 : 8)}
                    y={my + (y2 === y1 ? 13 : -5)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={col}
                  >
                    {seg.label}
                  </text>
                )}
              </g>
            );
          })}
          {/* Optional right-angle marker */}
          {diagram.rightAngleAt && pointMap.has(diagram.rightAngleAt) && (() => {
            const p = pointMap.get(diagram.rightAngleAt)!;
            const x = 15 + p.x * 1.9;
            const y = 10 + p.y * 1.42;
            return (
              <polyline
                points={`${x + 11},${y} ${x + 11},${y - 11} ${x},${y - 11}`}
                fill="none"
                stroke={theme.amber}
                strokeWidth="1.6"
              />
            );
          })()}
          {/* Points */}
          {diagram.points.map((p) => {
            if ((p.revealAt ?? 0) > revealLevel) return null;
            const x = 15 + p.x * 1.9;
            const y = 10 + p.y * 1.42;
            return (
              <g key={p.id}>
                <circle cx={x} cy={y} r="4" fill={theme.accent} />
                <text
                  x={x + (p.x > 65 ? 11 : -11)}
                  y={y + (p.y > 65 ? 13 : -7)}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fill={theme.textPrimary}
                >
                  {p.label || p.id}
                </text>
              </g>
            );
          })}
        </svg>
        {diagram.caption && (
          <p className="text-[11px] leading-snug" style={{ color: theme.textSecondary }}>
            {diagram.caption}
          </p>
        )}
      </div>
    );
  }

  if (diagram.kind === 'math-bar') {
    return (
      <div className="w-full space-y-2.5">
        <div className="text-[11.5px] font-bold" style={{ color: theme.amber }}>
          {diagram.title}
        </div>
        {diagram.totalLabel && (
          <div className="text-center text-[11px] font-semibold py-1 px-2 rounded" style={{ background: theme.panelBg, color: theme.accent }}>
            {diagram.totalLabel}
          </div>
        )}
        <div className="space-y-2.5">
          {diagram.rows.map((row, rIdx) => {
            const totalUnits = row.bars.reduce((acc, b) => acc + Math.max(1, b.units), 0);
            return (
              <div key={rIdx} className="space-y-1">
                <div className="text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
                  {row.rowLabel}
                </div>
                <div className="flex w-full h-9 rounded-lg overflow-hidden border" style={{ borderColor: theme.border }}>
                  {row.bars.map((bar, bIdx) => {
                    const visible = (bar.revealAt ?? 0) <= revealLevel;
                    const pct = (Math.max(1, bar.units) / totalUnits) * 100;
                    const col = toneColor(theme, bar.tone);
                    return (
                      <div
                        key={bIdx}
                        style={{
                          width: `${pct}%`,
                          background: visible ? col : 'transparent',
                          opacity: visible ? 0.92 : 0.15,
                          color: theme.isLight ? '#FFFFFF' : '#0B1220',
                        }}
                        className="flex flex-col items-center justify-center px-1 text-center transition-all duration-500 border-r last:border-r-0 border-black/10"
                      >
                        <span className="text-[10px] font-bold leading-none truncate max-w-full">{bar.label}</span>
                        <span className="text-[9.5px] font-mono leading-tight opacity-90 truncate max-w-full">{bar.valueLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {diagram.caption && (
          <p className="text-[11px] leading-snug" style={{ color: theme.textSecondary }}>
            {diagram.caption}
          </p>
        )}
      </div>
    );
  }

  // chem-equation
  const { bridge } = diagram;
  return (
    <div className="w-full space-y-2.5">
      <div className="text-[11.5px] font-bold" style={{ color: theme.amber }}>
        {diagram.title}
      </div>
      <div className="rounded-lg p-3 text-center overflow-x-auto" style={{ background: theme.panelBg }}>
        <LatexInline expr={bridge.equationLatex} color={theme.textPrimary} />
      </div>
      <div className="space-y-1.5 text-[11.5px]">
        {revealLevel >= 1 && (
          <div className="rounded-lg px-2.5 py-1.5 font-semibold" style={{ background: 'rgba(56,189,248,0.14)', color: theme.cyan }}>
            ↗ 失电子（蓝）：{bridge.lossLabel}
          </div>
        )}
        {revealLevel >= 2 && (
          <div className="rounded-lg px-2.5 py-1.5 font-semibold" style={{ background: 'rgba(255,77,109,0.14)', color: theme.accent }}>
            ↘ 得电子（红）：{bridge.gainLabel}
          </div>
        )}
        {revealLevel >= 3 && bridge.note && (
          <div className="text-[11px] px-1" style={{ color: theme.green }}>
            ★ {bridge.note}
          </div>
        )}
      </div>
    </div>
  );
};

export const BoardLessonPlayer: React.FC<{
  lesson: BoardLesson;
  initialStyle?: BoardStyle;
}> = ({ lesson, initialStyle }) => {
  const [boardStyle, setBoardStyle] = useState<BoardStyle>(initialStyle || lesson.recommendedStyle || 'chalk');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speed, setSpeed] = useState<0.85 | 1 | 1.25>(1);
  const [pulse, setPulse] = useState(0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const timerRef = useRef<number | null>(null);
  const theme = BOARD_THEMES[boardStyle];
  const steps = lesson.steps;
  const currentStep = steps[Math.min(stepIdx, steps.length - 1)] || steps[0];

  // Reset when lesson changes
  useEffect(() => {
    setBoardStyle(initialStyle || lesson.recommendedStyle || 'chalk');
    setStepIdx(0);
    setPlaying(false);
    setRevealAnswer(false);
    setShowHint(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [lesson, initialStyle]);

  // Subtle rhythmic beat pulse while playing
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setPulse((p) => p + 1), Math.round(620 / speed));
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const stopSpeechAndTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const advanceStep = useCallback(() => {
    setStepIdx((prev) => {
      if (prev + 1 < steps.length) return prev + 1;
      setPlaying(false);
      return prev;
    });
  }, [steps.length]);

  // Voice & auto-advance synchronization per step
  useEffect(() => {
    stopSpeechAndTimers();
    if (!playing || !currentStep) return;

    // Gentle acoustic cue on step transition
    try {
      guitarSynth.playNote(64 + (stepIdx % 4) * 2, { volume: 0.14 });
    } catch {
      /* ignore */
    }

    const fallbackMs = Math.round(((currentStep.durationSec || 7) * 1000) / speed);
    let speechStarted = false;

    if (voiceOn && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(currentStep.spokenZh);
        utter.lang = 'zh-CN';
        utter.rate = speed;
        const voices = window.speechSynthesis.getVoices();
        const zhVoice =
          voices.find((v) => /zh[-_]?CN/i.test(v.lang) && /Xiaoxiao|Tingting|Yunxi|Meijia|Natural|Google/i.test(v.name)) ||
          voices.find((v) => /zh/i.test(v.lang));
        if (zhVoice) utter.voice = zhVoice;

        utter.onstart = () => {
          speechStarted = true;
        };
        utter.onend = () => {
          timerRef.current = window.setTimeout(advanceStep, 480);
        };
        utter.onerror = () => {
          timerRef.current = window.setTimeout(advanceStep, fallbackMs);
        };
        window.speechSynthesis.speak(utter);

        // Safety watchdog in case mobile WebView silently ignores speak()
        timerRef.current = window.setTimeout(() => {
          if (!speechStarted) advanceStep();
        }, Math.max(fallbackMs + 1500, 6500));
      } catch {
        timerRef.current = window.setTimeout(advanceStep, fallbackMs);
      }
    } else {
      timerRef.current = window.setTimeout(advanceStep, fallbackMs);
    }

    return stopSpeechAndTimers;
  }, [playing, stepIdx, voiceOn, speed, currentStep, advanceStep, stopSpeechAndTimers]);

  // Clean up on unmount
  useEffect(() => stopSpeechAndTimers, [stopSpeechAndTimers]);

  const progressPct = steps.length > 0 ? Math.round(((stepIdx + 1) / steps.length) * 100) : 100;

  return (
    <div className="space-y-4">
      {/* Live Style Switcher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(Object.keys(BOARD_THEMES) as BoardStyle[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setBoardStyle(st)}
              className={`px-3 h-8 rounded-full text-[12px] font-semibold transition-all ${
                boardStyle === st
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
              }`}
            >
              {BOARD_THEMES[st].label}
            </button>
          ))}
        </div>
        <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
          {lesson.subject} · 共 {steps.length} 幕板书
        </span>
      </div>

      {/* Main Animated Board Stage */}
      <div
        className="rounded-[18px] overflow-hidden shadow-lg border-2 transition-colors duration-300"
        style={{ ...theme.boardStyleCss, borderColor: theme.border }}
      >
        {/* Top Chalkboard Header Bar */}
        <div
          className="px-4 py-2.5 flex items-center justify-between gap-2 border-b"
          style={{ background: theme.headerBg, borderColor: theme.border }}
        >
          <div className="min-w-0">
            <div className="text-[14.5px] font-bold truncate" style={{ color: theme.textPrimary }}>
              {lesson.title}
            </div>
            <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
              {currentStep.badge} · {currentStep.heading}
            </div>
          </div>
          {currentStep.callout && (
            <span
              className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-bold"
              style={{
                background: theme.isLight ? 'rgba(254, 240, 138, 0.9)' : 'rgba(250, 45, 72, 0.22)',
                color: theme.isLight ? '#9A3412' : theme.amber,
                border: `1px solid ${theme.amber}`,
              }}
            >
              ★ {currentStep.callout}
            </span>
          )}
        </div>

        {/* Problem Statement Strip (Highlighted Key Clues) */}
        <div
          className="px-4 py-2.5 text-[12.5px] leading-relaxed border-b"
          style={{
            borderColor: theme.isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)',
            color: theme.textSecondary,
          }}
        >
          <span className="font-bold mr-1.5" style={{ color: theme.accent }}>
            【题干】
          </span>
          <span style={{ color: theme.textPrimary }}>{lesson.problemStatement}</span>
          {lesson.keyClues.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {lesson.keyClues.map((clue, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded text-[10.5px] font-semibold"
                  style={{ background: theme.panelBg, color: theme.cyan }}
                >
                  ● {clue}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Split Stage: Visual Diagram + Progressive Chalk/Ink Derivation */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4">
          {/* Diagram Canvas */}
          <div
            className="md:col-span-5 rounded-[12px] p-3 flex flex-col justify-center"
            style={{ background: theme.panelBg }}
          >
            <DiagramRenderer
              diagram={lesson.diagram}
              revealLevel={currentStep.revealLevel}
              theme={theme}
              activePulse={pulse}
            />
          </div>

          {/* Step-by-Step Board Writing */}
          <div className="md:col-span-7 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: theme.amber }}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{currentStep.heading}</span>
              </div>
              <div className="space-y-2">
                {currentStep.boardLines.map((line, i) => (
                  <div
                    key={`${currentStep.id}-${i}`}
                    className="rounded-[10px] px-3 py-2 text-[13.5px] leading-relaxed"
                    style={{
                      background: theme.panelBg,
                      color: toneColor(theme, line.tone),
                    }}
                  >
                    {line.text && <span className="mr-1.5">{line.text}</span>}
                    {line.latex && <LatexInline expr={line.latex} color={toneColor(theme, line.tone)} />}
                  </div>
                ))}
              </div>
            </div>

            {/* Final Answer Box on last step */}
            {stepIdx === steps.length - 1 && (
              <div
                className="rounded-[12px] p-3 space-y-1 border"
                style={{
                  background: theme.isLight ? 'rgba(16,185,129,0.10)' : 'rgba(52,211,153,0.12)',
                  borderColor: theme.green,
                }}
              >
                <div className="text-[12px] font-bold flex items-center gap-1.5" style={{ color: theme.green }}>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>最终结论</span>
                </div>
                <div className="text-[13.5px] font-bold" style={{ color: theme.textPrimary }}>
                  {lesson.finalAnswer}
                </div>
                <div className="text-[11.5px] flex items-center gap-1" style={{ color: theme.amber }}>
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>{lesson.memoryTip}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Synchronized Video Subtitle Bar */}
        <div className="px-4 py-2.5 text-center" style={{ background: theme.subtitleBg }}>
          <p className="text-[13px] leading-relaxed text-white font-medium">
            {currentStep.spokenZh}
          </p>
        </div>

        {/* Video-Player Transport Controls */}
        <div className="px-4 py-3 bg-[var(--bg-card)] border-t border-[var(--border-subtle)] space-y-2.5">
          {/* Interactive Timeline Step Scrubber */}
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-1">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-label={`跳至第 ${idx + 1} 步`}
                  className="flex-1 h-2 rounded-full transition-all"
                  style={{
                    background:
                      idx <= stepIdx ? 'var(--accent)' : 'var(--bg-muted)',
                    opacity: idx === stepIdx ? 1 : idx < stepIdx ? 0.65 : 0.9,
                  }}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
              {stepIdx + 1}/{steps.length} ({progressPct}%)
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((prev) => Math.max(0, prev - 1));
                }}
                disabled={stepIdx === 0}
                className="w-9 h-9 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] inline-flex items-center justify-center disabled:opacity-35 active:opacity-70"
                aria-label="上一步"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!playing && stepIdx === steps.length - 1) {
                    setStepIdx(0);
                  }
                  setPlaying((p) => !p);
                }}
                className="h-9 px-4 rounded-full bg-[var(--accent)] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 active:opacity-80"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {playing ? '暂停讲解' : stepIdx === steps.length - 1 ? '重播视频' : '播放语音讲解'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((prev) => Math.min(steps.length - 1, prev + 1));
                }}
                disabled={stepIdx >= steps.length - 1}
                className="w-9 h-9 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] inline-flex items-center justify-center disabled:opacity-35 active:opacity-70"
                aria-label="下一步"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setStepIdx(0);
                  setPlaying(true);
                }}
                className="w-9 h-9 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] inline-flex items-center justify-center active:opacity-70"
                aria-label="从头重播"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 0.85 : 1))}
                className="h-8 px-2.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] text-[11.5px] font-mono font-semibold"
              >
                {speed}×
              </button>
              <button
                type="button"
                onClick={() => setVoiceOn((v) => !v)}
                className="w-8 h-8 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] inline-flex items-center justify-center"
                aria-label={voiceOn ? '静音旁白' : '开启旁白'}
              >
                {voiceOn ? <Volume2 className="w-4 h-4 text-[var(--accent)]" /> : <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* edu-math-book style: Flip-Card Quick Check ("先猜再掀纸片") */}
      {lesson.quickCheck && (
        <section className="ios-group p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--text-primary)]">
              <HelpCircle className="w-4 h-4 text-[#FF9500]" />
              <span>先猜再掀纸片 · 举一反三小测</span>
            </div>
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="text-[12px] font-semibold text-[var(--accent)]"
            >
              {showHint ? '隐藏提示' : '看一眼提示'}
            </button>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[var(--text-primary)]">
            {lesson.quickCheck.question}
          </p>
          {showHint && (
            <p className="text-[12px] text-[#FF9500] bg-[#FF9500]/10 rounded-[8px] px-3 py-1.5">
              提示：{lesson.quickCheck.hint}
            </p>
          )}
          <button
            type="button"
            onClick={() => setRevealAnswer((r) => !r)}
            className="w-full h-10 rounded-[10px] bg-[var(--bg-muted)] text-[var(--text-primary)] text-[13px] font-semibold active:opacity-75"
          >
            {revealAnswer ? '盖上答案纸片' : '👆 掀开纸片核对答案'}
          </button>
          {revealAnswer && (
            <div className="rounded-[10px] bg-[#34C759]/12 border border-[#34C759]/30 px-3.5 py-2.5 text-[13px] font-semibold text-[#34C759]">
              ✓ {lesson.quickCheck.answer}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
