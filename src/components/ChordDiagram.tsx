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
  const numFrets = Math.max(4, Math.min(5, maxFret - startFret + 1));

  const baseDims =
    size === 'sm'
      ? { padL: startFret > 1 ? 26 : 18, padR: 16, padT: 24, padB: 16, sw: 16, fh: 21, r: 6.5, font: 9 }
      : size === 'lg'
        ? { padL: startFret > 1 ? 42 : 34, padR: 28, padT: 40, padB: 24, sw: 33, fh: 42, r: 12.5, font: 12.5 }
        : { padL: startFret > 1 ? 32 : 24, padR: 22, padT: 30, padB: 20, sw: 24, fh: 31, r: 9.2, font: 10.5 };

  const gridW = baseDims.sw * 5;
  const gridH = baseDims.fh * numFrets;
  const svgW = baseDims.padL + gridW + baseDims.padR;
  const svgH = baseDims.padT + gridH + baseDims.padB;

  const handlePlay = () => {
    if (!interactive) return;
    guitarSynth.unlock();
    guitarSynth.strumChord(frets, { capo, voice });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handlePlay();
    }
  };

  // Detect barre span if barre fret is in view
  const barreRow =
    barre && barre >= startFret && barre < startFret + numFrets ? barre - startFret : -1;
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
      onKeyDown={handleKeyDown}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `试听 ${name || '和弦'} 原声` : undefined}
      className={`inline-flex flex-col items-center select-none rounded-[10px] ${
        interactive ? 'cursor-pointer group' : ''
      }`}
      title={interactive ? '点击试听和弦原声' : undefined}
    >
      {showTitle && name && (
        <div className="mb-1 flex items-center gap-1.5">
          <span className="font-bold tracking-tight text-[var(--text-primary)] text-base">
            {name}
          </span>
          {interactive && (
            <Volume2 className="w-3.5 h-3.5 text-[var(--accent)] opacity-70 group-hover:opacity-100 transition-opacity" />
          )}
        </div>
      )}
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="overflow-visible"
      >
        {/* Nut or Base Fret Number */}
        {startFret === 1 ? (
          <rect
            x={baseDims.padL - 2}
            y={baseDims.padT - 3}
            width={gridW + 4}
            height={4.5}
            rx={2.2}
            fill="var(--text-primary)"
          />
        ) : (
          <text
            x={baseDims.padL - 6}
            y={baseDims.padT + baseDims.fh * 0.62}
            textAnchor="end"
            fontSize={baseDims.font}
            fontWeight={700}
            fill="var(--accent)"
            className="font-readout"
          >
            {startFret}fr
          </text>
        )}

        {/* Horizontal Fret Wires */}
        {Array.from({ length: numFrets + 1 }).map((_, row) => (
          <line
            key={`f-${row}`}
            x1={baseDims.padL}
            y1={baseDims.padT + row * baseDims.fh}
            x2={baseDims.padL + gridW}
            y2={baseDims.padT + row * baseDims.fh}
            strokeWidth={row === 0 ? 1.4 : 1.1}
            stroke="var(--ios-separator)"
          />
        ))}

        {/* 6 Vertical Strings (graduated thickness 6E → 1e) */}
        {Array.from({ length: 6 }).map((_, sIdx) => {
          const x = baseDims.padL + sIdx * baseDims.sw;
          const status = stringStatus?.[sIdx];
          const isHL =
            highlightString === sIdx ||
            (highlightStrings ? highlightStrings.includes(sIdx) : false);
          const strokeColor =
            status === 'pass'
              ? 'var(--color-ok)'
              : status === 'buzz'
                ? 'var(--color-warn)'
                : status === 'mute'
                  ? 'var(--accent)'
                  : status === 'listening' || isHL
                    ? 'var(--accent)'
                    : 'var(--text-muted)';
          return (
            <line
              key={`s-${sIdx}`}
              x1={x}
              y1={baseDims.padT}
              x2={x}
              y2={baseDims.padT + gridH}
              stroke={strokeColor}
              strokeWidth={isHL || status === 'listening' ? 3 : 2.2 - sIdx * 0.24}
              opacity={status || isHL ? 1 : 0.65}
            />
          );
        })}

        {/* Open ○ and Muted × Markers */}
        {frets.map((f, sIdx) => {
          const x = baseDims.padL + sIdx * baseDims.sw;
          const y = baseDims.padT - 11;
          if (f < 0) {
            return (
              <text
                key={`m-${sIdx}`}
                x={x}
                y={y + 3}
                textAnchor="middle"
                fontSize={baseDims.font + 1}
                fontWeight={700}
                fill="var(--text-muted)"
              >
                ×
              </text>
            );
          }
          if (f === 0) {
            const st = stringStatus?.[sIdx];
            const strokeCol =
              st === 'pass'
                ? 'var(--color-ok)'
                : st === 'mute'
                  ? 'var(--accent)'
                  : st === 'buzz'
                    ? 'var(--color-warn)'
                    : st === 'listening'
                      ? 'var(--accent)'
                      : stringStatus
                        ? 'var(--text-muted)'
                        : 'var(--color-ok)';
            return (
              <circle
                key={`o-${sIdx}`}
                cx={x}
                cy={y - 1}
                r={baseDims.r * 0.54}
                fill="none"
                stroke={strokeCol}
                strokeWidth={st === 'listening' ? 2.4 : 1.8}
              />
            );
          }
          return null;
        })}

        {/* Barre Capsule */}
        {barreRow >= 0 && barreStartIdx >= 0 && barreEndIdx > barreStartIdx && (
          <rect
            x={baseDims.padL + barreStartIdx * baseDims.sw - baseDims.r}
            y={baseDims.padT + (barreRow + 0.5) * baseDims.fh - baseDims.r * 0.85}
            width={(barreEndIdx - barreStartIdx) * baseDims.sw + baseDims.r * 2}
            height={baseDims.r * 1.7}
            rx={baseDims.r * 0.85}
            fill={FINGER_COLORS[1].hex}
            opacity={0.92}
          />
        )}

        {/* Fretted Finger Dots (center-anchored scaling prevents dot detachment) */}
        {frets.map((f, sIdx) => {
          if (f <= 0) return null;
          const row = f - startFret;
          if (row < 0 || row >= numFrets) return null;
          const x = baseDims.padL + sIdx * baseDims.sw;
          const y = baseDims.padT + (row + 0.5) * baseDims.fh;
          const fingerNum = fingers[sIdx] ?? 0;
          const color =
            fingerNum > 0 ? FINGER_COLORS[fingerNum]?.hex ?? '#E5253E' : '#E5253E';
          return (
            <g
              key={`d-${sIdx}`}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              className="transition-transform duration-150 group-hover:scale-105"
            >
              <circle cx={x} cy={y} r={baseDims.r} fill={color} />
              {fingerNum > 0 && (
                <text
                  x={x}
                  y={y + baseDims.font * 0.36}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={baseDims.font}
                  fontWeight={800}
                  className="font-readout"
                >
                  {fingerNum}
                </text>
              )}
            </g>
          );
        })}

        {/* String Numbers Bottom Labels */}
        {['6', '5', '4', '3', '2', '1'].map((lbl, sIdx) => (
          <text
            key={`lbl-${sIdx}`}
            x={baseDims.padL + sIdx * baseDims.sw}
            y={baseDims.padT + gridH + (size === 'sm' ? 12 : 16)}
            textAnchor="middle"
            fontSize={baseDims.font - 0.5}
            fontWeight={600}
            fill="var(--text-muted)"
            className="font-readout"
          >
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
};
