/**
 * Core Music Theory Engine, Reverse Chord Recognition, Circle of Fifths,
 * Capo Transposition Clock (EP.06), CAGED System (EP.09), Scales, and V4.5 Finger Color Code.
 */

import { OPEN_STRING_MIDI } from '../audio/guitarSynth';

export const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const STRING_LABELS = ['6E', '5A', '4D', '3G', '2B', '1e'] as const;

/** V4.5 Permanent 4-Finger Color Code (Matches 30-Episode Visual Series) */
export const FINGER_COLORS: Record<number, { hex: string; bg: string; labelZh: string; labelEn: string }> = {
  1: { hex: '#06B6D4', bg: 'bg-cyan-500', labelZh: '食指 ①', labelEn: 'Index ①' },
  2: { hex: '#8B5CF6', bg: 'bg-violet-500', labelZh: '中指 ②', labelEn: 'Middle ②' },
  3: { hex: '#EC4899', bg: 'bg-pink-500', labelZh: '无名指 ③', labelEn: 'Ring ③' },
  4: { hex: '#F59E0B', bg: 'bg-amber-500', labelZh: '小指 ④', labelEn: 'Pinky ④' },
};

export function pcToName(pc: number, useFlat = false): string {
  const idx = ((pc % 12) + 12) % 12;
  return useFlat ? CHROMATIC_FLAT[idx] : CHROMATIC_SHARP[idx];
}

export function nameToPc(name: string): number {
  const clean = name.trim();
  const map: Record<string, number> = {
    C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4,
    F: 5, 'E#': 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
  };
  return map[clean] ?? 0;
}

export function midiToNoteName(midi: number, withOctave = false): string {
  const name = CHROMATIC_SHARP[((midi % 12) + 12) % 12];
  if (!withOctave) return name;
  return `${name}${Math.floor(midi / 12) - 1}`;
}

export function stringFretToMidi(stringIdx: number, fret: number): number {
  return OPEN_STRING_MIDI[stringIdx] + fret;
}

export const INTERVAL_NAMES: Record<number, { short: string; zh: string; en: string; degree: string }> = {
  0: { short: 'R', zh: '根音 (1)', en: 'Root (1)', degree: '1' },
  1: { short: 'b2', zh: '小二度 (b2)', en: 'Minor 2nd', degree: 'b2' },
  2: { short: '2', zh: '大二度 (2)', en: 'Major 2nd', degree: '2' },
  3: { short: 'b3', zh: '小三度 (b3)', en: 'Minor 3rd', degree: 'b3' },
  4: { short: '3', zh: '大三度 (3)', en: 'Major 3rd', degree: '3' },
  5: { short: '4', zh: '纯四度 (4)', en: 'Perfect 4th', degree: '4' },
  6: { short: 'b5', zh: '三全音 (b5)', en: 'Tritone', degree: 'b5' },
  7: { short: '5', zh: '纯五度 (5)', en: 'Perfect 5th', degree: '5' },
  8: { short: '#5', zh: '小六度 / 增五度', en: 'Minor 6th / #5', degree: 'b6' },
  9: { short: '6', zh: '大六度 (6)', en: 'Major 6th', degree: '6' },
  10: { short: 'b7', zh: '小七度 (b7)', en: 'Minor 7th', degree: 'b7' },
  11: { short: '7', zh: '大七度 (7)', en: 'Major 7th', degree: '7' },
};

interface ChordFormula {
  suffix: string;
  zhName: string;
  enName: string;
  intervals: number[];
  optional?: number[];
  explainZh: string;
  explainEn: string;
}

const CHORD_FORMULAS: ChordFormula[] = [
  { suffix: '', zhName: '大三和弦', enName: 'Major Triad', intervals: [0, 4, 7], explainZh: '由根音 + 大三度(4半音) + 纯五度(7半音)构成，明亮阳光稳定。', explainEn: 'Root + Major 3rd + Perfect 5th — bright, warm, and stable.' },
  { suffix: 'm', zhName: '小三和弦', enName: 'Minor Triad', intervals: [0, 3, 7], explainZh: '三音降低半音形成小三度(3半音)，瞬间带来温柔忧伤情绪。', explainEn: 'Lowered 3rd (minor 3rd) creates an emotional, melancholic color.' },
  { suffix: '5', zhName: '强力和弦', enName: 'Power Chord', intervals: [0, 7], explainZh: '仅含根音与纯五度(3:2)，无三音色彩，摇滚失真最干净有力。', explainEn: 'Root + 5th only — crystal-clean rock power under distortion.' },
  { suffix: '7', zhName: '属七和弦', enName: 'Dominant 7th', intervals: [0, 4, 7, 10], optional: [7], explainZh: '大三和弦叠加小七度，含三全音强引力，极度渴望解决回主和弦。', explainEn: 'Major triad + minor 7th — strong magnetic pull back to tonic.' },
  { suffix: 'maj7', zhName: '大七和弦', enName: 'Major 7th', intervals: [0, 4, 7, 11], optional: [7], explainZh: '大三和弦叠加大七度，呈现咖啡馆日落般的梦幻高级感。', explainEn: 'Major triad + major 7th — lush, dreamy sunset atmosphere.' },
  { suffix: 'm7', zhName: '小七和弦', enName: 'Minor 7th', intervals: [0, 3, 7, 10], optional: [7], explainZh: '小三和弦叠加小七度，松弛顺滑，爵士与都市流行必备。', explainEn: 'Minor triad + minor 7th — smooth, relaxed jazz & R&B color.' },
  { suffix: 'sus2', zhName: '挂二和弦', enName: 'Suspended 2nd', intervals: [0, 2, 7], explainZh: '用大二度替代三音，既不喜也不悲，充满清晨呼吸空间感。', explainEn: 'Replaces 3rd with 2nd — open, airy morning folk atmosphere.' },
  { suffix: 'sus4', zhName: '挂四和弦', enName: 'Suspended 4th', intervals: [0, 5, 7], explainZh: '用纯四度替代三音，制造悬在半空等待落地的蓄力感。', explainEn: 'Replaces 3rd with 4th — suspended tension wanting resolution.' },
  { suffix: 'add9', zhName: '加九和弦', enName: 'Add 9', intervals: [0, 2, 4, 7], optional: [7], explainZh: '在大三和弦上保留三音并轻点九音，民谣弹唱瞬间晶莹透亮。', explainEn: 'Major triad + shimmering 9th — instant folk-pop sparkle.' },
  { suffix: 'madd9', zhName: '小加九和弦', enName: 'Minor Add 9', intervals: [0, 2, 3, 7], optional: [7], explainZh: '小三和弦加九音，电影感忧郁叙事色彩极强。', explainEn: 'Minor triad + 9th — cinematic, wistful depth.' },
  { suffix: '6', zhName: '大六和弦', enName: 'Major 6th', intervals: [0, 4, 7, 9], optional: [7], explainZh: '大三和弦加六音，复古温暖、摇摆轻快。', explainEn: 'Major triad + 6th — vintage warm swing feel.' },
  { suffix: 'm6', zhName: '小六和弦', enName: 'Minor 6th', intervals: [0, 3, 7, 9], optional: [7], explainZh: '小三和弦加六音，带有神秘爵士与悬疑电影味道。', explainEn: 'Minor triad + 6th — noir jazz sophistication.' },
  { suffix: 'dim', zhName: '减三和弦', enName: 'Diminished Triad', intervals: [0, 3, 6], explainZh: '连续两个小三度堆叠，制造紧凑戏剧张力与半音过渡。', explainEn: 'Stacked minor 3rds — dramatic passing tension.' },
  { suffix: 'dim7', zhName: '减七和弦', enName: 'Diminished 7th', intervals: [0, 3, 6, 9], explainZh: '四等分八度的对称和弦，极具戏剧张力与平滑转调能力。', explainEn: 'Symmetrical tension chord — smooth dramatic modulation.' },
  { suffix: 'm7b5', zhName: '半减七和弦', enName: 'Half-Diminished 7th', intervals: [0, 3, 6, 10], explainZh: '自然大调第 7 级和弦（viiø7），小调 II-V-I 进行的核心起点。', explainEn: 'Diatonic viiø7 — gateway to minor II-V-I progressions.' },
  { suffix: 'aug', zhName: '增三和弦', enName: 'Augmented Triad', intervals: [0, 4, 8], explainZh: '两个大三度堆叠，飘浮梦幻且向上推升张力。', explainEn: 'Stacked major 3rds — dreamy, floating upward pull.' },
  { suffix: '9', zhName: '属九和弦', enName: 'Dominant 9th', intervals: [0, 2, 4, 7, 10], optional: [7], explainZh: '属七叠加九音，放克、灵魂乐与布鲁斯最迷人的律动色块。', explainEn: 'Dominant 7th + 9th — funky soul & blues groove.' },
  { suffix: 'm9', zhName: '小九和弦', enName: 'Minor 9th', intervals: [0, 2, 3, 7, 10], optional: [7], explainZh: '小七和弦叠加九音，清澈通透又带都市爵士松弛感，常见于指弹与现代流行。', explainEn: 'Minor 7th + 9th — lush, airy neo-soul & modern pop color.' },
  { suffix: 'maj9', zhName: '大九和弦', enName: 'Major 9th', intervals: [0, 2, 4, 7, 11], optional: [7], explainZh: '大七和弦叠加九音，温暖梦幻且极具现代电影配乐质感。', explainEn: 'Major 7th + 9th — cinematic, glowing lush harmony.' },
  { suffix: '7sus4', zhName: '属七挂四', enName: '7sus4', intervals: [0, 5, 7, 10], optional: [7], explainZh: '柔和版属七和弦，在解决前拉长悬念呼吸感。', explainEn: 'Softer suspended dominant waiting to resolve.' },
];

export interface ReverseChordResult {
  name: string;
  rootName: string;
  bassName: string;
  zhType: string;
  enType: string;
  explainZh: string;
  explainEn: string;
  notes: { stringIdx: number; fret: number; midi: number; noteName: string; intervalShort: string; intervalZh: string }[];
  alternatives: string[];
}

/**
 * Real-Time Reverse Chord Inspector:
 * Takes 6-string fret state `[s6..s1]` (-1 = muted) and deduces chord name, slash bass, intervals & theory reason.
 */
export function identifyChordFromFrets(frets: readonly number[]): ReverseChordResult | null {
  const active: { stringIdx: number; fret: number; midi: number; pc: number; noteName: string }[] = [];
  for (let s = 0; s < 6; s++) {
    const f = frets[s];
    if (f !== undefined && f >= 0) {
      const midi = stringFretToMidi(s, f);
      const pc = midi % 12;
      active.push({ stringIdx: s, fret: f, midi, pc, noteName: CHROMATIC_SHARP[pc] });
    }
  }
  if (active.length === 0) return null;

  active.sort((a, b) => a.midi - b.midi);
  const bass = active[0];
  const uniquePcs = Array.from(new Set(active.map((n) => n.pc)));

  if (uniquePcs.length === 1) {
    const rootName = CHROMATIC_SHARP[bass.pc];
    return {
      name: rootName,
      rootName,
      bassName: rootName,
      zhType: '单音 / 八度齐鸣',
      enType: 'Single Note / Octave',
      explainZh: `当前仅响起 ${rootName} 音，再增加 1–2 个不同音高即可组成完整和弦。`,
      explainEn: `Only ${rootName} is sounding. Add 1–2 more pitch classes to form a chord.`,
      notes: active.map((n) => ({
        stringIdx: n.stringIdx,
        fret: n.fret,
        midi: n.midi,
        noteName: n.noteName,
        intervalShort: 'R',
        intervalZh: '根音 (1)',
      })),
      alternatives: [],
    };
  }

  interface Candidate {
    score: number;
    rootPc: number;
    formula: ChordFormula;
    isSlash: boolean;
    name: string;
  }

  const candidates: Candidate[] = [];
  for (const rootPc of uniquePcs) {
    const relSet = new Set(uniquePcs.map((pc) => (pc - rootPc + 12) % 12));
    for (const formula of CHORD_FORMULAS) {
      const req = formula.intervals.filter((iv) => !(formula.optional ?? []).includes(iv));
      const allReqPresent = req.every((iv) => relSet.has(iv));
      if (!allReqPresent) continue;
      const allowedSet = new Set(formula.intervals);
      const allNotesFit = Array.from(relSet).every((iv) => allowedSet.has(iv));
      if (!allNotesFit) continue;

      const exactFullMatch = formula.intervals.every((iv) => relSet.has(iv));
      const isRootBass = rootPc === bass.pc;
      let score = 100;
      if (isRootBass) score += 25;
      if (exactFullMatch) score += 15;
      // Prefer simpler formulas when tied
      score -= formula.intervals.length * 2;
      const rootName = CHROMATIC_SHARP[rootPc];
      const bassName = CHROMATIC_SHARP[bass.pc];
      const name = isRootBass ? `${rootName}${formula.suffix}` : `${rootName}${formula.suffix}/${bassName}`;
      candidates.push({ score, rootPc, formula, isSlash: !isRootBass, name });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  if (!best) {
    const rootName = CHROMATIC_SHARP[bass.pc];
    return {
      name: `${rootName} (自定义色彩)`,
      rootName,
      bassName: rootName,
      zhType: '自定义音程组合',
      enType: 'Custom Voicing',
      explainZh: `以低音 ${rootName} 为基准的现代开放和声，包含 ${uniquePcs.map((p) => CHROMATIC_SHARP[p]).join(' · ')}。`,
      explainEn: `Modern custom voicing over bass ${rootName} containing ${uniquePcs.map((p) => CHROMATIC_SHARP[p]).join(' · ')}.`,
      notes: active.map((n) => {
        const iv = (n.pc - bass.pc + 12) % 12;
        return {
          stringIdx: n.stringIdx,
          fret: n.fret,
          midi: n.midi,
          noteName: n.noteName,
          intervalShort: INTERVAL_NAMES[iv].short,
          intervalZh: INTERVAL_NAMES[iv].zh,
        };
      }),
      alternatives: [],
    };
  }

  const rootName = CHROMATIC_SHARP[best.rootPc];
  const bassName = CHROMATIC_SHARP[bass.pc];
  return {
    name: best.name,
    rootName,
    bassName,
    zhType: best.isSlash ? `${best.formula.zhName}（转位 / 低音 ${bassName}）` : best.formula.zhName,
    enType: best.isSlash ? `${best.formula.enName} / ${bassName} bass` : best.formula.enName,
    explainZh: best.formula.explainZh,
    explainEn: best.formula.explainEn,
    notes: active.map((n) => {
      const iv = (n.pc - best.rootPc + 12) % 12;
      return {
        stringIdx: n.stringIdx,
        fret: n.fret,
        midi: n.midi,
        noteName: n.noteName,
        intervalShort: INTERVAL_NAMES[iv].short,
        intervalZh: INTERVAL_NAMES[iv].zh,
      };
    }),
    alternatives: candidates.slice(1, 4).map((c) => c.name),
  };
}

/** Circle of Fifths 12 keys clockwise from C */
export interface FifthsKeyInfo {
  index: number;
  major: string;
  minor: string;
  accidentals: string;
  pc: number;
  diatonic: { roman: string; chord: string; role: 'T' | 'S' | 'D' }[];
}

export const CIRCLE_OF_FIFTHS: FifthsKeyInfo[] = [
  { index: 0, major: 'C', minor: 'Am', accidentals: '0', pc: 0, diatonic: [
    { roman: 'I', chord: 'C', role: 'T' }, { roman: 'ii', chord: 'Dm', role: 'S' }, { roman: 'iii', chord: 'Em', role: 'T' },
    { roman: 'IV', chord: 'F', role: 'S' }, { roman: 'V', chord: 'G', role: 'D' }, { roman: 'vi', chord: 'Am', role: 'T' }, { roman: 'vii°', chord: 'Bdim', role: 'D' }
  ]},
  { index: 1, major: 'G', minor: 'Em', accidentals: '1♯', pc: 7, diatonic: [
    { roman: 'I', chord: 'G', role: 'T' }, { roman: 'ii', chord: 'Am', role: 'S' }, { roman: 'iii', chord: 'Bm', role: 'T' },
    { roman: 'IV', chord: 'C', role: 'S' }, { roman: 'V', chord: 'D', role: 'D' }, { roman: 'vi', chord: 'Em', role: 'T' }, { roman: 'vii°', chord: 'F#dim', role: 'D' }
  ]},
  { index: 2, major: 'D', minor: 'Bm', accidentals: '2♯', pc: 2, diatonic: [
    { roman: 'I', chord: 'D', role: 'T' }, { roman: 'ii', chord: 'Em', role: 'S' }, { roman: 'iii', chord: 'F#m', role: 'T' },
    { roman: 'IV', chord: 'G', role: 'S' }, { roman: 'V', chord: 'A', role: 'D' }, { roman: 'vi', chord: 'Bm', role: 'T' }, { roman: 'vii°', chord: 'C#dim', role: 'D' }
  ]},
  { index: 3, major: 'A', minor: 'F#m', accidentals: '3♯', pc: 9, diatonic: [
    { roman: 'I', chord: 'A', role: 'T' }, { roman: 'ii', chord: 'Bm', role: 'S' }, { roman: 'iii', chord: 'C#m', role: 'T' },
    { roman: 'IV', chord: 'D', role: 'S' }, { roman: 'V', chord: 'E', role: 'D' }, { roman: 'vi', chord: 'F#m', role: 'T' }, { roman: 'vii°', chord: 'G#dim', role: 'D' }
  ]},
  { index: 4, major: 'E', minor: 'C#m', accidentals: '4♯', pc: 4, diatonic: [
    { roman: 'I', chord: 'E', role: 'T' }, { roman: 'ii', chord: 'F#m', role: 'S' }, { roman: 'iii', chord: 'G#m', role: 'T' },
    { roman: 'IV', chord: 'A', role: 'S' }, { roman: 'V', chord: 'B', role: 'D' }, { roman: 'vi', chord: 'C#m', role: 'T' }, { roman: 'vii°', chord: 'D#dim', role: 'D' }
  ]},
  { index: 5, major: 'B', minor: 'G#m', accidentals: '5♯', pc: 11, diatonic: [
    { roman: 'I', chord: 'B', role: 'T' }, { roman: 'ii', chord: 'C#m', role: 'S' }, { roman: 'iii', chord: 'D#m', role: 'T' },
    { roman: 'IV', chord: 'E', role: 'S' }, { roman: 'V', chord: 'F#', role: 'D' }, { roman: 'vi', chord: 'G#m', role: 'T' }, { roman: 'vii°', chord: 'A#dim', role: 'D' }
  ]},
  { index: 6, major: 'F#', minor: 'D#m', accidentals: '6♯', pc: 6, diatonic: [
    { roman: 'I', chord: 'F#', role: 'T' }, { roman: 'ii', chord: 'G#m', role: 'S' }, { roman: 'iii', chord: 'A#m', role: 'T' },
    { roman: 'IV', chord: 'B', role: 'S' }, { roman: 'V', chord: 'C#', role: 'D' }, { roman: 'vi', chord: 'D#m', role: 'T' }, { roman: 'vii°', chord: 'E#dim', role: 'D' }
  ]},
  { index: 7, major: 'Db', minor: 'Bbm', accidentals: '5♭', pc: 1, diatonic: [
    { roman: 'I', chord: 'Db', role: 'T' }, { roman: 'ii', chord: 'Ebm', role: 'S' }, { roman: 'iii', chord: 'Fm', role: 'T' },
    { roman: 'IV', chord: 'Gb', role: 'S' }, { roman: 'V', chord: 'Ab', role: 'D' }, { roman: 'vi', chord: 'Bbm', role: 'T' }, { roman: 'vii°', chord: 'Cdim', role: 'D' }
  ]},
  { index: 8, major: 'Ab', minor: 'Fm', accidentals: '4♭', pc: 8, diatonic: [
    { roman: 'I', chord: 'Ab', role: 'T' }, { roman: 'ii', chord: 'Bbm', role: 'S' }, { roman: 'iii', chord: 'Cm', role: 'T' },
    { roman: 'IV', chord: 'Db', role: 'S' }, { roman: 'V', chord: 'Eb', role: 'D' }, { roman: 'vi', chord: 'Fm', role: 'T' }, { roman: 'vii°', chord: 'Gdim', role: 'D' }
  ]},
  { index: 9, major: 'Eb', minor: 'Cm', accidentals: '3♭', pc: 3, diatonic: [
    { roman: 'I', chord: 'Eb', role: 'T' }, { roman: 'ii', chord: 'Fm', role: 'S' }, { roman: 'iii', chord: 'Gm', role: 'T' },
    { roman: 'IV', chord: 'Ab', role: 'S' }, { roman: 'V', chord: 'Bb', role: 'D' }, { roman: 'vi', chord: 'Cm', role: 'T' }, { roman: 'vii°', chord: 'Ddim', role: 'D' }
  ]},
  { index: 10, major: 'Bb', minor: 'Gm', accidentals: '2♭', pc: 10, diatonic: [
    { roman: 'I', chord: 'Bb', role: 'T' }, { roman: 'ii', chord: 'Cm', role: 'S' }, { roman: 'iii', chord: 'Dm', role: 'T' },
    { roman: 'IV', chord: 'Eb', role: 'S' }, { roman: 'V', chord: 'F', role: 'D' }, { roman: 'vi', chord: 'Gm', role: 'T' }, { roman: 'vii°', chord: 'Adim', role: 'D' }
  ]},
  { index: 11, major: 'F', minor: 'Dm', accidentals: '1♭', pc: 5, diatonic: [
    { roman: 'I', chord: 'F', role: 'T' }, { roman: 'ii', chord: 'Gm', role: 'S' }, { roman: 'iii', chord: 'Am', role: 'T' },
    { roman: 'IV', chord: 'Bb', role: 'S' }, { roman: 'V', chord: 'C', role: 'D' }, { roman: 'vi', chord: 'Dm', role: 'T' }, { roman: 'vii°', chord: 'Edim', role: 'D' }
  ]},
];

/** EP.06 Capo Transposition Helper: recommends C or G shape with minimal capo fret */
export function getCapoRecommendation(targetKey: string): {
  targetPc: number;
  cCapo: number;
  gCapo: number;
  bestShape: 'C' | 'G';
  bestCapo: number;
} {
  const targetPc = nameToPc(targetKey);
  const cCapo = (targetPc - 0 + 12) % 12;
  const gCapo = (targetPc - 7 + 12) % 12;
  const bestShape = cCapo <= gCapo ? 'C' : 'G';
  const bestCapo = bestShape === 'C' ? cCapo : gCapo;
  return { targetPc, cCapo, gCapo, bestShape, bestCapo };
}

/** CAGED 5 Shape Definitions relative to root pitch class */
export interface CagedPosition {
  shape: 'C' | 'A' | 'G' | 'E' | 'D';
  color: string;
  baseFret: number;
  frets: number[]; // absolute fret per string [6E..1e], -1 muted
  fingers: number[];
  barre?: number;
  rootStrings: number[];
  tipZh: string;
  tipEn: string;
}

const CAGED_TEMPLATES: {
  shape: 'C' | 'A' | 'G' | 'E' | 'D';
  openRootPc: number;
  color: string;
  relFrets: number[]; // relative to open position
  openFingers: number[];
  shiftedFingers: number[];
  hasShiftBarre: boolean;
  rootStrings: number[];
  tipZh: string;
  tipEn: string;
}[] = [
  { shape: 'C', openRootPc: 0, color: '#0891B2', relFrets: [-1, 3, 2, 0, 1, 0], openFingers: [0, 3, 2, 0, 1, 0], shiftedFingers: [0, 4, 3, 1, 2, 1], hasShiftBarre: true, rootStrings: [1, 4], tipZh: '5 弦与 2 弦双根音，向右与 A 型无缝共享 5 弦根音。', tipEn: 'Roots on strings 5 & 2; links seamlessly into A-shape.' },
  { shape: 'A', openRootPc: 9, color: '#6D28D9', relFrets: [-1, 0, 2, 2, 2, 0], openFingers: [0, 0, 1, 2, 3, 0], shiftedFingers: [0, 1, 3, 3, 3, 1], hasShiftBarre: true, rootStrings: [1, 3], tipZh: '最常用的 5 弦根音大横按骨架，右接 G 型把位。', tipEn: 'Classic 5th-string root barre skeleton linking into G-shape.' },
  { shape: 'G', openRootPc: 7, color: '#DB2777', relFrets: [3, 2, 0, 0, 0, 3], openFingers: [2, 1, 0, 0, 0, 3], shiftedFingers: [3, 2, 1, 1, 1, 4], hasShiftBarre: true, rootStrings: [0, 3, 5], tipZh: '6/3/1 弦三根音大跨度，实战常取高音 4 弦作指弹伴奏。', tipEn: 'Roots on strings 6, 3 & 1; top 4 strings shine in chord-melody.' },
  { shape: 'E', openRootPc: 4, color: '#D97706', relFrets: [0, 2, 2, 1, 0, 0], openFingers: [0, 2, 3, 1, 0, 0], shiftedFingers: [1, 3, 4, 2, 1, 1], hasShiftBarre: true, rootStrings: [0, 2, 5], tipZh: '6 弦根音万能大横按母型（F 和弦原型），覆盖全指板。', tipEn: 'Universal 6th-string root barre shape (the F-chord blueprint).' },
  { shape: 'D', openRootPc: 2, color: '#15803D', relFrets: [-1, -1, 0, 2, 3, 2], openFingers: [0, 0, 0, 1, 3, 2], shiftedFingers: [0, 0, 1, 2, 4, 3], hasShiftBarre: false, rootStrings: [2, 4], tipZh: '4 弦与 2 弦明亮高音三和弦，非常适合主歌清脆点缀。', tipEn: 'Bright upper-register triad on strings 4–1, great for hooks.' },
];

export function getCagedPositions(rootName: string): CagedPosition[] {
  const targetPc = nameToPc(rootName);
  return CAGED_TEMPLATES.map((tpl) => {
    const shift = (targetPc - tpl.openRootPc + 12) % 12;
    const frets = tpl.relFrets.map((f) => (f < 0 ? -1 : f + shift));
    const minActive = Math.min(...frets.filter((f) => f >= 0));
    return {
      shape: tpl.shape,
      color: tpl.color,
      baseFret: Math.max(0, minActive),
      frets,
      fingers: shift === 0 ? tpl.openFingers : tpl.shiftedFingers,
      barre: shift > 0 && tpl.hasShiftBarre ? shift : undefined,
      rootStrings: tpl.rootStrings,
      tipZh: tpl.tipZh,
      tipEn: tpl.tipEn,
    };
  }).sort((a, b) => a.baseFret - b.baseFret);
}

/** Scales for Training #19 & Fretboard Explorer */
export interface ScaleDef {
  id: string;
  nameZh: string;
  nameEn: string;
  intervals: number[];
  descZh: string;
  descEn: string;
  tipZh: string;
  tipEn: string;
}

export const SCALES: ScaleDef[] = [
  {
    id: 'pentatonic-minor',
    nameZh: '五声小调（5 颗魔法音）',
    nameEn: 'Minor Pentatonic',
    intervals: [0, 3, 5, 7, 10],
    descZh: 'EP.13 核心即兴武器！删掉最容易冲突的 2 颗半音，零基础闭眼乱弹也不跑调。',
    descEn: '5 magic notes with no dissonant semitones — foolproof soloing for beginners.',
    tipZh: '先熟记 1 号发光方块口诀：1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4，落音回到根音最稳！',
    tipEn: 'Memorize Box 1 (1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4) and resolve phrases on the root.',
  },
  {
    id: 'pentatonic-major',
    nameZh: '五声大调（中国宫商角徵羽）',
    nameEn: 'Major Pentatonic',
    intervals: [0, 2, 4, 7, 9],
    descZh: '删掉 4 和 7 音，天生自带国风古韵与流行民谣温暖旋律感。',
    descEn: 'Drops 4th & 7th — warm folk, country, and classic Chinese pentatonic beauty.',
    tipZh: '搭配大调流行伴奏，多用滑音和击弦连奏会立刻有歌唱感。',
    tipEn: 'Add slides and hammer-ons over major pop backing tracks for vocal phrasing.',
  },
  {
    id: 'blues',
    nameZh: '布鲁斯音阶（含 b5 灵魂音）',
    nameEn: 'Blues Scale',
    intervals: [0, 3, 5, 6, 7, 10],
    descZh: '在五声小调基础上加入 1 颗 b5 蓝调经过音，瞬间注入爵士摇滚灵魂。',
    descEn: 'Minor pentatonic + gritty b5 blue note for instant soulful attitude.',
    tipZh: 'b5 音不要停太久，快速滑到纯五度或四度最地道。',
    tipEn: 'Use the b5 as a quick passing slide into the 4th or 5th.',
  },
  {
    id: 'major',
    nameZh: '自然大调音阶 (Ionian)',
    nameEn: 'Major Scale (Ionian)',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    descZh: '一切现代乐理与“全全半全全全半”级数密码的母体音阶。',
    descEn: 'The W-W-H-W-W-W-H foundation of all Western harmony.',
    tipZh: '边弹边唱出简谱 1-2-3-4-5-6-7，同步打通视唱练耳与指板坐标。',
    tipEn: 'Sing scale degrees 1-2-3-4-5-6-7 aloud to lock ear and fretboard together.',
  },
  {
    id: 'minor',
    nameZh: '自然小调音阶 (Aeolian)',
    nameEn: 'Natural Minor (Aeolian)',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    descZh: '深情、叙事与摇滚抒情最常用的七声音阶。',
    descEn: 'Expressive, emotive 7-note scale at the heart of rock & ballads.',
    tipZh: '感受 b3 与 b6 带来的柔和张力，与关系大调共享完全相同的指板音位！',
    tipEn: 'Shares the exact same fretboard notes as its relative major 3 frets up.',
  },
  {
    id: 'dorian',
    nameZh: '多利亚调式 (Dorian)',
    nameEn: 'Dorian Mode',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    descZh: '比自然小调亮一颗大六度，自带都市放克与现代融合高级感。',
    descEn: 'Minor scale with a raised natural 6th — funky, Santana & fusion favorite.',
    tipZh: '在小七和弦伴奏上刻意强调自然 6 音，立刻听出高级爵士味。',
    tipEn: 'Highlight the natural 6th over m7 grooves for instant fusion flair.',
  },
];

export function transposeChordName(chordName: string, semitones: number): string {
  if (semitones === 0) return chordName;
  const match = chordName.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!match) return chordName;
  const [, root, suffix, bass] = match;
  const newRoot = pcToName(nameToPc(root) + semitones);
  const newBass = bass ? `/${pcToName(nameToPc(bass) + semitones)}` : '';
  return `${newRoot}${suffix}${newBass}`;
}
