import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Eye,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  Scale,
  Sparkles,
  Target,
  Volume2,
} from 'lucide-react';
import { ALL_CHORDS } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from './ChordDiagram';
import { InteractiveTheaterFrame } from './InteractiveTheaterFrame';
import type { BoardLesson, VisualDiagramSpec } from '../types/boardLesson';

interface ClearTutorBoardProps {
  lesson: BoardLesson;
  onAskSimpler?: () => void;
  onRegenerate?: () => void;
  busy?: boolean;
}

const BAR_COLORS: Record<string, { bar: string; badge: string }> = {
  blue: { bar: 'from-[#007AFF] to-[#38BDF8]', badge: 'bg-[#007AFF]/12 text-[#007AFF]' },
  orange: { bar: 'from-[#FF9500] to-[#FF6B00]', badge: 'bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24]' },
  green: { bar: 'from-[#34C759] to-[#10B981]', badge: 'bg-[#34C759]/14 text-[#15803D] dark:text-[#34D399]' },
  purple: { bar: 'from-[#AF52DE] to-[#6366F1]', badge: 'bg-[#AF52DE]/14 text-[#7E22CE] dark:text-[#C084FC]' },
  red: { bar: 'from-[#FF3B30] to-[#F43F5E]', badge: 'bg-[#FF3B30]/14 text-[#DC2626] dark:text-[#FB7185]' },
};

const FLOW_TONES: Record<string, string> = {
  blue: 'bg-[#007AFF]/10 border-[#007AFF]/25 text-[#007AFF]',
  orange: 'bg-[#FF9500]/10 border-[#FF9500]/25 text-[#D97706] dark:text-[#FBBF24]',
  green: 'bg-[#34C759]/12 border-[#34C759]/25 text-[#15803D] dark:text-[#34D399]',
  purple: 'bg-[#AF52DE]/10 border-[#AF52DE]/25 text-[#7E22CE] dark:text-[#C084FC]',
};

const FORCE_HEX: Record<string, string> = {
  red: '#EF4444',
  blue: '#007AFF',
  green: '#16A34A',
  orange: '#EA580C',
  purple: '#9333EA',
};

const CHEM_SUB_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function renderChemFormulaText(formula: string): string {
  return formula.replace(/([A-Za-z)])(\d+)/g, (_, p: string, d: string) =>
    `${p}${d.split('').map((c) => CHEM_SUB_MAP[c] || c).join('')}`
  );
}

const VisualDiagramCard: React.FC<{ visual: VisualDiagramSpec }> = ({ visual }) => {
  if (visual.kind === 'bar_model') {
    const maxVal = Math.max(...visual.bars.map((b) => Math.max(0.01, b.value)), 1);
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>📊</span>
          <span>{visual.caption}</span>
        </div>
        <div className="space-y-2.5">
          {visual.bars.map((bar, idx) => {
            const pct = Math.max(18, Math.min(100, Math.round((bar.value / maxVal) * 100)));
            const palette = BAR_COLORS[bar.color || 'blue'] || BAR_COLORS.blue;
            return (
              <div key={`${bar.label}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-bold text-[var(--text-primary)]">{bar.label}</span>
                  <div className="flex items-center gap-1.5">
                    {bar.note && (
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${palette.badge}`}>
                        {bar.note}
                      </span>
                    )}
                    <span className="font-mono font-bold text-[var(--text-primary)]">{bar.display}</span>
                  </div>
                </div>
                <div className="h-7 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden p-1">
                  <div
                    className={`h-full rounded-[7px] bg-gradient-to-r ${palette.bar} transition-all duration-500 flex items-center justify-end pr-2`}
                    style={{ width: `${pct}%` }}
                  >
                    <span className="text-[11px] font-bold text-white drop-shadow-sm truncate">{bar.display}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {visual.footerNote && (
          <div className="pt-1 border-t border-[var(--border-subtle)] text-[12.5px] font-semibold text-[var(--text-secondary)] text-right">
            {visual.footerNote}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'balance') {
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <Scale className="w-4 h-4 text-[#007AFF]" />
          <span>{visual.caption}</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="rounded-[12px] bg-[var(--bg-card)] border-2 border-[#007AFF]/35 p-3 text-center">
            <div className="text-[11px] font-semibold text-[#007AFF] mb-1">天平左盘</div>
            <div className="text-[14px] font-bold text-[var(--text-primary)] break-words">{visual.leftText}</div>
          </div>
          <div className="w-9 h-9 rounded-full bg-[#007AFF] text-white font-black text-[18px] flex items-center justify-center shadow-sm">
            =
          </div>
          <div className="rounded-[12px] bg-[var(--bg-card)] border-2 border-[#FF9500]/40 p-3 text-center">
            <div className="text-[11px] font-semibold text-[#FF9500] mb-1">天平右盘</div>
            <div className="text-[14px] font-bold text-[var(--text-primary)] break-words">{visual.rightText}</div>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24] text-[12.5px] font-bold">
            👇 {visual.actionHint}
          </div>
          {visual.resultText && (
            <div className="w-full rounded-[12px] bg-[#34C759]/12 border border-[#34C759]/30 px-3.5 py-2 text-center text-[14px] font-bold text-[#15803D] dark:text-[#34D399]">
              {visual.resultText}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (visual.kind === 'geometry') {
    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>📐</span>
          <span>{visual.caption}</span>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3 flex justify-center">
          {visual.shape === 'rect' ? (
            <svg viewBox="0 0 360 175" className="w-full max-w-[340px] h-auto">
              <rect
                x="76"
                y="38"
                width="208"
                height="98"
                rx="6"
                fill="rgba(0,122,255,0.12)"
                stroke="#007AFF"
                strokeWidth="3"
              />
              <text x="180" y="25" textAnchor="middle" fill="#007AFF" fontSize="14" fontWeight="700">
                {visual.aLabel}
              </text>
              <text x="296" y="92" textAnchor="start" fill="#FF9500" fontSize="14" fontWeight="700">
                {visual.bLabel}
              </text>
              <text x="180" y="94" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700" opacity="0.85">
                面积 = 长 × 宽
              </text>
            </svg>
          ) : (
            <svg viewBox="0 0 360 190" className="w-full max-w-[340px] h-auto">
              <polygon
                points="74,152 286,152 74,34"
                fill="rgba(0,122,255,0.12)"
                stroke="#007AFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <polyline points="74,134 92,134 92,152" fill="none" stroke="#007AFF" strokeWidth="2.5" />
              {visual.hLabel && (
                <>
                  <line
                    x1="74"
                    y1="152"
                    x2="136"
                    y2="68"
                    stroke="#FA2D48"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                  <text x="122" y="122" fill="#FA2D48" fontSize="13" fontWeight="700">
                    {visual.hLabel}
                  </text>
                </>
              )}
              <text x="58" y="98" textAnchor="end" fill="#007AFF" fontSize="13.5" fontWeight="700">
                {visual.aLabel}
              </text>
              <text x="180" y="176" textAnchor="middle" fill="#FF9500" fontSize="13.5" fontWeight="700">
                {visual.bLabel}
              </text>
              {visual.cLabel && (
                <text x="206" y="80" textAnchor="start" fill="#34C759" fontSize="13.5" fontWeight="700">
                  {visual.cLabel}
                </text>
              )}
            </svg>
          )}
        </div>
        {visual.highlightFormula && (
          <div className="rounded-[12px] bg-[#007AFF]/10 border border-[#007AFF]/20 px-3 py-2 text-center text-[14px] font-bold text-[#007AFF]">
            {visual.highlightFormula}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'physics_forces') {
    const cx = 190;
    const cy = 114;
    const dirCounts: Record<string, number> = {};

    const getArrowGeom = (
      dir: 'up' | 'down' | 'left' | 'right' | 'up_right' | 'down_left',
      dupIdx: number
    ) => {
      const shift = dupIdx === 0 ? 0 : dupIdx % 2 === 1 ? 16 : -16;
      switch (dir) {
        case 'up':
          return { x1: cx + shift, y1: cy - 22, x2: cx + shift, y2: 34, lx: cx + shift, ly: 20, anchor: 'middle' as const };
        case 'down':
          return { x1: cx + shift, y1: cy + 22, x2: cx + shift, y2: 196, lx: cx + shift, ly: 215, anchor: 'middle' as const };
        case 'left':
          return { x1: cx - 44, y1: cy + shift, x2: 56, y2: cy + shift, lx: 84, ly: cy + shift - 12, anchor: 'middle' as const };
        case 'right':
          return { x1: cx + 44, y1: cy + shift, x2: 324, y2: cy + shift, lx: 296, ly: cy + shift - 12, anchor: 'middle' as const };
        case 'up_right':
          return { x1: cx + 32, y1: cy - 16, x2: 300, y2: 46, lx: 304, ly: 34, anchor: 'middle' as const };
        case 'down_left':
        default:
          return { x1: cx - 32, y1: cy + 16, x2: 80, y2: 178, lx: 76, ly: 196, anchor: 'middle' as const };
      }
    };

    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>🧲</span>
          <span>{visual.caption}</span>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2 flex justify-center">
          <svg viewBox="0 0 380 226" className="w-full max-w-[360px] h-auto">
            <defs>
              {Object.entries(FORCE_HEX).map(([key, hex]) => (
                <marker
                  key={key}
                  id={`arrow-${key}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={hex} />
                </marker>
              ))}
            </defs>

            {/* Scene Backdrop */}
            {visual.scene === 'flat' && (
              <g opacity="0.55">
                <line x1="42" y1="140" x2="338" y2="140" stroke="#64748B" strokeWidth="2.2" />
                {[60, 90, 120, 150, 180, 210, 240, 270, 300, 326].map((gx) => (
                  <line key={gx} x1={gx} y1="140" x2={gx - 10} y2="152" stroke="#94A3B8" strokeWidth="1.5" />
                ))}
              </g>
            )}
            {visual.scene === 'incline' && (
              <g opacity="0.65">
                <polygon
                  points="52,188 330,188 330,78"
                  fill="rgba(0,122,255,0.08)"
                  stroke="#64748B"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <text x="108" y="180" fill="#64748B" fontSize="11.5" fontWeight="600">
                  斜面 θ
                </text>
              </g>
            )}
            {visual.scene === 'buoyancy' && (
              <g>
                <rect x="64" y="92" width="252" height="106" rx="10" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" strokeWidth="1.8" />
                <path d="M 64 96 Q 96 86 128 96 T 192 96 T 256 96 T 316 96" fill="none" stroke="#0EA5E9" strokeWidth="2.2" />
                <text x="296" y="188" textAnchor="end" fill="#0284C7" fontSize="11" fontWeight="700">
                  液体
                </text>
              </g>
            )}

            {/* Center Study Object */}
            <rect
              x={cx - 44}
              y={cy - 22}
              width="88"
              height="44"
              rx="8"
              fill="rgba(0,122,255,0.14)"
              stroke="#007AFF"
              strokeWidth="2.4"
            />
            <circle cx={cx} cy={cy} r="3" fill="#007AFF" />
            <text x={cx} y={cy + 4} textAnchor="middle" fill="currentColor" fontSize="12.5" fontWeight="800">
              {visual.objectLabel}
            </text>

            {/* Force Vectors */}
            {visual.forces.map((f, idx) => {
              const dup = dirCounts[f.dir] || 0;
              dirCounts[f.dir] = dup + 1;
              const colorKey = f.color && FORCE_HEX[f.color] ? f.color : 'blue';
              const hex = FORCE_HEX[colorKey];
              const g = getArrowGeom(f.dir, dup);
              return (
                <g key={`${f.dir}-${idx}`}>
                  <line
                    x1={g.x1}
                    y1={g.y1}
                    x2={g.x2}
                    y2={g.y2}
                    stroke={hex}
                    strokeWidth="3"
                    strokeLinecap="round"
                    markerEnd={`url(#arrow-${colorKey})`}
                  />
                  <text x={g.lx} y={g.ly} textAnchor={g.anchor} fill={hex} fontSize="12.5" fontWeight="800">
                    {f.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {visual.summaryFormula && (
          <div className="rounded-[12px] bg-[#007AFF]/10 border border-[#007AFF]/20 px-3 py-2 text-center text-[13.5px] font-bold text-[#007AFF]">
            {visual.summaryFormula}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'physics_circuit') {
    const comps = visual.components.slice(0, 3);
    const isParallel = visual.topology === 'parallel' && comps.length >= 2;

    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>⚡</span>
          <span>{visual.caption}</span>
          <span className="ml-auto px-2 py-0.5 rounded-full bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24] text-[11px] font-bold">
            {isParallel ? '并联电路' : comps.length === 1 ? '单回路' : '串联电路'}
          </span>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 flex justify-center">
          <svg viewBox="0 0 380 215" className="w-full max-w-[360px] h-auto">
            {isParallel ? (
              <>
                {/* Parallel Busbars & Battery Bottom */}
                <line x1="68" y1="42" x2="68" y2="174" stroke="#334155" strokeWidth="2.6" />
                <line x1="312" y1="42" x2="312" y2="174" stroke="#334155" strokeWidth="2.6" />
                <line x1="68" y1="174" x2="176" y2="174" stroke="#334155" strokeWidth="2.6" />
                <line x1="204" y1="174" x2="312" y2="174" stroke="#334155" strokeWidth="2.6" />
                {/* Current Flow Indicator */}
                <text x="52" y="114" textAnchor="end" fill="#EF4444" fontSize="11.5" fontWeight="800">
                  ↑ I总
                </text>
                {comps.map((c, idx) => {
                  const y = comps.length === 2 ? (idx === 0 ? 52 : 114) : 42 + idx * 46;
                  return (
                    <g key={`${c.name}-${idx}`}>
                      <line x1="68" y1={y} x2="146" y2={y} stroke="#334155" strokeWidth="2.4" />
                      <line x1="234" y1={y} x2="312" y2={y} stroke="#334155" strokeWidth="2.4" />
                      <circle cx="68" cy={y} r="3.5" fill="#007AFF" />
                      <circle cx="312" cy={y} r="3.5" fill="#007AFF" />
                      <rect
                        x="146"
                        y={y - 14}
                        width="88"
                        height="28"
                        rx="5"
                        fill="rgba(0,122,255,0.12)"
                        stroke="#007AFF"
                        strokeWidth="2.4"
                      />
                      <text x="190" y={y + 4} textAnchor="middle" fill="#007AFF" fontSize="12.5" fontWeight="800">
                        {c.name} {c.value}
                      </text>
                      {c.extra && (
                        <text x="190" y={y - 19} textAnchor="middle" fill="#EA580C" fontSize="11" fontWeight="700">
                          {c.extra}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            ) : (
              <>
                {/* Series / Single Rectangular Loop */}
                <line x1="48" y1="68" x2="48" y2="168" stroke="#334155" strokeWidth="2.6" />
                <line x1="332" y1="68" x2="332" y2="168" stroke="#334155" strokeWidth="2.6" />
                <line x1="48" y1="168" x2="176" y2="168" stroke="#334155" strokeWidth="2.6" />
                <line x1="204" y1="168" x2="332" y2="168" stroke="#334155" strokeWidth="2.6" />
                <line x1="48" y1="68" x2="332" y2="68" stroke="#334155" strokeWidth="2.6" />
                <text x="36" y="122" textAnchor="end" fill="#EF4444" fontSize="11.5" fontWeight="800">
                  ↑ I
                </text>
                {comps.map((c, idx) => {
                  const totalSpan = 284;
                  const segW = totalSpan / comps.length;
                  const bx = 48 + segW * idx + (segW - 78) / 2;
                  return (
                    <g key={`${c.name}-${idx}`}>
                      <rect
                        x={bx}
                        y="52"
                        width="78"
                        height="32"
                        rx="6"
                        fill="var(--bg-card)"
                        stroke="#007AFF"
                        strokeWidth="2.6"
                      />
                      <text x={bx + 39} y="73" textAnchor="middle" fill="#007AFF" fontSize="13.5" fontWeight="800">
                        {c.name}
                      </text>
                      <text x={bx + 39} y="41" textAnchor="middle" fill="currentColor" fontSize="12.5" fontWeight="800">
                        {c.value}
                      </text>
                      {c.extra && (
                        <text x={bx + 39} y="104" textAnchor="middle" fill="#EA580C" fontSize="11.5" fontWeight="700">
                          {c.extra}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            )}

            {/* Textbook Battery Symbol on Bottom Wire */}
            <line x1="176" y1={isParallel ? 156 : 150} x2="176" y2={isParallel ? 192 : 186} stroke="#EF4444" strokeWidth="2.8" />
            <line x1="188" y1={isParallel ? 164 : 158} x2="188" y2={isParallel ? 184 : 178} stroke="#334155" strokeWidth="4.8" />
            <line x1="188" y1={isParallel ? 174 : 168} x2="204" y2={isParallel ? 174 : 168} stroke="#334155" strokeWidth="2.6" />
            <text x="166" y={isParallel ? 160 : 154} textAnchor="end" fill="#EF4444" fontSize="12" fontWeight="900">
              +
            </text>
            <text x="200" y={isParallel ? 160 : 154} textAnchor="start" fill="#475569" fontSize="13" fontWeight="900">
              −
            </text>
            <text x="190" y={isParallel ? 208 : 204} textAnchor="middle" fill="#EF4444" fontSize="13" fontWeight="800">
              {visual.voltageLabel}
            </text>
          </svg>
        </div>
        {visual.summaryFormula && (
          <div className="rounded-[12px] bg-[#007AFF]/10 border border-[#007AFF]/20 px-3 py-2 text-center text-[13.5px] font-bold text-[#007AFF]">
            {visual.summaryFormula}
          </div>
        )}
      </div>
    );
  }

  if (visual.kind === 'chem_equation') {
    const condParts = (visual.condition || '')
      .split(/[,，、/／|｜]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const condTop = condParts[0] || '';
    const condBottom = condParts.slice(1).join(' ') || '';

    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>🧪</span>
          <span className="min-w-0 truncate">{visual.caption}</span>
          <span className="ml-auto px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#15803D] dark:text-[#34D399] text-[11px] font-bold whitespace-nowrap shrink-0">
            课本规范配平
          </span>
        </div>

        {/* Authentic Chinese Textbook Chemical Equation Display */}
        <div className="rounded-[14px] bg-[var(--bg-card)] border-2 border-[#007AFF]/20 px-3 py-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-3">
          {visual.reactants.map((r, idx) => (
            <div key={`r-${r.formula}-${idx}`} className="inline-flex items-start gap-1.5">
              {idx > 0 && <span className="text-[17px] font-black text-[var(--text-muted)] mt-0.5">+</span>}
              <div className="flex flex-col items-center px-1">
                <div className="text-[18px] sm:text-[20px] font-extrabold tracking-wide text-[var(--text-primary)] whitespace-nowrap">
                  {r.coef && <span className="text-[#EF4444] mr-0.5">{r.coef}</span>}
                  <span>{renderChemFormulaText(r.formula)}</span>
                </div>
                {r.name && <span className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{r.name}</span>}
              </div>
            </div>
          ))}

          {/* Double Equal Sign with Condition Above / Below */}
          <div className="flex flex-col items-center justify-center px-2 min-w-[64px]">
            <span className="text-[11.5px] font-bold text-[#EA580C] leading-tight min-h-[15px] text-center whitespace-nowrap">
              {condTop}
            </span>
            <div className="w-full h-[6px] border-t-2 border-b-2 border-[var(--text-primary)] my-0.5" />
            <span className="text-[11px] font-bold text-[#007AFF] leading-tight min-h-[14px] text-center whitespace-nowrap">
              {condBottom}
            </span>
          </div>

          {visual.products.map((p, idx) => (
            <div key={`p-${p.formula}-${idx}`} className="inline-flex items-start gap-1.5">
              {idx > 0 && <span className="text-[17px] font-black text-[var(--text-muted)] mt-0.5">+</span>}
              <div className="flex flex-col items-center px-1">
                <div className="text-[18px] sm:text-[20px] font-extrabold tracking-wide text-[var(--text-primary)] inline-flex items-baseline whitespace-nowrap">
                  {p.coef && <span className="text-[#EF4444] mr-0.5">{p.coef}</span>}
                  <span>{renderChemFormulaText(p.formula)}</span>
                  {p.mark === '↑' && <span className="text-[#0EA5E9] font-black ml-0.5 text-[16px]">↑</span>}
                  {p.mark === '↓' && <span className="text-[#D97706] font-black ml-0.5 text-[16px]">↓</span>}
                </div>
                {p.name && <span className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{p.name}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* Atom Conservation & Mass Ratio Footer */}
        <div className="space-y-1.5">
          {visual.atomCheck && (
            <div className="rounded-[10px] bg-[#34C759]/12 border border-[#34C759]/25 px-3 py-2 text-[12.5px] font-bold text-[#15803D] dark:text-[#34D399]">
              ⚖️ {visual.atomCheck}
            </div>
          )}
          {visual.massRatioNote && (
            <div className="rounded-[10px] bg-[#007AFF]/10 border border-[#007AFF]/20 px-3 py-2 text-[12.5px] font-bold text-[#007AFF]">
              🧮 {visual.massRatioNote}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (visual.kind === 'guitar_chords') {
    const resolved = visual.chords.map((c) => {
      const normalized = c.name.replace(/和弦|大调|小调/g, '').trim();
      const match =
        ALL_CHORDS.find((ch) => ch.name.toLowerCase() === normalized.toLowerCase()) ||
        ALL_CHORDS.find((ch) => ch.name.toLowerCase().startsWith(normalized.toLowerCase()));
      return { raw: c, match };
    });

    return (
      <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
        <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <span>🎸</span>
          <span>{visual.caption}（点和弦听真琴原声）</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {resolved.map(({ raw, match }, idx) => (
            <div
              key={`${raw.name}-${idx}`}
              className="rounded-[14px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 flex flex-col items-center gap-1.5 text-center"
            >
              {match ? (
                <>
                  <ChordDiagram
                    name={match.name}
                    frets={match.frets}
                    fingers={match.fingers}
                    barre={match.barre}
                    size="sm"
                    interactive
                    showTitle
                  />
                  <button
                    type="button"
                    onClick={() => {
                      guitarSynth.unlock();
                      guitarSynth.strumChord(match.frets, { volume: 0.78 });
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[11px] font-bold inline-flex items-center gap-1 active:scale-95"
                  >
                    <Volume2 className="w-3 h-3" /> 听 {match.name}
                  </button>
                </>
              ) : (
                <div className="py-5 text-[18px] font-black text-[#007AFF]">{raw.name}</div>
              )}
              {raw.tip && <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">{raw.tip}</p>}
            </div>
          ))}
        </div>
        {visual.practiceTip && (
          <div className="rounded-[12px] bg-[#34C759]/10 px-3 py-2 text-[12.5px] font-semibold text-[#15803D] dark:text-[#34D399]">
            🎯 练习要点：{visual.practiceTip}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2.5">
      <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
        <span>🗺️</span>
        <span>{visual.caption}</span>
      </div>
      <div className="space-y-1.5">
        {visual.nodes.map((node, idx) => (
          <React.Fragment key={`${node.badge}-${idx}`}>
            <div
              className={`rounded-[12px] border px-3.5 py-2.5 flex items-center gap-2.5 ${
                FLOW_TONES[node.tone || 'blue'] || FLOW_TONES.blue
              }`}
            >
              <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/25 text-[11px] font-bold shrink-0">
                {node.badge}
              </span>
              <span className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">{node.text}</span>
            </div>
            {idx < visual.nodes.length - 1 && (
              <div className="flex justify-center text-[var(--text-muted)]">
                <ArrowDown className="w-4 h-4" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export const ClearTutorBoard: React.FC<ClearTutorBoardProps> = ({
  lesson,
  onAskSimpler,
  onRegenerate,
  busy = false,
}) => {
  const hasTheater = Boolean(lesson.htmlCode && lesson.htmlCode.length > 200);
  const hasGuide = Boolean(lesson.tutorGuide && lesson.tutorGuide.steps && lesson.tutorGuide.steps.length > 0);

  const [viewMode, setViewMode] = useState<'whiteboard' | 'theater'>(hasGuide ? 'whiteboard' : 'theater');
  const [stepByStep, setStepByStep] = useState(false);
  const [revealedCount, setRevealedCount] = useState(1);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    setViewMode(hasGuide ? 'whiteboard' : 'theater');
    setStepByStep(false);
    setRevealedCount(1);
    setShowHint(false);
    setShowAnswer(false);
  }, [lesson.id, lesson.title, hasGuide]);

  if (!hasGuide || viewMode === 'theater') {
    return (
      <div className="space-y-3">
        {hasGuide && hasTheater && (
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-full bg-[var(--bg-muted)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setViewMode('whiteboard')}
                className="px-3.5 py-1.5 rounded-full text-[12.5px] font-bold text-[var(--text-secondary)] inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5" /> 清晰分步板书
              </button>
              <button
                type="button"
                onClick={() => setViewMode('theater')}
                className="px-3.5 py-1.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm text-[12.5px] font-bold inline-flex items-center gap-1"
              >
                <Clapperboard className="w-3.5 h-3.5 text-[#FA2D48]" /> 动手互动动画
              </button>
            </div>
          </div>
        )}
        <InteractiveTheaterFrame lesson={lesson} onRegenerate={onRegenerate} regenerating={busy} />
      </div>
    );
  }

  const guide = lesson.tutorGuide!;
  const visibleSteps = stepByStep ? guide.steps.slice(0, revealedCount) : guide.steps;
  const hasMoreSteps = stepByStep && revealedCount < guide.steps.length;

  return (
    <div className="space-y-3.5">
      {/* Top Toolbar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-full bg-[#007AFF] text-white text-[11.5px] font-bold shrink-0">
              {lesson.subject}
            </span>
            {lesson.simplerVersion && (
              <span className="px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#15803D] dark:text-[#34D399] text-[11.5px] font-bold shrink-0">
                🧒 超级通俗版
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {hasTheater && (
              <button
                type="button"
                onClick={() => setViewMode('theater')}
                className="h-8 px-3 rounded-full bg-[#FA2D48]/12 text-[#FA2D48] text-[12px] font-bold inline-flex items-center gap-1 active:scale-95"
              >
                <Clapperboard className="w-3.5 h-3.5" /> 看互动动画
              </button>
            )}
            {onAskSimpler && (
              <button
                type="button"
                disabled={busy}
                onClick={onAskSimpler}
                className="h-8 px-3 rounded-full bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FBBF24] text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{busy ? '重新讲题中…' : '🧒 讲得再简单点'}</span>
              </button>
            )}
          </div>
        </div>
        <h2 className="text-[18px] sm:text-[20px] font-bold leading-snug text-[var(--text-primary)]">
          {lesson.title}
        </h2>
      </div>

      {/* SECTION 1: 审题划重点 */}
      <section className="ios-group p-4 space-y-3">
        <div className="text-[12.5px] font-bold text-[#007AFF] flex items-center gap-1.5">
          <Target className="w-4 h-4" />
          <span>一、先把题看懂（划出已知条件）</span>
        </div>

        <p className="text-[15px] leading-relaxed font-semibold text-[var(--text-primary)] bg-[var(--bg-muted)] rounded-[14px] px-3.5 py-3">
          {lesson.problemStatement}
        </p>

        {guide.givenItems.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {guide.givenItems.map((item, i) => (
              <div
                key={`${item.label}-${i}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007AFF]/10 border border-[#007AFF]/20 text-[13px]"
              >
                <span className="text-[var(--text-secondary)] font-medium">{item.label}：</span>
                <span className="font-bold text-[#007AFF]">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-[12px] bg-[#34C759]/10 border border-[#34C759]/25 px-3.5 py-2 text-[13.5px] font-bold text-[#15803D] dark:text-[#34D399]">
          🎯 这道题要我们求：{guide.targetGoal}
        </div>
      </section>

      {/* SECTION 2: 大白话思路 + 零重叠图解 */}
      <section className="ios-group p-4 space-y-3">
        <div className="text-[12.5px] font-bold text-[#D97706] dark:text-[#FBBF24] flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-[#FF9500]" />
          <span>二、老师一句话大白话讲透思路</span>
        </div>

        <div className="rounded-[14px] bg-[#FF9500]/10 border border-[#FF9500]/25 px-4 py-3 text-[15px] leading-relaxed font-semibold text-[var(--text-primary)]">
          💬 {guide.metaphor}
        </div>

        {guide.visual && <VisualDiagramCard visual={guide.visual} />}
      </section>

      {/* SECTION 3: 1-2-3-4 步白纸黑字板书 */}
      <section className="ios-group p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12.5px] font-bold text-[#007AFF] flex items-center gap-1.5">
            <ListChecks className="w-4 h-4" />
            <span>三、像黑板板书一样一步步算（共 {guide.steps.length} 步）</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !stepByStep;
              setStepByStep(next);
              if (next) setRevealedCount(1);
            }}
            className="px-3 py-1 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11.5px] font-semibold active:opacity-70"
          >
            {stepByStep ? '📖 全部展开看' : '👆 改成一步步带娃讲'}
          </button>
        </div>

        <div className="space-y-3">
          {visibleSteps.map((step, idx) => (
            <div
              key={step.stepNo || idx}
              className="rounded-[16px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#007AFF] text-white text-[13px] font-black flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{step.title}</h3>
              </div>

              {step.formula && (
                <div className="rounded-[12px] bg-[var(--bg-card)] border-l-4 border-[#007AFF] px-3.5 py-2.5 font-mono text-[16px] sm:text-[17px] font-extrabold text-[var(--text-primary)] tracking-tight overflow-x-auto">
                  {step.formula}
                </div>
              )}

              <p className="text-[14.5px] leading-relaxed text-[var(--text-primary)]">{step.plainExplain}</p>

              {step.why && (
                <div className="text-[12.5px] leading-snug text-[#0284C7] dark:text-[#38BDF8] bg-[#007AFF]/8 rounded-[10px] px-3 py-1.5 font-medium">
                  💡 为什么这样算：{step.why}
                </div>
              )}
            </div>
          ))}
        </div>

        {hasMoreSteps && (
          <button
            type="button"
            onClick={() => setRevealedCount((c) => Math.min(guide.steps.length, c + 1))}
            className="w-full py-3 rounded-full bg-[#007AFF] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1 shadow-sm active:scale-[0.98]"
          >
            <span>👉 看下一步（第 {revealedCount + 1} 步）</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </section>

      {/* SECTION 4: 最终结论 + 当场验算 + 避坑红灯 + 口诀 */}
      {(!stepByStep || !hasMoreSteps) && (
        <section className="ios-group p-4 space-y-2.5">
          <div className="rounded-[14px] bg-[#34C759]/12 border border-[#34C759]/30 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#15803D] dark:text-[#34D399]">
              <CheckCircle2 className="w-4 h-4" />
              <span>最终答案</span>
            </div>
            <div className="text-[17px] font-black text-[var(--text-primary)]">{lesson.finalAnswer}</div>
            {guide.verifyCheck && (
              <div className="text-[13px] leading-relaxed text-[#15803D] dark:text-[#34D399] pt-1 border-t border-[#34C759]/20">
                ✅ 验算核对：{guide.verifyCheck}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {guide.commonPitfall && (
              <div className="rounded-[12px] bg-[#FF3B30]/8 border border-[#FF3B30]/20 px-3.5 py-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF3B30] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-snug text-[var(--text-primary)]">
                  <span className="font-bold text-[#DC2626] dark:text-[#FB7185]">避坑提醒：</span>
                  {guide.commonPitfall}
                </div>
              </div>
            )}

            {lesson.memoryTip && (
              <div className="rounded-[12px] bg-[#007AFF]/8 border border-[#007AFF]/20 px-3.5 py-2.5 flex items-start gap-2">
                <Bookmark className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-snug text-[var(--text-primary)]">
                  <span className="font-bold text-[#007AFF]">秒记口诀：</span>
                  {lesson.memoryTip}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION 5: 举一反三互动小测 */}
      {lesson.quickCheck && (
        <section className="ios-group p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
              <HelpCircle className="w-4 h-4 text-[#007AFF]" />
              <span>举一反三 · 让孩子自己试试</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!showAnswer && lesson.quickCheck.hint && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="h-7 px-2.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11.5px] font-semibold"
                >
                  {showHint ? '收起提示' : '看提示'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAnswer((v) => !v)}
                className="h-7 px-3 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[11.5px] font-bold inline-flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                {showAnswer ? '盖上答案' : '掀开答案'}
              </button>
            </div>
          </div>

          <p className="text-[14.5px] leading-relaxed font-semibold text-[var(--text-primary)]">
            {lesson.quickCheck.question}
          </p>

          {showHint && !showAnswer && lesson.quickCheck.hint && (
            <div className="rounded-[10px] bg-[#FF9500]/10 px-3 py-2 text-[13px] text-[#C96B00] dark:text-[#FBBF24]">
              💡 提示：{lesson.quickCheck.hint}
            </div>
          )}

          {showAnswer && (
            <div className="rounded-[12px] bg-[#34C759]/12 border border-[#34C759]/25 px-3.5 py-2.5 text-[13.5px] font-bold text-[#15803D] dark:text-[#34D399]">
              ✅ 参考答案：{lesson.quickCheck.answer}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
