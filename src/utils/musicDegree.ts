/**
 * Nashville / Chinese Pop Number System (级数谱) & Smart Transposition Engine
 *
 * Uses Chinese guitarist standard Relative-Major Movable-Do numbering (首调级数):
 * - Major keys (C, G, D, A, E, F...): I = 1, ii = 2m, iii = 3m, IV = 4, V = 5, vi = 6m, vii° = 7dim
 * - Minor keys (Am -> rel C, Em -> rel G, Dm -> rel F): Am = 6m, F = 4, C = 1, G = 5, Dm = 2m, E7 = 37
 * So Am - F - C - G reads naturally as "6m - 4 - 1 - 5" across every Chinese pop/folk chart!
 */

const NOTE_PC_MAP: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const FLAT_MAJOR_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm']);

const MAJOR_SEMI_TO_DEGREE: Record<number, string> = {
  0: '1',
  1: '#1',
  2: '2',
  3: 'b3',
  4: '3',
  5: '4',
  6: '#4',
  7: '5',
  8: 'b6',
  9: '6',
  10: 'b7',
  11: '7',
};

const DEGREE_TO_SEMI: Record<string, number> = {
  '1': 0,
  '#1': 1,
  b2: 1,
  '2': 2,
  '#2': 3,
  b3: 3,
  '3': 4,
  '4': 5,
  '#4': 6,
  b5: 6,
  '5': 7,
  '#5': 8,
  b6: 8,
  '6': 9,
  '#6': 10,
  b7: 10,
  '7': 11,
};

export type ChartNotationMode = 'degree' | 'chord' | 'dual';

export type HarmonicFunction = 'tonic' | 'subdominant' | 'dominant' | 'color';

export interface ParsedDegreeInfo {
  /** Compact Arabic degree string, e.g. "1", "6m7", "5/7", "4maj7" */
  degree: string;
  /** Main root numeral, e.g. "1", "6", "b7" */
  rootNum: string;
  /** Quality suffix, e.g. "m", "m7", "maj7", "7", "sus4", "" */
  quality: string;
  /** Optional slash bass numeral, e.g. "7", "3", "5" */
  bassNum?: string;
  /** Functional role for subtle color coding */
  func: HarmonicFunction;
}

/** Return the relative-major tonic pitch class (0-11) for any major or minor key label */
export function getRelativeMajorPc(keyName: string): number {
  const clean = keyName.trim();
  const m = clean.match(/^([A-G][#b]?)(m)?/i);
  if (!m) return 0;
  const rootPc = NOTE_PC_MAP[m[1]] ?? 0;
  const isMinor = Boolean(m[2]);
  return isMinor ? (rootPc + 3) % 12 : rootPc;
}

/** Return the display label for the relative major key (e.g. Am -> "1=C (Am)", G -> "1=G") */
export function getKeySignatureLabel(keyName: string): string {
  const clean = keyName.trim();
  const m = clean.match(/^([A-G][#b]?)(m)?/i);
  if (!m) return '1=C';
  const isMinor = Boolean(m[2]);
  const majorPc = getRelativeMajorPc(clean);
  const useFlats = FLAT_MAJOR_KEYS.has(clean);
  const majorName = (useFlats ? FLAT_NAMES : SHARP_NAMES)[majorPc] ?? 'C';
  return isMinor ? `1=${majorName} (${clean})` : `1=${majorName}`;
}

/** Compute signed semitone delta from one song key to a target play key */
export function getKeyShiftSemitones(fromKey: string, toKey: string): number {
  const fromPc = getRelativeMajorPc(fromKey);
  const toPc = getRelativeMajorPc(toKey);
  return (toPc - fromPc + 12) % 12;
}

/** Smart transposition preserving flats for F/Bb/Eb keys and sharps for G/D/A/E keys */
export function transposeChordForKey(chordName: string, semitones: number, targetKey: string): string {
  const shift = ((semitones % 12) + 12) % 12;
  if (shift === 0) return chordName;
  const match = chordName.trim().match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!match) return chordName;
  const [, root, suffix, bass] = match;
  const rootPc = NOTE_PC_MAP[root];
  if (rootPc === undefined) return chordName;
  const names = FLAT_MAJOR_KEYS.has(targetKey.trim()) ? FLAT_NAMES : SHARP_NAMES;
  const newRoot = names[(rootPc + shift) % 12] ?? root;
  let newBass = '';
  if (bass && NOTE_PC_MAP[bass] !== undefined) {
    newBass = `/${names[(NOTE_PC_MAP[bass] + shift) % 12] ?? bass}`;
  }
  return `${newRoot}${suffix}${newBass}`;
}

/** Convert any chord symbol + key into structured Chinese/Nashville Arabic degree notation */
export function chordToArabicDegree(chordName: string, keyName: string): ParsedDegreeInfo {
  const match = chordName.trim().match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!match) {
    return { degree: '1', rootNum: '1', quality: '', func: 'tonic' };
  }
  const [, root, rawSuffix = '', bass] = match;
  const keyMajorPc = getRelativeMajorPc(keyName);
  const rootPc = NOTE_PC_MAP[root] ?? 0;
  const semi = (rootPc - keyMajorPc + 12) % 12;
  const rootNum = MAJOR_SEMI_TO_DEGREE[semi] ?? '1';

  // Clean quality suffix
  let quality = rawSuffix.trim();
  if (/^m7b5$/i.test(quality)) {
    quality = 'ø7';
  }

  let bassNum: string | undefined;
  if (bass && NOTE_PC_MAP[bass] !== undefined) {
    const bassSemi = (NOTE_PC_MAP[bass] - keyMajorPc + 12) % 12;
    bassNum = MAJOR_SEMI_TO_DEGREE[bassSemi];
  }

  // Classify harmonic function (Tonic 1/3m/6m, Subdominant 4/2m, Dominant 5/7, Color borrowed)
  let func: HarmonicFunction = 'color';
  if (semi === 0 || (semi === 9 && /^m(?!aj)/i.test(rawSuffix)) || (semi === 4 && /^m(?!aj)/i.test(rawSuffix))) {
    func = 'tonic';
  } else if ((semi === 5 && !/^m(?!aj)/i.test(rawSuffix)) || (semi === 2 && /^m(?!aj)/i.test(rawSuffix))) {
    func = 'subdominant';
  } else if (semi === 7 || semi === 11 || (semi === 4 && /7/.test(rawSuffix))) {
    func = 'dominant';
  }

  const degree = `${rootNum}${quality}${bassNum ? `/${bassNum}` : ''}`;
  return { degree, rootNum, quality, bassNum, func };
}

/** Convert an Arabic degree token like "6m7", "4maj7", "5/7" into a concrete chord name in `keyName` */
export function degreeTokenToChord(token: string, keyName: string): string | null {
  const m = token.trim().match(/^([#b]?[1-7])(maj7|m7b5|ø7|m7|dim7|dim|aug|sus2|sus4|add9|m|7|6|9|5)?(?:\/([#b]?[1-7]))?$/i);
  if (!m) return null;
  const [, rootDeg, rawQual = '', bassDeg] = m;
  const semi = DEGREE_TO_SEMI[rootDeg];
  if (semi === undefined) return null;
  const majorPc = getRelativeMajorPc(keyName);
  const names = FLAT_MAJOR_KEYS.has(keyName.trim()) ? FLAT_NAMES : SHARP_NAMES;
  const rootName = names[(majorPc + semi) % 12] ?? 'C';
  const qual = rawQual === 'ø7' ? 'm7b5' : rawQual;
  let bassPart = '';
  if (bassDeg && DEGREE_TO_SEMI[bassDeg] !== undefined) {
    bassPart = `/${names[(majorPc + DEGREE_TO_SEMI[bassDeg]) % 12] ?? 'C'}`;
  }
  return `${rootName}${qual}${bassPart}`;
}

/** Standard guitarist-friendly transposition target keys */
export const COMMON_PLAY_KEYS = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Am', 'Em', 'Dm'] as const;

/** Functional color styling tokens for degree badges */
export function getDegreeBadgeStyle(func: HarmonicFunction, active = false): {
  bg: string;
  text: string;
  border: string;
  labelZh: string;
  labelEn: string;
} {
  if (active) {
    return {
      bg: '#FA2D48',
      text: '#FFFFFF',
      border: '#FA2D48',
      labelZh: '当前',
      labelEn: 'Now',
    };
  }
  switch (func) {
    case 'tonic':
      return {
        bg: 'rgba(250, 45, 72, 0.10)',
        text: '#FA2D48',
        border: 'rgba(250, 45, 72, 0.24)',
        labelZh: '主功能 T',
        labelEn: 'Tonic T',
      };
    case 'subdominant':
      return {
        bg: 'rgba(10, 132, 255, 0.11)',
        text: '#007AFF',
        border: 'rgba(10, 132, 255, 0.24)',
        labelZh: '下属 S',
        labelEn: 'Subdom S',
      };
    case 'dominant':
      return {
        bg: 'rgba(255, 149, 0, 0.12)',
        text: '#D97706',
        border: 'rgba(255, 149, 0, 0.28)',
        labelZh: '属张力 D',
        labelEn: 'Dom D',
      };
    default:
      return {
        bg: 'rgba(175, 82, 222, 0.11)',
        text: '#9333EA',
        border: 'rgba(175, 82, 222, 0.25)',
        labelZh: '色彩离调',
        labelEn: 'Color',
      };
  }
}

/** Build a compact degree summary string for a song card (first 4–8 distinct progression steps) */
export function buildProgressionSummary(
  chords: string[],
  keyName: string,
  mode: 'degree' | 'chord',
  limit = 8
): string {
  const slice = chords.slice(0, limit);
  if (mode === 'chord') return slice.join(' · ');
  return slice.map((c) => chordToArabicDegree(c, keyName).degree).join(' · ');
}
