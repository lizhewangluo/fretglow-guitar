import React from 'react';
import { Volume2 } from 'lucide-react';
import { FINGER_COLORS } from '../data/musicTheory';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';

interface ChordDiagramProps {
  name?: string;
  frets: readonly number[]; // 6E..1e, -1 muted
  fingers?: readonly number[]; // 0..4
  barre?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  highlightString?: number; // 0..5 for checkup/live highlight
  highlightStrings?: readonly number[]; // multi-string pinch/pluck highlight
  stringStatus?: ('idle' | 'listening' | 'pass' | 'buzz' | 'mute')[];
  capo?: number;
  voice?: GuitarVoice;
  showTitle?: boolean;
}

export const ChordDiagram: React.FC<ChordDiagramProps> = ({
  name,
  frets,
  fingers = [0, 0, 0, 0, 0, 0],
  barre,
  size = 'md',
  interactive = true,
  highlightString,
  highlightStrings,
  stringStatus,
  capo = 0,
  voice,
  showTitle = false,
}) => {
  const positiveFrets = frets.filter((f) => f > 0);
  const maxFret = positiveFrets.length ? Math.max(...positiveFrets) : 3;
  const minFret = positiveFrets.length ? Math.min(...positiveFrets) : 1;
  const startFret = maxFret <= 4 ? 1 : minFret;
  const numFrets = 4;

  const dims =
    size === 'sm'
      ? { w: 120, h: 138, padL: 20, padT: 26, sw: 16, fh: 22, r: 6.5, font: 9 }
      : size === 'lg'
        ? { w: 236, h: 256, padL: 36, padT: 42, sw: 33, fh: 44, r: 13, font: 13 }
        : { w: 170, h: 188, padL: 26, padT: 32, sw: 24, fh: 32, r: 9.5, font: 11 };

  const gridW = dims.sw * 5;
  const gridH = dims.fh * numFrets;

  const handlePlay = () => {
    if (!interactive) return;
    guitarSynth.unlock();
    guitarSynth.strumChord(frets, { capo, voice });
  };

  // Detect barre span if barre fret is in view
  const barreRow = barre && barre >= startFret && barre < startFret + numFrets ? barre - startFret : -1;
  let barreStartIdx = -1;
  let barreEndIdx = -1;
  if (barreRow >= 0 && barre) {
    frets.forEach((f, idx) => {
      if (f === barre && fingers[idx] === 1) {
        if (barreStartIdx === -1) barreStartIdx = idx;
        barreEndIdx = idx;
      }
    });
  }

  return (
    <div
      onClick={handlePlay}
      className={`inline-flex flex-col items-center select-none ${interactive ? 'cursor-pointer group' : ''}`}
      title={interactive ? '点击试听和弦原声' : undefined}
    >
      {showTitle && name && (
        <div className="mb-1 flex items-center gap-1.5">
          <span className="font-bold tracking-tight text-[var(--text-primary)] text-base">{name}</span>
          {interactive && (
            <Volume2 className="w-3.5 h-3.5 text-[var(--accent)] opacity-70 group-hover:opacity-100 transition-opacity" />
          )}
        </div>
      )}
      <svg width={dims.w} height={dims.h} viewBox={`0 0 ${dims.w} ${dims.h}`} className="overflow-visible">
        {/* Nut or Base Fret Number */}
        {startFret === 1 ? (
          <rect
            x={dims.padL - 2}
            y={dims.padT - 3}
            width={gridW + 4}
            height={5}
            rx={2.5}
            className="fill-slate-800 dark:fill-slate-100"
          />
        ) : (
          <text
            x={dims.padL - 8}
            y={dims.padT + dims.fh * 0.65}
            textAnchor="end"
            fontSize={dims.font}
            fontWeight={700}
            className="fill-[var(--accent)]"
          >
            {startFret}fr
          </text>
        )}

        {/* Horizontal Fret Lines */}
        {Array.from({ length: numFrets + 1 }).map((_, row) => (
          <line
            key={`f-${row}`}
            x1={dims.padL}
            y1={dims.padT + row * dims.fh}
            x2={dims.padL + gridW}
            y2={dims.padT + row * dims.fh}
            strokeWidth={row === 0 ? 1.5 : 1.2}
            className="stroke-slate-300 dark:stroke-slate-600"
          />
        ))}

        {/* 6 Vertical Strings (thicker low 6E → thinner high 1e) */}
        {Array.from({ length: 6 }).map((_, sIdx) => {
          const x = dims.padL + sIdx * dims.sw;
          const status = stringStatus?.[sIdx];
          const isHL =
            highlightString === sIdx ||
            (highlightStrings ? highlightStrings.includes(sIdx) : false);
          const strokeColor =
            status === 'pass'
              ? '#10B981'
              : status === 'buzz'
                ? '#F59E0B'
                : status === 'mute'
                  ? '#EF4444'
                  : isHL
                    ? '#FF2D55'
                    : undefined;
          return (
            <line
              key={`s-${sIdx}`}
              x1={x}
              y1={dims.padT}
              x2={x}
              y2={dims.padT + gridH}
              stroke={strokeColor}
              strokeWidth={isHL || status === 'listening' ? 3.2 : 2.3 - sIdx * 0.24}
              className={strokeColor ? '' : 'stroke-slate-400 dark:stroke-slate-500'}
            />
          );
        })}

        {/* Open ○ and Muted × Markers */}
        {frets.map((f, sIdx) => {
          const x = dims.padL + sIdx * dims.sw;
          const y = dims.padT - 12;
          if (f < 0) {
            return (
              <text
                key={`m-${sIdx}`}
                x={x}
                y={y + 3}
                textAnchor="middle"
                fontSize={dims.font + 1}
                fontWeight={700}
                className="fill-slate-400 dark:fill-slate-500"
              >
                ×
              </text>
            );
          }
          if (f === 0) {
            const st = stringStatus?.[sIdx];
            const strokeCol = st === 'pass' ? '#10B981' : st === 'mute' ? '#EF4444' : st === 'buzz' ? '#F59E0B' : undefined;
            return (
              <circle
                key={`o-${sIdx}`}
                cx={x}
                cy={y - 1}
                r={dims.r * 0.56}
                fill="none"
                stroke={strokeCol}
                strokeWidth={2}
                className={strokeCol ? '' : 'stroke-emerald-500 dark:stroke-emerald-400'}
              />
            );
          }
          return null;
        })}

        {/* Barre Capsule (V4.5 Cyan Index #06B6D4) */}
        {barreRow >= 0 && barreStartIdx >= 0 && barreEndIdx > barreStartIdx && (
          <rect
            x={dims.padL + barreStartIdx * dims.sw - dims.r}
            y={dims.padT + (barreRow + 0.5) * dims.fh - dims.r * 0.85}
            width={(barreEndIdx - barreStartIdx) * dims.sw + dims.r * 2}
            height={dims.r * 1.7}
            rx={dims.r * 0.85}
            fill={FINGER_COLORS[1].hex}
            opacity={0.9}
          />
        )}

        {/* Fretted Finger Dots with V4.5 Permanent 4-Finger Color Code */}
        {frets.map((f, sIdx) => {
          if (f <= 0) return null;
          const row = f - startFret;
          if (row < 0 || row >= numFrets) return null;
          const x = dims.padL + sIdx * dims.sw;
          const y = dims.padT + (row + 0.5) * dims.fh;
          const fingerNum = fingers[sIdx] ?? 0;
          const color = fingerNum > 0 ? FINGER_COLORS[fingerNum]?.hex ?? '#FF2D55' : '#FF2D55';
          return (
            <g key={`d-${sIdx}`}>
              <circle cx={x} cy={y} r={dims.r} fill={color} className="transition-transform group-hover:scale-105" />
              {fingerNum > 0 && (
                <text
                  x={x}
                  y={y + dims.font * 0.35}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={dims.font}
                  fontWeight={800}
                >
                  {fingerNum}
                </text>
              )}
            </g>
          );
        })}

        {/* String Numbers Bottom Subtle Labels */}
        {['6', '5', '4', '3', '2', '1'].map((lbl, sIdx) => (
          <text
            key={`lbl-${sIdx}`}
            x={dims.padL + sIdx * dims.sw}
            y={dims.padT + gridH + (size === 'sm' ? 12 : 16)}
            textAnchor="middle"
            fontSize={dims.font - 1}
            fontWeight={600}
            className="fill-slate-400 dark:fill-slate-500"
          >
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
};
