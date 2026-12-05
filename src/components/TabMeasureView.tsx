import React from 'react';
import { findChordByName } from '../data/chords';
import { FINGER_COLORS } from '../data/musicTheory';
import { guitarSynth } from '../audio/guitarSynth';

interface TabMeasureViewProps {
  chordName: string;
  beats?: number;
  activeBeat?: number; // 0..beats-1
  playing?: boolean;
  capo?: number;
  compact?: boolean;
}

/**
 * Clean 6-String Guitar TAB SVG Renderer:
 * Displays top-to-bottom strings 1e → 6E with arpeggio/strum beat order,
 * exact fret numbers, V4.5 finger color badges, and live beat highlight cursor.
 */
export const TabMeasureView: React.FC<TabMeasureViewProps> = ({
  chordName,
  beats = 4,
  activeBeat = 0,
  playing = false,
  capo = 0,
  compact = false,
}) => {
  const chord = findChordByName(chordName);
  // Build musical arpeggio sequence for the measure from real chord frets:
  // Beat 0: Bass root string; Beats 1..n-1: upper strings 3G -> 2B -> 1e -> 2B
  const bassIdx = chord.frets.findIndex((f) => f >= 0);
  const safeBass = bassIdx >= 0 ? bassIdx : 0;

  const beatStrings: number[] =
    beats === 3
      ? [safeBass, 3, 5] // 3/4 waltz p - m - a
      : [safeBass, 3, 4, 5]; // 4/4 p - i - m - a

  const w = compact ? 290 : 380;
  const h = compact ? 132 : 162;
  const padL = 36;
  const padR = 20;
  const padT = 22;
  const lineGap = compact ? 17 : 22;
  const colW = (w - padL - padR) / beats;

  // TAB lines from top (string 1e = index 5) to bottom (string 6E = index 0)
  const tabOrder = [5, 4, 3, 2, 1, 0];
  const labels = ['e', 'B', 'G', 'D', 'A', 'E'];

  return (
    <div className="w-full flex flex-col items-center select-none">
      <svg width="100%" viewBox={`0 0 ${w} ${h}`} className="max-w-[420px] overflow-visible">
        {/* TAB Clef Vertical Label */}
        <text x="12" y={padT + lineGap * 1.1} fontSize="11" fontWeight="900" className="fill-[var(--accent)]">T</text>
        <text x="12" y={padT + lineGap * 2.7} fontSize="11" fontWeight="900" className="fill-[var(--accent)]">A</text>
        <text x="12" y={padT + lineGap * 4.3} fontSize="11" fontWeight="900" className="fill-[var(--accent)]">B</text>

        {/* Active Beat Highlight Column */}
        {Array.from({ length: beats }).map((_, b) => {
          const x = padL + b * colW;
          const isCur = playing && activeBeat === b;
          return (
            <rect
              key={`col-${b}`}
              x={x + 4}
              y={padT - 10}
              width={colW - 8}
              height={lineGap * 5 + 20}
              rx={10}
              fill={isCur ? 'rgba(255, 45, 85, 0.14)' : 'transparent'}
              stroke={isCur ? '#FF2D55' : 'transparent'}
              strokeWidth={1.5}
            />
          );
        })}

        {/* 6 Horizontal Strings */}
        {tabOrder.map((sIdx, row) => {
          const y = padT + row * lineGap;
          return (
            <g key={`str-${sIdx}`}>
              <text
                x="28"
                y={y + 4}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                className="fill-slate-400"
              >
                {labels[row]}
              </text>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                strokeWidth={1 + row * 0.22}
                className="stroke-slate-300 dark:stroke-slate-600"
              />
            </g>
          );
        })}

        {/* Vertical Barlines */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + lineGap * 5} strokeWidth="2.2" className="stroke-slate-500" />
        <line x1={w - padR} y1={padT} x2={w - padR} y2={padT + lineGap * 5} strokeWidth="2.2" className="stroke-slate-500" />

        {/* Beat 0: Full Chord Stack Preview (subtle) + Arpeggio Notes across beats */}
        {beatStrings.map((targetSIdx, bIdx) => {
          let sIdx = targetSIdx;
          if (chord.frets[sIdx] < 0) {
            const fallback = chord.frets.findIndex((f) => f >= 0);
            sIdx = fallback >= 0 ? fallback : 0;
          }
          const fret = Math.max(0, chord.frets[sIdx]);
          const finger = chord.fingers[sIdx] ?? 0;
          const row = tabOrder.indexOf(sIdx);
          const cx = padL + (bIdx + 0.5) * colW;
          const cy = padT + row * lineGap;
          const isCur = playing && activeBeat === bIdx;
          const color = isCur
            ? '#FF2D55'
            : finger > 0
              ? FINGER_COLORS[finger]?.hex ?? '#06B6D4'
              : '#10B981';

          return (
            <g
              key={`note-${bIdx}`}
              onClick={() => guitarSynth.playStringFret(sIdx, fret + capo, { volume: 0.65 })}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cy} r={compact ? 9 : 11} fill={color} />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize={compact ? '10' : '11.5'}
                fontWeight="900"
              >
                {fret}
              </text>
              {/* Beat Number & Right-Hand P/i/m/a Hint Below */}
              <text
                x={cx}
                y={padT + lineGap * 5 + 16}
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                className={isCur ? 'fill-[var(--accent)]' : 'fill-slate-400'}
              >
                {bIdx === 0 ? 'P' : bIdx === 1 ? 'i' : bIdx === 2 ? 'm' : 'a'} · {bIdx + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
