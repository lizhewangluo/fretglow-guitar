import React, { useEffect, useMemo, useRef } from 'react';
import { StickyNote } from 'lucide-react';
import { nameToPc } from '../data/musicTheory';
import type { BackingStyle } from '../audio/guitarSynth';

export interface BandMeasureItem {
  bar: number;
  chord: string;
  sectionIdx: number;
  sectionName?: string;
}

interface BandInstrumentScoreViewProps {
  mode: 'bass' | 'drums';
  measures: BandMeasureItem[];
  activeMeasureIdx: number;
  activeBeat: number; // 0..beatsPerBar-1
  beatsPerBar: number;
  style: BackingStyle;
  playing: boolean;
  measureNotes?: Record<number, string>;
  onSelectMeasure: (idx: number) => void;
  onEditNote?: (idx: number) => void;
  t: (zh: string, en: string) => string;
}

// 4-string Standard Bass open-string MIDI pitches (top line G -> bottom line E):
// Line 0 = G2 (43), Line 1 = D2 (38), Line 2 = A1 (33), Line 3 = E1 (28)
const BASS_STRINGS = [
  { label: 'G', midi: 43 },
  { label: 'D', midi: 38 },
  { label: 'A', midi: 33 },
  { label: 'E', midi: 28 },
] as const;

interface BassStep {
  beat: number;
  stringIdx: number; // 0=G..3=E
  fret: number;
  role: 'R' | '5' | '8' | 'P';
}

function midiToBassPos(midi: number): { stringIdx: number; fret: number } {
  let target = midi;
  while (target < 28) target += 12;
  while (target > 52) target -= 12;

  let best = { stringIdx: 3, fret: Math.max(0, target - 28), score: 999 };
  BASS_STRINGS.forEach((s, idx) => {
    const f = target - s.midi;
    if (f >= 0 && f <= 12) {
      // Prefer lower comfortable frets 0..7 on E/A/D strings for punchy bass tone
      const score = f + (idx === 0 ? 1.5 : 0);
      if (score < best.score) {
        best = { stringIdx: idx, fret: f, score };
      }
    }
  });
  return { stringIdx: best.stringIdx, fret: best.fret };
}

function chordRootMidiForBass(chord: string): { root: number; isMinor: boolean } {
  const [mainPart, slashBass] = chord.split('/');
  const m = mainPart.match(/^([A-G][#b]?)(.*)$/);
  const rootName = slashBass && /^[A-G][#b]?$/.test(slashBass.trim())
    ? slashBass.trim()
    : m
      ? m[1]
      : 'C';
  const suf = m ? m[2] : '';
  const pc = nameToPc(rootName);
  // Map true bass note (honoring slash chords like G/B, C/E, D/F#!) into E1 (28) .. Eb2 (39)
  let midi = 24 + pc;
  if (midi < 28) midi += 12;
  const isMinor = suf.startsWith('m') && !suf.startsWith('maj');
  return { root: midi, isMinor };
}

function buildBassBarSteps(
  chord: string,
  nextChord: string | undefined,
  beatsPerBar: number,
  style: BackingStyle
): BassStep[] {
  const { root, isMinor } = chordRootMidiForBass(chord);
  const fifth = root + 7 <= 47 ? root + 7 : root - 5;
  const octave = root + 12 <= 50 ? root + 12 : root;
  const third = root + (isMinor ? 3 : 4);

  if (beatsPerBar === 3) {
    return [
      { beat: 0, ...midiToBassPos(root), role: 'R' },
      { beat: 1, ...midiToBassPos(fifth), role: '5' },
      { beat: 2, ...midiToBassPos(octave), role: '8' },
    ];
  }

  if (style === 'rock') {
    return [
      { beat: 0, ...midiToBassPos(root), role: 'R' },
      { beat: 1, ...midiToBassPos(root), role: 'R' },
      { beat: 2, ...midiToBassPos(fifth), role: '5' },
      { beat: 3, ...midiToBassPos(root), role: 'R' },
    ];
  }

  if (style === 'jazz' || style === 'blues') {
    const nextRoot = nextChord ? chordRootMidiForBass(nextChord).root : root;
    const approach = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
    return [
      { beat: 0, ...midiToBassPos(root), role: 'R' },
      { beat: 1, ...midiToBassPos(third), role: 'P' },
      { beat: 2, ...midiToBassPos(fifth), role: '5' },
      { beat: 3, ...midiToBassPos(approach), role: 'P' },
    ];
  }

  // Classic Pop / Folk groove: Root (beat 1) + 5th (beat 3) + gentle octave pickup (beat 4)
  return [
    { beat: 0, ...midiToBassPos(root), role: 'R' },
    { beat: 2, ...midiToBassPos(fifth), role: '5' },
    { beat: 3, ...midiToBassPos(octave), role: '8' },
  ];
}

interface DrumHit {
  subIdx: number; // 0..(beatsPerBar*2 - 1) 8th-note grid
  crash?: boolean;
  hihat?: 'x' | 'o';
  snare?: boolean;
  kick?: boolean;
}

function buildDrumBarHits(beatsPerBar: number, style: BackingStyle, isSectionStart: boolean): DrumHit[] {
  const subs = beatsPerBar * 2;
  const out: DrumHit[] = [];
  for (let i = 0; i < subs; i++) {
    const hit: DrumHit = { subIdx: i };
    if (i === 0 && isSectionStart) {
      hit.crash = true;
    } else if (style === 'jazz') {
      if (i % 2 === 0 || i === 3 || i === 7) hit.hihat = i === 3 ? 'o' : 'x';
    } else {
      hit.hihat = 'x';
    }

    if (beatsPerBar === 4) {
      if (i === 0 || i === 4) hit.kick = true;
      if (style === 'rock' && i === 5) hit.kick = true;
      if (i === 2 || i === 6) hit.snare = true;
    } else {
      if (i === 0) hit.kick = true;
      if (i === 2 || i === 4) hit.snare = true;
    }
    out.push(hit);
  }
  return out;
}

export const BandInstrumentScoreView: React.FC<BandInstrumentScoreViewProps> = ({
  mode,
  measures,
  activeMeasureIdx,
  activeBeat,
  beatsPerBar,
  style,
  playing,
  measureNotes,
  onSelectMeasure,
  onEditNote,
  t,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const card = activeCardRef.current;
    const container = scrollRef.current;
    if (!card || !container) return;
    const targetLeft = card.offsetLeft - container.clientWidth * 0.25;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: playing ? 'smooth' : 'auto' });
  }, [activeMeasureIdx, playing]);

  const barsWithData = useMemo(() => {
    return measures.map((m, idx) => {
      const prevSec = idx > 0 ? measures[idx - 1].sectionIdx : -1;
      const isSectionStart = idx === 0 || m.sectionIdx !== prevSec;
      const nextChord = measures[idx + 1]?.chord;
      return {
        ...m,
        idx,
        isSectionStart,
        bassSteps: mode === 'bass' ? buildBassBarSteps(m.chord, nextChord, beatsPerBar, style) : [],
        drumHits: mode === 'drums' ? buildDrumBarHits(beatsPerBar, style, isSectionStart) : [],
      };
    });
  }, [measures, mode, beatsPerBar, style]);

  return (
    <div
      data-testid={mode === 'bass' ? 'band-score-bass' : 'band-score-drums'}
      className="ios-group p-3 space-y-2"
    >
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black text-white ${
              mode === 'bass' ? 'bg-sky-500' : 'bg-amber-500'
            }`}
          >
            {mode === 'bass' ? t('贝斯四线谱 · GDAE', 'Bass 4-String TAB') : t('架子鼓总谱 · 8分节奏', 'Drum Groove Notation')}
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {mode === 'bass'
              ? t('同步根音/五度/八度推演 · 点击小节跳转', 'Auto Root/5th/8ve Bassline · Tap bar to jump')
              : t('× 踩镲 · ◎ 吊镲 · ● 军鼓 · ◆ 底鼓', '× Hi-Hat · ◎ Crash · ● Snare · ◆ Kick')}
          </span>
        </div>
        <span className="text-[11px] font-readout font-bold text-[var(--accent)]">
          #{activeMeasureIdx + 1} / {measures.length} · {beatsPerBar}/4
        </span>
      </div>

      {/* Horizontal Scrolling Linear Band Score */}
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto pb-1.5 snap-x"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {barsWithData.map((bar) => {
          const isActive = bar.idx === activeMeasureIdx;
          const noteText = measureNotes?.[bar.idx];
          const playheadPct = isActive ? ((activeBeat + 0.5) / beatsPerBar) * 100 : -1;

          return (
            <div
              key={`${bar.idx}-${bar.chord}`}
              ref={isActive ? activeCardRef : undefined}
              onClick={() => onSelectMeasure(bar.idx)}
              className={`relative shrink-0 w-[184px] rounded-[12px] p-2.5 border cursor-pointer snap-start transition ${
                isActive
                  ? mode === 'bass'
                    ? 'bg-sky-500/10 border-sky-500 shadow-sm'
                    : 'bg-amber-500/10 border-amber-500 shadow-sm'
                  : 'bg-[var(--bg-soft)] border-[var(--border-subtle)] hover:border-[var(--accent)]/40'
              }`}
            >
              {/* Top Bar Header: Measure #, Chord Badge, Section tag, Annotation Icon */}
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] font-readout font-bold text-[var(--text-muted)]">
                    {bar.idx + 1}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11.5px] font-black font-readout leading-none ${
                      isActive ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {bar.chord}
                  </span>
                  {bar.isSectionStart && bar.sectionName && (
                    <span className="text-[9.5px] font-bold text-[var(--text-muted)] truncate">
                      {bar.sectionName}
                    </span>
                  )}
                </div>
                {onEditNote && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditNote(bar.idx);
                    }}
                    title={noteText || t('添加小节批注', 'Add measure note')}
                    className={`w-5 h-5 rounded inline-flex items-center justify-center transition ${
                      noteText
                        ? 'bg-amber-500 text-white'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-card)]'
                    }`}
                  >
                    <StickyNote className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Staff Canvas */}
              <div className="relative h-[86px] select-none">
                {/* Real-time Moving Playhead */}
                {isActive && (
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[var(--accent)] z-20 transition-all duration-100"
                    style={{ left: `${14 + playheadPct * 0.84}%` }}
                  />
                )}

                {mode === 'bass' ? (
                  <div className="relative h-full">
                    {BASS_STRINGS.map((st, sIdx) => {
                      const topPct = 14 + sIdx * 24;
                      return (
                        <div
                          key={st.label}
                          style={{ top: `${topPct}%` }}
                          className="absolute inset-x-0 flex items-center"
                        >
                          <span className="w-4 text-[10px] font-black font-readout text-[var(--text-muted)]">
                            {st.label}
                          </span>
                          <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
                        </div>
                      );
                    })}
                    {bar.bassSteps.map((step, k) => {
                      const leftPct = 18 + ((step.beat + 0.5) / beatsPerBar) * 78;
                      const topPct = 14 + step.stringIdx * 24;
                      const isHitNow = isActive && activeBeat === step.beat;
                      return (
                        <span
                          key={k}
                          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 w-[19px] h-[19px] rounded-full text-[10.5px] font-black font-readout inline-flex items-center justify-center z-10 transition ${
                            isHitNow
                              ? 'bg-[var(--accent)] text-white scale-115 shadow-md ring-2 ring-white'
                              : step.role === 'R'
                                ? 'bg-sky-500 text-white'
                                : 'bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900'
                          }`}
                        >
                          {step.fret}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="relative h-full">
                    {[
                      { id: 'H', label: '踩', top: 14 },
                      { id: 'S', label: '军', top: 44 },
                      { id: 'K', label: '底', top: 76 },
                    ].map((row) => (
                      <div
                        key={row.id}
                        style={{ top: `${row.top}%` }}
                        className="absolute inset-x-0 flex items-center"
                      >
                        <span className="w-4 text-[9.5px] font-bold text-[var(--text-muted)]">
                          {row.label}
                        </span>
                        <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
                      </div>
                    ))}
                    {bar.drumHits.map((hit) => {
                      const leftPct = 16 + ((hit.subIdx + 0.5) / (beatsPerBar * 2)) * 82;
                      const isBeatNow = isActive && Math.floor(hit.subIdx / 2) === activeBeat;
                      return (
                        <React.Fragment key={hit.subIdx}>
                          {(hit.crash || hit.hihat) && (
                            <span
                              style={{ left: `${leftPct}%`, top: '14%' }}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 text-[11px] font-black z-10 ${
                                hit.crash
                                  ? 'text-amber-500 scale-110'
                                  : isBeatNow
                                    ? 'text-[var(--accent)]'
                                    : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {hit.crash ? '◎' : hit.hihat === 'o' ? '○' : '×'}
                            </span>
                          )}
                          {hit.snare && (
                            <span
                              style={{ left: `${leftPct}%`, top: '44%' }}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[12px] h-[12px] rounded-full z-10 ${
                                isBeatNow ? 'bg-[var(--accent)] scale-125' : 'bg-amber-500'
                              }`}
                            />
                          )}
                          {hit.kick && (
                            <span
                              style={{ left: `${leftPct}%`, top: '76%' }}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[11px] h-[11px] rotate-45 rounded-[2px] z-10 ${
                                isBeatNow ? 'bg-[var(--accent)] scale-125' : 'bg-sky-500'
                              }`}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Optional Measure Annotation Banner */}
              {noteText && (
                <div className="mt-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold truncate">
                  📝 {noteText}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
