import React, { useEffect, useMemo, useRef } from 'react';
import { StickyNote } from 'lucide-react';
import type { BackingStyle, BandScoreTrackId } from '../audio/guitarSynth';
import type { SectionPlayStyle, SongItem } from '../data/songs';
import type { TabNoteEvent } from '../data/curriculumTypes';
import { findChordByName } from '../data/chords';
import { nameToPc } from '../data/musicTheory';
import {
  chordToArabicDegree,
  transposeChordForKey,
  type ChartNotationMode,
} from '../utils/musicDegree';

export interface BandengFlatMeasure {
  bar: number;
  chord: string;
  roman: string;
  jianpu: string;
  beats: number;
  lyric?: string;
  sectionIdx: number;
  sectionId: string;
  sectionName: string;
  playStyle: SectionPlayStyle;
}

/**
 * Derive crisp Bandeng-style short section codes:
 * In (前奏) · A (主歌1) · B (预副歌) · C (副歌1) · Br (间奏/桥段) · A1 · B1 · C1 · C2 · Out (尾奏)
 */
export function buildBandengSectionCodes(sections: SongItem['sections']): string[] {
  let verseCount = 0;
  let preCount = 0;
  let chorusCount = 0;
  let bridgeCount = 0;

  return sections.map((sec, idx) => {
    const raw = `${sec.id} ${sec.nameZh} ${sec.nameEn}`.toLowerCase();
    if (raw.includes('intro') || raw.includes('前奏')) return 'In';
    if (raw.includes('outro') || raw.includes('尾奏') || raw.includes('结尾')) return 'Out';
    if (raw.includes('bridge') || raw.includes('interlude') || raw.includes('间奏') || raw.includes('桥段') || raw.includes('solo')) {
      bridgeCount += 1;
      return bridgeCount === 1 ? 'Br' : `Br${bridgeCount}`;
    }
    if (raw.includes('pre') || raw.includes('预副') || raw.includes('过渡') || raw.includes('导歌')) {
      preCount += 1;
      return preCount === 1 ? 'B' : `B${preCount - 1}`;
    }
    if (raw.includes('chorus') || raw.includes('副歌') || raw.includes('高潮')) {
      chorusCount += 1;
      return chorusCount === 1 ? 'C' : `C${chorusCount - 1}`;
    }
    if (raw.includes('verse') || raw.includes('主歌') || idx === 0) {
      verseCount += 1;
      return verseCount === 1 ? 'A' : `A${verseCount - 1}`;
    }
    const fallback = ['A', 'B', 'C', 'D', 'E', 'F'];
    return fallback[idx % fallback.length] + (idx >= 6 ? String(Math.floor(idx / 6)) : '');
  });
}

export const BANDENG_TRACK_DISPLAY: Record<
  BandScoreTrackId,
  { zh: string; en: string; scoreLabelZh: string; scoreLabelEn: string }
> = {
  melody: { zh: '主旋律', en: 'Melody', scoreLabelZh: '简谱总谱', scoreLabelEn: 'Melody Jianpu' },
  guitar1: { zh: '电吉他1', en: 'E.Guitar', scoreLabelZh: '主音 / 分解六线谱', scoreLabelEn: 'Lead / Arp TAB' },
  guitar2: { zh: '电吉他2', en: 'E.Guitar', scoreLabelZh: '节奏 / 扫弦和弦谱', scoreLabelEn: 'Rhythm Strum Chart' },
  drums: { zh: '架子鼓', en: 'Drums', scoreLabelZh: '架子鼓五线节奏谱', scoreLabelEn: 'Drum Notation' },
  bass: { zh: '贝斯', en: 'Bass', scoreLabelZh: '贝斯四线谱 (GDAE)', scoreLabelEn: 'Bass 4-Line TAB' },
  keys: { zh: '钢琴', en: 'Piano', scoreLabelZh: '钢琴和弦键盘谱', scoreLabelEn: 'Piano Chord Keys' },
};

// 4-string Bass open MIDI (top line G2=43 .. bottom line E1=28)
const BASS_STRINGS = [
  { label: 'G', midi: 43 },
  { label: 'D', midi: 38 },
  { label: 'A', midi: 33 },
  { label: 'E', midi: 28 },
] as const;

function midiToBassPos(midi: number): { stringIdx: number; fret: number } {
  let target = midi;
  while (target < 28) target += 12;
  while (target > 52) target -= 12;
  let best = { stringIdx: 3, fret: Math.max(0, target - 28), score: 999 };
  BASS_STRINGS.forEach((s, idx) => {
    const f = target - s.midi;
    if (f >= 0 && f <= 12) {
      const score = f + (idx === 0 ? 1.5 : 0);
      if (score < best.score) best = { stringIdx: idx, fret: f, score };
    }
  });
  return { stringIdx: best.stringIdx, fret: best.fret };
}

function chordRootForBass(chord: string): { root: number; isMinor: boolean } {
  const [mainPart, slashBass] = chord.split('/');
  const m = mainPart.match(/^([A-G][#b]?)(.*)$/);
  const rootName =
    slashBass && /^[A-G][#b]?$/.test(slashBass.trim())
      ? slashBass.trim()
      : m
        ? m[1]
        : 'C';
  const suf = m ? m[2] : '';
  const pc = nameToPc(rootName);
  let midi = 24 + pc;
  if (midi < 28) midi += 12;
  const isMinor = suf.startsWith('m') && !suf.startsWith('maj');
  return { root: midi, isMinor };
}

function getBassStepsForBar(
  chord: string,
  nextChord: string | undefined,
  beats: number,
  style: BackingStyle
): Array<{ beat: number; stringIdx: number; fret: number; isRoot: boolean }> {
  const { root, isMinor } = chordRootForBass(chord);
  const fifth = root + 7 <= 47 ? root + 7 : root - 5;
  const octave = root + 12 <= 50 ? root + 12 : root;
  const third = root + (isMinor ? 3 : 4);

  if (beats === 3) {
    return [
      { beat: 0, ...midiToBassPos(root), isRoot: true },
      { beat: 1, ...midiToBassPos(fifth), isRoot: false },
      { beat: 2, ...midiToBassPos(octave), isRoot: false },
    ];
  }
  if (style === 'rock') {
    return [
      { beat: 0, ...midiToBassPos(root), isRoot: true },
      { beat: 1, ...midiToBassPos(root), isRoot: true },
      { beat: 2, ...midiToBassPos(fifth), isRoot: false },
      { beat: 3, ...midiToBassPos(root), isRoot: true },
    ];
  }
  if (style === 'jazz' || style === 'blues') {
    const nextRoot = nextChord ? chordRootForBass(nextChord).root : root;
    const approach = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
    return [
      { beat: 0, ...midiToBassPos(root), isRoot: true },
      { beat: 1, ...midiToBassPos(third), isRoot: false },
      { beat: 2, ...midiToBassPos(fifth), isRoot: false },
      { beat: 3, ...midiToBassPos(approach), isRoot: false },
    ];
  }
  return [
    { beat: 0, ...midiToBassPos(root), isRoot: true },
    { beat: 2, ...midiToBassPos(fifth), isRoot: false },
    { beat: 3, ...midiToBassPos(octave), isRoot: false },
  ];
}

function getDrumHitsForBar(beats: number, style: BackingStyle, isSectionStart: boolean) {
  const subs = beats * 2;
  const out: Array<{ subIdx: number; crash?: boolean; hat?: 'x' | 'o'; snare?: boolean; kick?: boolean }> = [];
  for (let i = 0; i < subs; i++) {
    const hit: { subIdx: number; crash?: boolean; hat?: 'x' | 'o'; snare?: boolean; kick?: boolean } = { subIdx: i };
    if (i === 0 && isSectionStart) hit.crash = true;
    else if (style === 'jazz') {
      if (i % 2 === 0 || i === 3 || i === 7) hit.hat = i === 3 ? 'o' : 'x';
    } else {
      hit.hat = 'x';
    }
    if (beats === 4) {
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

const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function getPianoChordPcs(chord: string): { pcs: Set<number>; toneLabels: string[] } {
  const [mainPart] = chord.split('/');
  const m = mainPart.match(/^([A-G][#b]?)(.*)$/);
  const rootName = m ? m[1] : 'C';
  const suf = m ? m[2] : '';
  const rootPc = nameToPc(rootName);
  const isMinor = suf.startsWith('m') && !suf.startsWith('maj');
  const isSus2 = suf.includes('sus2');
  const isSus4 = suf.includes('sus4');
  const third = isSus2 ? 2 : isSus4 ? 5 : isMinor ? 3 : 4;
  const intervals = [0, third, 7];
  if (suf.includes('maj7')) intervals.push(11);
  else if (suf.includes('7')) intervals.push(10);
  else if (suf.includes('add9')) intervals.push(2);
  const pcs = new Set<number>(intervals.map((iv) => (rootPc + iv) % 12));
  const toneLabels = intervals.slice(0, 4).map((iv) => NOTE_NAMES_SHARP[(rootPc + iv) % 12]);
  return { pcs, toneLabels };
}

/** Format chord/degree label cleanly: renders `57` -> `5⁷`, `4maj7` -> `4maj7` with crisp superscript */
function renderFormattedChord(raw: string): React.ReactNode {
  const degMatch = raw.match(/^([#b]?[1-7]m?)(maj7|m7b5|sus4|sus2|add9|7)(.*)$/);
  if (degMatch) {
    return (
      <>
        <span>{degMatch[1]}</span>
        <sup className="text-[0.72em] font-bold ml-[0.5px]">{degMatch[2]}</sup>
        {degMatch[3] && <span>{degMatch[3]}</span>}
      </>
    );
  }
  return raw;
}

/** Parse Jianpu token (including Unicode combining dots \u0323 / \u0307, `.`, `'`, `·`) with pixel-centered octave dots */
function renderJianpuToken(tok: string): React.ReactNode {
  const cleaned = tok.normalize('NFD').trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') {
    return <span className="inline-flex items-center justify-center leading-none">-</span>;
  }
  const hasLow = cleaned.includes('\u0323') || cleaned.includes('.');
  const hasHigh = cleaned.includes('\u0307') || cleaned.includes("'") || cleaned.includes('·');
  const stripped = cleaned.replace(/[\u0323\u0307.'·]/g, '');
  const m = stripped.match(/^([#b]?)([0-7])$/);
  if (!m) {
    return <span className="inline-flex items-center justify-center leading-none">{stripped || cleaned}</span>;
  }
  const [, acc, digit] = m;
  return (
    <span className="relative inline-flex flex-col items-center justify-center leading-none px-[1px]">
      {hasHigh && (
        <span
          aria-hidden="true"
          className="absolute -top-[6px] left-1/2 -translate-x-1/2 w-[3.5px] h-[3.5px] rounded-full bg-current"
        />
      )}
      <span className="inline-flex items-start leading-none">
        {acc && <span className="text-[0.65em] font-bold -mr-[1px] -mt-[1px]">{acc}</span>}
        <span>{digit}</span>
      </span>
      {hasLow && (
        <span
          aria-hidden="true"
          className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-[3.5px] h-[3.5px] rounded-full bg-current"
        />
      )}
    </span>
  );
}

/** Compact narrow-cell lyric/solfège line so 4-column mobile cells never show broken `(...` or `——...` */
function formatCompactBarLyric(raw: string, expandedDensity: boolean): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('（') || trimmed.startsWith('(')) return '';
  if (expandedDensity) return trimmed;
  const noParen = trimmed
    .replace(/[（(][^）)]*[）)]?/g, '')
    .replace(/—+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^(Do|Re|Mi|Fa|Sol|La|Si)(\s+(Do|Re|Mi|Fa|Sol|La|Si))*$/i.test(noParen)) {
    const parts = noParen.split(' ');
    return parts.slice(0, 4).join(' ');
  }
  return noParen;
}

function getStrumTokens(playStyle: SectionPlayStyle, style: BackingStyle, beats: number): string[] {
  if (beats === 3) return ['↓', '↓', '↓↑'];
  if (style === 'rock' || playStyle === 'strum-rock') return ['↓>', '↓×', '↓>', '↓↑'];
  if (playStyle === 'strum-pop') return ['↓', '↓↑', '×', '↓↑'];
  if (playStyle === 'strum-jazz' || style === 'jazz') return ['↓', '×', '↑', '↓'];
  if (playStyle.startsWith('arp-')) return ['↓', '—', '↓↑', '↑'];
  return ['↓', '↓↑', '—', '↑↓'];
}

export function isInstrumentalRestSection(sectionId: string, sectionName: string, lyric?: string): boolean {
  const s = `${sectionId} ${sectionName}`.toLowerCase();
  if (s.includes('intro') || s.includes('前奏') || s.includes('interlude') || s.includes('间奏') || s.includes('outro') || s.includes('尾奏')) {
    return true;
  }
  if (lyric && (lyric.startsWith('（') || lyric.startsWith('('))) {
    return true;
  }
  return false;
}

interface BandengTrackScoreSheetProps {
  song: SongItem;
  flatMeasures: BandengFlatMeasure[];
  tabEvents: TabNoteEvent[];
  sectionCodes: string[];
  scoreTrack: BandScoreTrackId;
  activeMeasureIdx: number;
  activeBeat: number;
  playing: boolean;
  playKey: string;
  keyShift: number;
  notationMode: ChartNotationMode;
  backingStyle: BackingStyle;
  showLyrics: boolean;
  expandedDensity: boolean;
  hideHeaderTrackBadge?: boolean;
  lyricsBySection: Record<string, string[]>;
  measureNotes: Record<number, string>;
  onSelectMeasure: (idx: number) => void;
  onEditNote: (idx: number) => void;
  t: (zh: string, en: string) => string;
}

export const BandengTrackScoreSheet: React.FC<BandengTrackScoreSheetProps> = ({
  song,
  flatMeasures,
  tabEvents,
  sectionCodes,
  scoreTrack,
  activeMeasureIdx,
  activeBeat,
  playing,
  playKey,
  keyShift,
  notationMode,
  backingStyle,
  showLyrics,
  expandedDensity,
  hideHeaderTrackBadge = false,
  lyricsBySection,
  measureNotes,
  onSelectMeasure,
  onEditNote,
  t,
}) => {
  const activeRowRef = useRef<HTMLDivElement | null>(null);

  // Group TAB events by flat measure index for fast Guitar 1 rendering
  const tabEventsByMeasure = useMemo(() => {
    const map = new Map<number, TabNoteEvent[]>();
    for (const ev of tabEvents) {
      const mIdx = ev.measureIndex ?? 0;
      const list = map.get(mIdx);
      if (list) list.push(ev);
      else map.set(mIdx, [ev]);
    }
    return map;
  }, [tabEvents]);

  // Build 4-bar system rows grouped by song section (Bandeng sheet paper layout!)
  const systemRows = useMemo(() => {
    const rows: Array<{
      rowKey: string;
      sectionIdx: number;
      sectionCode: string;
      isFirstRowOfSection: boolean;
      startBar: number;
      bars: Array<{
        m: BandengFlatMeasure;
        globalIdx: number;
        barInSectionIdx: number;
        liveChord: string;
        degree: string;
        lyric: string;
        isRest: boolean;
      }>;
    }> = [];

    let globalCursor = 0;
    song.sections.forEach((sec, sIdx) => {
      const secLyrics = lyricsBySection[sec.id] ?? [];
      const secCode = sectionCodes[sIdx] ?? 'A';
      const secBars = sec.measures.map((_, localIdx) => {
        const gIdx = globalCursor++;
        const fm = flatMeasures[gIdx];
        const liveChord = transposeChordForKey(fm.chord, keyShift, playKey);
        const degree = chordToArabicDegree(fm.chord, song.key).degree;
        const lyric = secLyrics[localIdx] ?? fm.lyric ?? '';
        const isRest = isInstrumentalRestSection(sec.id, sec.nameZh, lyric);
        return {
          m: fm,
          globalIdx: gIdx,
          barInSectionIdx: localIdx,
          liveChord,
          degree,
          lyric,
          isRest,
        };
      });

      const perRow = expandedDensity ? 2 : 4;
      for (let i = 0; i < secBars.length; i += perRow) {
        const slice = secBars.slice(i, i + perRow);
        rows.push({
          rowKey: `${sec.id}-${i}`,
          sectionIdx: sIdx,
          sectionCode: secCode,
          isFirstRowOfSection: i === 0,
          startBar: slice[0]?.m.bar ?? 1,
          bars: slice,
        });
      }
    });
    return rows;
  }, [song, flatMeasures, lyricsBySection, sectionCodes, keyShift, playKey, expandedDensity]);

  // Smoothly keep the active 4-bar system row visible inside the white sheet area
  useEffect(() => {
    if (!activeRowRef.current) return;
    activeRowRef.current.scrollIntoView({
      behavior: playing ? 'smooth' : 'auto',
      block: 'center',
    });
  }, [activeMeasureIdx, playing, scoreTrack]);

  return (
    <div
      data-testid="bandeng-score-sheet"
      data-score-track={scoreTrack}
      className="w-full bg-white text-[#18181B] select-none"
    >
      {/* Subtle Active Track Paper Header Strip */}
      <div className="px-3.5 py-2 border-b border-[#EFEFF2] flex items-center justify-between gap-2 bg-[#FAFAFC]">
        <div className="flex items-center gap-2 min-w-0">
          {!hideHeaderTrackBadge && (
            <span className="px-1.5 py-0.5 rounded-[5px] bg-[#F5A623] text-[#18181B] text-[10.5px] font-black shrink-0">
              {BANDENG_TRACK_DISPLAY[scoreTrack].zh}
            </span>
          )}
          <span className="text-[11.5px] font-semibold text-[#52525B] truncate">
            {t(
              BANDENG_TRACK_DISPLAY[scoreTrack].scoreLabelZh,
              BANDENG_TRACK_DISPLAY[scoreTrack].scoreLabelEn
            )}
          </span>
          <span className="text-[10.5px] font-readout text-[#A1A1AA] shrink-0">
            {song.timeSig} · 1={playKey}
          </span>
        </div>
        <span className="text-[11px] font-readout font-bold text-[#FA2D48] shrink-0">
          m.{flatMeasures[activeMeasureIdx]?.bar ?? 1}/{flatMeasures.length}
        </span>
      </div>

      {/* 4-Bar-Per-Row Clean White Studio Sheet */}
      <div className="divide-y divide-[#ECEEF2] pb-6">
        {systemRows.map((row) => {
          const rowHasActive = row.bars.some((b) => b.globalIdx === activeMeasureIdx);
          return (
            <div
              key={row.rowKey}
              ref={rowHasActive ? activeRowRef : undefined}
              className="flex items-stretch px-1.5 sm:px-3 py-2"
            >
              {/* Left Margin Green Section Pill (Exact Bandeng Signature!) */}
              <div className="w-7 sm:w-8 shrink-0 flex flex-col items-center pt-1 pr-1">
                {row.isFirstRowOfSection ? (
                  <span
                    data-testid={`sheet-sec-badge-${row.sectionCode}`}
                    className="min-w-[20px] h-[20px] px-1 rounded-[5px] bg-[#34C759] text-white text-[10.5px] font-extrabold inline-flex items-center justify-center leading-none shadow-2xs"
                  >
                    {row.sectionCode}
                  </span>
                ) : (
                  <span className="text-[10px] font-readout font-semibold text-[#A1A1AA]">
                    {row.startBar}
                  </span>
                )}
              </div>

              {/* 4-Column (or Expanded 2-Column) Measure Row */}
              <div
                className={`flex-1 min-w-0 grid ${
                  expandedDensity ? 'grid-cols-2' : 'grid-cols-4'
                } border-l border-[#D4D4D8]`}
              >
                {row.bars.map((item) => {
                  const isActive = item.globalIdx === activeMeasureIdx;
                  const noteText = measureNotes[item.globalIdx];
                  const beats = item.m.beats || 4;
                  const chordDisplay =
                    notationMode === 'degree'
                      ? item.degree
                      : notationMode === 'dual'
                        ? `${item.liveChord}(${item.degree})`
                        : item.liveChord;

                  return (
                    <div
                      key={item.globalIdx}
                      data-testid={`score-measure-${item.globalIdx}`}
                      onClick={() => onSelectMeasure(item.globalIdx)}
                      className={`relative border-r border-[#D4D4D8] px-1 sm:px-2 py-1.5 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#FCE4EC]/75'
                          : 'bg-white hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {/* Moving Beat Sweep Column Highlight inside the Active Measure */}
                      {isActive && (
                        <div
                          className="pointer-events-none absolute top-0 bottom-0 bg-[#FA2D48]/10 transition-all duration-100"
                          style={{
                            left: `${(Math.min(activeBeat, beats - 1) / beats) * 100}%`,
                            width: `${100 / beats}%`,
                          }}
                        />
                      )}

                      {/* Top Chord + Bar Note Micro-Header */}
                      <div className="relative z-10 flex items-center justify-between gap-0.5 mb-1 min-h-[16px]">
                        <span
                          className={`text-[11px] sm:text-[12px] font-extrabold font-readout leading-none truncate ${
                            isActive ? 'text-[#E11D48]' : 'text-[#27272A]'
                          }`}
                        >
                          {scoreTrack === 'melody' && item.isRest ? '' : renderFormattedChord(chordDisplay)}
                        </span>
                        {(noteText || isActive) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditNote(item.globalIdx);
                            }}
                            title={noteText || t('添加小节批注', 'Add measure note')}
                            className={`w-4 h-4 rounded inline-flex items-center justify-center shrink-0 transition ${
                              noteText
                                ? 'bg-[#F5A623] text-white'
                                : 'text-[#A1A1AA] hover:text-[#52525B]'
                            }`}
                          >
                            <StickyNote className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>

                      {/* TRACK 1: MELODY (Bandeng Numbered Jianpu — centered octave dots + crisp compact lyrics!) */}
                      {scoreTrack === 'melody' && (() => {
                        const cleanLyric = formatCompactBarLyric(item.lyric, expandedDensity);
                        return (
                          <div className="relative z-10 min-h-[62px] flex flex-col justify-between">
                            {item.isRest ? (
                              <div className="flex-1 flex items-end justify-center pb-1">
                                <span
                                  className={`text-[20px] sm:text-[22px] font-bold font-readout tracking-widest ${
                                    isActive ? 'text-[#18181B]' : 'text-[#27272A]'
                                  }`}
                                >
                                  0
                                </span>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center justify-around pt-1.5 pb-2 px-0.5">
                                  {(item.m.jianpu || '1 3 5 3')
                                    .trim()
                                    .split(/\s+/)
                                    .slice(0, beats)
                                    .map((tok, bIdx) => {
                                      const hitNow = isActive && activeBeat === bIdx;
                                      return (
                                        <span
                                          key={bIdx}
                                          className={`text-[14.5px] sm:text-[16.5px] font-bold font-readout leading-none transition ${
                                            hitNow
                                              ? 'text-[#FA2D48] scale-110'
                                              : 'text-[#18181B]'
                                          }`}
                                        >
                                          {renderJianpuToken(tok)}
                                        </span>
                                      );
                                    })}
                                </div>
                                {showLyrics && cleanLyric && (
                                  <div className="text-[9.5px] sm:text-[10.5px] tracking-tight text-[#52525B] truncate text-center leading-tight pt-0.5">
                                    {cleanLyric}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}

                      {/* TRACK 2: E.GUITAR 1 (Lead / Arpeggio 6-Line TAB with clean edge inset!) */}
                      {scoreTrack === 'guitar1' && (() => {
                        const mEvents = tabEventsByMeasure.get(item.globalIdx) ?? [];
                        const showSlice = mEvents.slice(0, 6);
                        return (
                          <div className="relative z-10 h-[66px] my-0.5 mx-1">
                            {[0, 1, 2, 3, 4, 5].map((lineIdx) => (
                              <div
                                key={lineIdx}
                                style={{ top: `${10 + lineIdx * 16}%` }}
                                className="absolute inset-x-0 h-[1px] bg-[#D4D4D8]"
                              />
                            ))}
                            {showSlice.map((ev, eIdx) => {
                              const leftPct = 8 + ((eIdx + 0.5) / Math.max(1, showSlice.length)) * 84;
                              const isBeatHit =
                                isActive &&
                                Math.floor((eIdx / Math.max(1, showSlice.length)) * beats) === activeBeat;
                              return (
                                <React.Fragment key={eIdx}>
                                  {ev.notes.slice(0, 3).map((n, nIdx) => {
                                    const lineIdx = Math.max(0, Math.min(5, 5 - n.s));
                                    return (
                                      <span
                                        key={nIdx}
                                        style={{
                                          left: `${leftPct}%`,
                                          top: `${10 + lineIdx * 16}%`,
                                        }}
                                        className={`absolute -translate-x-1/2 -translate-y-1/2 px-[3px] rounded text-[9.5px] sm:text-[10.5px] font-black font-readout leading-none ${
                                          isBeatHit
                                            ? 'bg-[#FA2D48] text-white scale-110'
                                            : 'bg-white text-[#18181B]'
                                        }`}
                                      >
                                        {n.muted ? 'X' : n.f}
                                      </span>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {/* TRACK 3: E.GUITAR 2 (Rhythm Chord Strum / Power-Chord Groove Chart) */}
                      {scoreTrack === 'guitar2' && (() => {
                        const tokens = getStrumTokens(item.m.playStyle, backingStyle, beats);
                        const ch = findChordByName(item.liveChord);
                        const voicingCode = ch.frets.map((f) => (f < 0 ? 'x' : String(f))).join('');
                        return (
                          <div className="relative z-10 min-h-[62px] flex flex-col justify-between py-0.5">
                            <div className="text-[9.5px] font-readout text-[#71717A] tracking-tight">
                              {voicingCode}
                            </div>
                            <div className="flex items-center justify-around py-1">
                              {tokens.map((tok, tIdx) => {
                                const hitNow = isActive && activeBeat === tIdx;
                                return (
                                  <span
                                    key={tIdx}
                                    className={`text-[13px] sm:text-[15px] font-black font-readout leading-none transition ${
                                      hitNow
                                        ? 'text-[#FA2D48] scale-125'
                                        : tok.includes('×')
                                          ? 'text-[#71717A]'
                                          : 'text-[#18181B]'
                                    }`}
                                  >
                                    {tok}
                                  </span>
                                );
                              })}
                            </div>
                            <div className="h-[2px] w-full bg-[#E4E4E7] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#F5A623] transition-all duration-100"
                                style={{ width: isActive ? `${((activeBeat + 1) / beats) * 100}%` : '0%' }}
                              />
                            </div>
                          </div>
                        );
                      })()}

                      {/* TRACK 4: DRUMS (8th-Note Percussion Grid inside 4-Bar White Chart) */}
                      {scoreTrack === 'drums' && (() => {
                        const prevFm = item.globalIdx > 0 ? flatMeasures[item.globalIdx - 1] : null;
                        const isSecStart = item.globalIdx === 0 || !prevFm || prevFm.sectionIdx !== item.m.sectionIdx;
                        const hits = getDrumHitsForBar(beats, backingStyle, isSecStart);
                        return (
                          <div className="relative z-10 h-[62px] my-0.5">
                            {[18, 50, 82].map((topPct) => (
                              <div
                                key={topPct}
                                style={{ top: `${topPct}%` }}
                                className="absolute inset-x-0 h-[1px] bg-[#E4E4E7]"
                              />
                            ))}
                            {hits.map((h) => {
                              const leftPct = ((h.subIdx + 0.5) / hits.length) * 100;
                              const beatNow = isActive && Math.floor(h.subIdx / 2) === activeBeat;
                              return (
                                <React.Fragment key={h.subIdx}>
                                  {(h.crash || h.hat) && (
                                    <span
                                      style={{ left: `${leftPct}%`, top: '18%' }}
                                      className={`absolute -translate-x-1/2 -translate-y-1/2 text-[9px] font-black leading-none ${
                                        h.crash
                                          ? 'text-[#F5A623]'
                                          : beatNow
                                            ? 'text-[#FA2D48]'
                                            : 'text-[#52525B]'
                                      }`}
                                    >
                                      {h.crash ? '◎' : h.hat === 'o' ? '○' : '×'}
                                    </span>
                                  )}
                                  {h.snare && (
                                    <span
                                      style={{ left: `${leftPct}%`, top: '50%' }}
                                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full ${
                                        beatNow ? 'bg-[#FA2D48] scale-125' : 'bg-[#18181B]'
                                      }`}
                                    />
                                  )}
                                  {h.kick && (
                                    <span
                                      style={{ left: `${leftPct}%`, top: '82%' }}
                                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rotate-45 rounded-[1px] ${
                                        beatNow ? 'bg-[#FA2D48] scale-125' : 'bg-[#0284C7]'
                                      }`}
                                    />
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {/* TRACK 5: BASS (4-String GDAE Bass TAB honoring Slash Chords!) */}
                      {scoreTrack === 'bass' && (() => {
                        const nextChordRaw = flatMeasures[item.globalIdx + 1]?.chord;
                        const nextLive = nextChordRaw
                          ? transposeChordForKey(nextChordRaw, keyShift, playKey)
                          : undefined;
                        const steps = getBassStepsForBar(item.liveChord, nextLive, beats, backingStyle);
                        return (
                          <div className="relative z-10 h-[62px] my-0.5">
                            {BASS_STRINGS.map((st, sIdx) => (
                              <div
                                key={st.label}
                                style={{ top: `${14 + sIdx * 24}%` }}
                                className="absolute inset-x-0 h-[1px] bg-[#D4D4D8]"
                              />
                            ))}
                            {steps.map((st, idx) => {
                              const leftPct = ((st.beat + 0.5) / beats) * 100;
                              const topPct = 14 + st.stringIdx * 24;
                              const hitNow = isActive && activeBeat === st.beat;
                              return (
                                <span
                                  key={idx}
                                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-[15px] h-[15px] rounded-full text-[9.5px] font-black font-readout inline-flex items-center justify-center ${
                                    hitNow
                                      ? 'bg-[#FA2D48] text-white scale-115'
                                      : st.isRoot
                                        ? 'bg-[#0284C7] text-white'
                                        : 'bg-[#27272A] text-white'
                                  }`}
                                >
                                  {st.fret}
                                </span>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {/* TRACK 6: PIANO (Chord Voicing Tones + Live 12-Key Mini Keyboard) */}
                      {scoreTrack === 'keys' && (() => {
                        const { pcs, toneLabels } = getPianoChordPcs(item.liveChord);
                        const whiteKeys = [0, 2, 4, 5, 7, 9, 11];
                        const blackKeys: Array<{ pc: number; leftPct: number }> = [
                          { pc: 1, leftPct: 14.2 },
                          { pc: 3, leftPct: 28.5 },
                          { pc: 6, leftPct: 57.1 },
                          { pc: 8, leftPct: 71.4 },
                          { pc: 10, leftPct: 85.7 },
                        ];
                        return (
                          <div className="relative z-10 min-h-[62px] flex flex-col justify-between py-0.5">
                            <div className="text-[10px] font-readout font-bold text-[#52525B] truncate">
                              {toneLabels.join(' · ')}
                            </div>
                            <div className="relative h-[34px] w-full border border-[#D4D4D8] rounded-[4px] overflow-hidden flex bg-white">
                              {whiteKeys.map((pc) => {
                                const lit = pcs.has(pc);
                                return (
                                  <div
                                    key={pc}
                                    className={`flex-1 h-full border-r last:border-r-0 border-[#E4E4E7] ${
                                      lit
                                        ? isActive
                                          ? 'bg-[#FA2D48]'
                                          : 'bg-[#58B8B3]'
                                        : 'bg-white'
                                    }`}
                                  />
                                );
                              })}
                              {blackKeys.map((bk) => {
                                const lit = pcs.has(bk.pc);
                                return (
                                  <div
                                    key={bk.pc}
                                    style={{ left: `${bk.leftPct}%` }}
                                    className={`absolute top-0 -translate-x-1/2 w-[7.5%] h-[56%] rounded-b-[2px] z-10 ${
                                      lit
                                        ? isActive
                                          ? 'bg-[#FA2D48] ring-1 ring-white'
                                          : 'bg-[#F5A623]'
                                        : 'bg-[#27272A]'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Inline Rehearsal Note Tag */}
                      {noteText && (
                        <div className="relative z-10 mt-1 px-1 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[9.5px] font-semibold truncate">
                          {noteText}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
