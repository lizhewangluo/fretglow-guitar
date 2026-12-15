/**
 * Full-Song Multi-Section Arrangement & 6-Line TAB Synthesizer
 * Turns compact factual harmonic specs into complete 32–56 bar interactive guitar scores
 * (前奏 Intro -> 主歌 A -> 预副歌 -> 副歌 Chorus -> 间奏 -> 主歌 B -> 终极副歌 -> 尾奏 Outro)
 * with per-section right-hand picking/strumming TAB events & WebAudio playback.
 */

import { findChordByName } from '../data/chords';
import { guitarSynth, OPEN_STRING_MIDI, type GuitarVoice } from '../audio/guitarSynth';
import type { TabNoteEvent, TabNoteItem } from '../data/curriculumTypes';
import type { MeasureData, SongItem, SongSection, SectionPlayStyle } from '../data/songs';

export interface PlayStyleMeta {
  id: SectionPlayStyle;
  labelZh: string;
  labelEn: string;
  patternText: string;
  mode: 'pick' | 'strum' | 'sustain';
}

export const PLAY_STYLE_META: Record<SectionPlayStyle, PlayStyleMeta> = {
  'arp-53231323': {
    id: 'arp-53231323',
    labelZh: '万能分解 53231323',
    labelEn: 'Folk Arpeggio 53231323',
    patternText: 'P - 3 - 2 - 3 - 1 - 3 - 2 - 3',
    mode: 'pick',
  },
  'arp-532132': {
    id: 'arp-532132',
    labelZh: '抒情轻分解 5321',
    labelEn: 'Gentle Ballad Arpeggio',
    patternText: 'P - 3 - 2 - 1 - 2 - 3',
    mode: 'pick',
  },
  'arp-waltz': {
    id: 'arp-waltz',
    labelZh: '三拍圆舞曲分解',
    labelEn: '3/4 Waltz Arpeggio',
    patternText: 'P - 3 - (2+1) - 3 - (2+1)',
    mode: 'pick',
  },
  'strum-folk': {
    id: 'strum-folk',
    labelZh: '民谣黄金扫弦',
    labelEn: 'Folk Golden Strum',
    patternText: '↓  —  ↓ ↑  ~  ↑ ↓ ↑',
    mode: 'strum',
  },
  'strum-pop': {
    id: 'strum-pop',
    labelZh: '流行律动扫弦',
    labelEn: 'Pop Groove Strum',
    patternText: '↓  —  ↓ ↑  ×  ↓ ↑',
    mode: 'strum',
  },
  'strum-rock': {
    id: 'strum-rock',
    labelZh: '摇滚强力下扫',
    labelEn: 'Rock Driving 8ths',
    patternText: '↓> ↓ ↓ ↓> ↓ ↓ ↓ ↑',
    mode: 'strum',
  },
  'strum-waltz': {
    id: 'strum-waltz',
    labelZh: '三拍轻快扫弦',
    labelEn: '3/4 Waltz Strum',
    patternText: 'P  —  ↓  —  ↓ ↑',
    mode: 'strum',
  },
  'strum-jazz': {
    id: 'strum-jazz',
    labelZh: '爵士摇摆伴奏',
    labelEn: 'Jazz Comping',
    patternText: '↓  —  ×  ↑  ↓  —',
    mode: 'strum',
  },
  sustained: {
    id: 'sustained',
    labelZh: '延音琶音收束',
    labelEn: 'Sustained Ring-Out',
    patternText: 'P → 3 → 2 → 1 (延音)',
    mode: 'sustain',
  },
};

const NOTE_PC_MAP: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

export function computeRomanForKey(chordName: string, keyName: string): string {
  const keyMatch = keyName.trim().match(/^([A-G][#b]?)(m)?/i);
  const chordMatch = chordName.trim().split('/')[0].match(/^([A-G][#b]?)(.*)$/);
  if (!keyMatch || !chordMatch) return 'I';
  const keyPc = NOTE_PC_MAP[keyMatch[1]] ?? 0;
  const isMinorKey = Boolean(keyMatch[2]);
  const chordPc = NOTE_PC_MAP[chordMatch[1]] ?? 0;
  const suffix = chordMatch[2] || '';
  const semi = (chordPc - keyPc + 12) % 12;

  const majorDegrees: Record<number, string> = {
    0: 'I', 1: 'bII', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV',
    6: '#IV', 7: 'V', 8: 'bVI', 9: 'VI', 10: 'bVII', 11: 'VII',
  };
  const minorDegrees: Record<number, string> = {
    0: 'I', 1: 'bII', 2: 'II', 3: 'III', 4: '#III', 5: 'IV',
    6: '#IV', 7: 'V', 8: 'VI', 9: '#VI', 10: 'VII', 11: '#VII',
  };
  let base = (isMinorKey ? minorDegrees : majorDegrees)[semi] || 'I';
  const isMinorChord = /^m(?!aj)/i.test(suffix) || /dim/i.test(suffix);
  if (isMinorChord) base = base.toLowerCase();
  const qual = /m7b5/i.test(suffix)
    ? 'ø7'
    : /maj7/i.test(suffix)
      ? 'maj7'
      : /7/.test(suffix)
        ? '7'
        : /sus/i.test(suffix)
          ? 'sus'
          : /5$/.test(suffix)
            ? '5'
            : '';
  return `${base}${qual}`;
}

const DEGREE_NUM_BY_SEMI: Record<number, string> = {
  0: '1', 1: '#1', 2: '2', 3: 'b3', 4: '3', 5: '4',
  6: '#4', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7',
};

/** Generate musically accurate Jianpu chord-tone guide numerals for a bar */
export function buildJianpuGuide(chordName: string, keyName: string, beats: number, barOffset: number): string {
  const keyMatch = keyName.trim().match(/^([A-G][#b]?)/i);
  const keyPc = NOTE_PC_MAP[keyMatch?.[1] ?? 'C'] ?? 0;
  const ch = findChordByName(chordName);
  const degs: string[] = [];
  for (let s = 0; s < 6; s++) {
    const f = ch.frets[s];
    if (f >= 0) {
      const midi = (OPEN_STRING_MIDI[s] ?? 40) + f;
      const rel = (((midi % 12) - keyPc) + 12) % 12;
      const d = DEGREE_NUM_BY_SEMI[rel] ?? '1';
      if (!degs.includes(d)) degs.push(d);
    }
  }
  const pool = degs.length >= 3 ? degs : ['1', '3', '5', '3'];
  const n0 = pool[0];
  const n1 = pool[1 % pool.length];
  const n2 = pool[2 % pool.length];
  const n3 = pool[(1 + (barOffset % 2)) % pool.length];
  if (beats === 3) return `${n0} ${n1} ${n2}`;
  return barOffset % 4 === 3 ? `${n0} ${n2} ${n1} -` : `${n0} ${n1} ${n2} ${n3}`;
}

/** Key-diatonic chord helpers for authentic Pre-Chorus / Interlude / Outro progressions */
interface KeyPalette {
  I: string;
  ii: string;
  iii: string;
  IV: string;
  V: string;
  Vsus: string;
  V7: string;
  vi: string;
  slash5: string;
}

const KEY_PALETTES: Record<string, KeyPalette> = {
  C: { I: 'C', ii: 'Dm7', iii: 'Em7', IV: 'Fmaj7', V: 'G', Vsus: 'G7sus4', V7: 'G7', vi: 'Am7', slash5: 'G/B' },
  G: { I: 'G', ii: 'Am7', iii: 'Bm7', IV: 'Cadd9', V: 'D', Vsus: 'D7sus4', V7: 'D7', vi: 'Em7', slash5: 'D/F#' },
  D: { I: 'D', ii: 'Em7', iii: 'F#m', IV: 'G', V: 'A', Vsus: 'Asus4', V7: 'A7', vi: 'Bm7', slash5: 'A/C#' },
  A: { I: 'A', ii: 'Bm7', iii: 'C#m', IV: 'D', V: 'E', Vsus: 'Esus4', V7: 'E7', vi: 'F#m', slash5: 'E/G#' },
  E: { I: 'E', ii: 'F#m', iii: 'G#m', IV: 'A', V: 'B', Vsus: 'B7', V7: 'B7', vi: 'C#m', slash5: 'B' },
  F: { I: 'F', ii: 'Gm7', iii: 'Am7', IV: 'Bb', V: 'C', Vsus: 'Csus2', V7: 'C7', vi: 'Dm7', slash5: 'C' },
  Am: { I: 'Am', ii: 'Dm7', iii: 'C', IV: 'Dm7', V: 'E7', Vsus: 'Em', V7: 'E7', vi: 'Fmaj7', slash5: 'Am/G' },
  Em: { I: 'Em', ii: 'Am7', iii: 'G', IV: 'Am7', V: 'B7', Vsus: 'Bm7', V7: 'B7', vi: 'Cadd9', slash5: 'D/F#' },
  Dm: { I: 'Dm', ii: 'Gm7', iii: 'F', IV: 'Gm7', V: 'A7', Vsus: 'Asus4', V7: 'A7', vi: 'Bb', slash5: 'C' },
};

function getPaletteForKey(key: string): KeyPalette {
  const clean = key.trim();
  if (KEY_PALETTES[clean]) return KEY_PALETTES[clean];
  if (/m$/i.test(clean)) return KEY_PALETTES.Am;
  return KEY_PALETTES.C;
}

export interface FullSongSpec {
  key: string;
  timeSig: '4/4' | '3/4';
  cat: 'kids' | 'folk' | 'pop' | 'classical' | 'rock' | 'western' | 'jazz';
  /** Core 8-bar verse/main chord loop */
  coreChords: string[];
  /** Optional explicit chorus 8-bar loop; auto-derived diatonically if omitted */
  chorusChords?: string[];
  /** Optional explicit pre-chorus 4-bar bridge; auto-derived if omitted */
  preChorusChords?: string[];
  /** Optional explicit intro 4 bars; auto-derived if omitted */
  introChords?: string[];
  /** Optional short form for kids / classical etudes (still 24-32 bars across 4 sections!) */
  compactForm?: boolean;
}

/**
 * Expand a song's factual chord DNA into a complete 32–48 bar multi-section SongSection[]
 * (前奏 Intro -> 主歌 A -> 预副歌 -> 副歌 Chorus 1 -> 间奏 -> 主歌 B -> 副歌 Chorus 2 -> 尾奏 Outro).
 */
export function buildFullSongSections(spec: FullSongSpec): SongSection[] {
  const { key, timeSig, cat } = spec;
  const beats = timeSig === '3/4' ? 3 : 4;
  const pal = getPaletteForKey(key);
  const core = spec.coreChords.length >= 4 ? spec.coreChords : [pal.I, pal.V, pal.vi, pal.IV, pal.I, pal.V, pal.ii, pal.V7];
  const core8 = core.length >= 8 ? core.slice(0, 8) : [...core, ...core].slice(0, 8);

  const isWaltz = timeSig === '3/4';
  const isRock = cat === 'rock';
  const isJazz = cat === 'jazz';
  const isClassical = cat === 'classical';
  const isKids = cat === 'kids';

  const introStyle: SectionPlayStyle = isRock ? 'strum-rock' : isWaltz ? 'arp-waltz' : 'arp-532132';
  const verseStyle: SectionPlayStyle = isRock
    ? 'strum-rock'
    : isJazz
      ? 'strum-jazz'
      : isWaltz
        ? 'arp-waltz'
        : isClassical
          ? 'arp-532132'
          : 'arp-53231323';
  const preStyle: SectionPlayStyle = isRock
    ? 'strum-rock'
    : isWaltz
      ? 'strum-waltz'
      : isJazz
        ? 'strum-jazz'
        : 'arp-532132';
  const chorusStyle: SectionPlayStyle = isRock
    ? 'strum-rock'
    : isJazz
      ? 'strum-jazz'
      : isWaltz
        ? 'strum-waltz'
        : isClassical
          ? 'arp-53231323'
          : cat === 'pop' || cat === 'western'
            ? 'strum-pop'
            : 'strum-folk';

  // Derive musically coherent Intro, Pre-Chorus, Chorus, Interlude, Outro progressions
  const intro = spec.introChords ?? core8.slice(0, 4);

  const preChorus = spec.preChorusChords ?? (
    isRock
      ? [core8[2] || pal.IV, core8[3] || pal.V, core8[0] || pal.I, core8[3] || pal.V]
      : [pal.IV, pal.V, pal.iii, pal.vi, pal.ii, pal.IV, pal.Vsus, pal.V7].slice(0, 4)
  );

  // Chorus uses classic high-energy functional lift (4-5-3-6-2-5-1 or core variant with V7 push)
  const chorus = spec.chorusChords ?? (
    isRock || isKids || isJazz
      ? [...core8.slice(0, 6), core8[6] || pal.ii, core8[7] || pal.V]
      : [
          pal.IV, pal.V, pal.iii, pal.vi,
          pal.ii, pal.V7, pal.I, pal.V,
        ]
  );

  const interlude = [core8[0], core8[1], core8[2], core8[3]];
  const outro = [core8[4] || pal.IV, core8[5] || pal.I, core8[6] || pal.ii, pal.I];

  let barCursor = 1;
  const mkMeasures = (chords: string[], startTag?: { zh: string; en: string }, endTag?: { zh: string; en: string }): MeasureData[] =>
    chords.map((chord, idx) => {
      const m: MeasureData = {
        bar: barCursor++,
        chord,
        roman: computeRomanForKey(chord, key),
        jianpu: buildJianpuGuide(chord, key, beats, idx),
        beats,
      };
      if (idx === 0 && startTag) {
        m.tagZh = startTag.zh;
        m.tagEn = startTag.en;
      } else if (idx === chords.length - 1 && endTag) {
        m.tagZh = endTag.zh;
        m.tagEn = endTag.en;
      }
      return m;
    });

  if (spec.compactForm || isKids || isClassical) {
    // 28–32 bars across 4 clear complete stages (Intro -> Verse A -> Chorus B -> Finale Outro)
    return [
      {
        id: 'intro',
        nameZh: '前奏 · 确立律动',
        nameEn: 'Intro · Set the Pulse',
        summaryZh: `用「${PLAY_STYLE_META[introStyle].labelZh}」轻柔引出主题调性与呼吸感。`,
        summaryEn: `Establish the pulse cleanly with ${PLAY_STYLE_META[introStyle].labelEn}.`,
        playStyle: introStyle,
        rhythmHintZh: PLAY_STYLE_META[introStyle].patternText,
        rhythmHintEn: PLAY_STYLE_META[introStyle].patternText,
        measures: mkMeasures(intro, { zh: '前奏起手', en: 'Intro' }),
      },
      {
        id: 'verse1',
        nameZh: 'A 段 · 主题完整陈述',
        nameEn: 'Section A · Main Theme',
        summaryZh: `完整 8 小节主题进行，稳住拍点与左手锚点换和弦。`,
        summaryEn: `Full 8-bar main theme focusing on clean chord changes.`,
        playStyle: verseStyle,
        rhythmHintZh: PLAY_STYLE_META[verseStyle].patternText,
        rhythmHintEn: PLAY_STYLE_META[verseStyle].patternText,
        measures: mkMeasures(core8, { zh: '主旋律进', en: 'Theme A' }, { zh: '自然过渡', en: 'Turnaround' }),
      },
      {
        id: 'chorus1',
        nameZh: 'B 段 · 情绪推进与色彩变化',
        nameEn: 'Section B · Bright Expansion',
        summaryZh: `切换「${PLAY_STYLE_META[chorusStyle].labelZh}」，拉开强弱层次推向高潮。`,
        summaryEn: `Lift dynamics with ${PLAY_STYLE_META[chorusStyle].labelEn}.`,
        playStyle: chorusStyle,
        rhythmHintZh: PLAY_STYLE_META[chorusStyle].patternText,
        rhythmHintEn: PLAY_STYLE_META[chorusStyle].patternText,
        measures: mkMeasures(chorus, { zh: '饱满推进', en: 'Section B' }, { zh: '准备再现', en: 'Lift' }),
      },
      {
        id: 'outro',
        nameZh: '再现与尾奏 · 圆满落幕',
        nameEn: 'Reprise & Outro · Clean Finish',
        summaryZh: `回到核心和声后放慢呼吸，在主和弦 ${pal.I} 上温柔延音收尾。`,
        summaryEn: `Return home and resolve cleanly on ${pal.I}.`,
        playStyle: 'sustained',
        rhythmHintZh: PLAY_STYLE_META.sustained.patternText,
        rhythmHintEn: PLAY_STYLE_META.sustained.patternText,
        measures: mkMeasures([...core8.slice(0, 4), ...outro], { zh: '主题再现', en: 'Reprise' }, { zh: '圆满落地', en: 'Resolved' }),
      },
    ];
  }

  // Standard Full Song Form (44 bars across 7 complete musical sections!)
  return [
    {
      id: 'intro',
      nameZh: '前奏 Intro',
      nameEn: 'Intro',
      summaryZh: `前 4 小节用「${PLAY_STYLE_META[introStyle].labelZh}」建立速度与情绪氛围。`,
      summaryEn: `4-bar opening establishing groove with ${PLAY_STYLE_META[introStyle].labelEn}.`,
      playStyle: introStyle,
      rhythmHintZh: PLAY_STYLE_META[introStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[introStyle].patternText,
      measures: mkMeasures(intro, { zh: '前奏引子', en: 'Intro' }),
    },
    {
      id: 'verse1',
      nameZh: '主歌 A · 叙事铺垫',
      nameEn: 'Verse 1 · Storytelling',
      summaryZh: `右手保持「${PLAY_STYLE_META[verseStyle].labelZh}」均匀流动性，力度收敛突出人声空间。`,
      summaryEn: `Keep ${PLAY_STYLE_META[verseStyle].labelEn} steady and relaxed to leave room for the vocal.`,
      playStyle: verseStyle,
      rhythmHintZh: PLAY_STYLE_META[verseStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[verseStyle].patternText,
      measures: mkMeasures(core8, { zh: '主歌进入', en: 'Verse 1' }, { zh: '准备抬升', en: 'Pre-Lift' }),
    },
    {
      id: 'prechorus',
      nameZh: '预副歌 Pre-Chorus · 蓄力爬坡',
      nameEn: 'Pre-Chorus · Build-Up',
      summaryZh: `4 小节和声推向属和弦张力，右手最后 1 小节渐强准备切副歌！`,
      summaryEn: `4-bar tension climb into the dominant chord before chorus drop.`,
      playStyle: preStyle,
      rhythmHintZh: PLAY_STYLE_META[preStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[preStyle].patternText,
      measures: mkMeasures(preChorus, { zh: '情绪爬坡', en: 'Build' }, { zh: '属和弦蓄力', en: 'Push!' }),
    },
    {
      id: 'chorus1',
      nameZh: '副歌 Chorus 1 · 情绪爆发',
      nameEn: 'Chorus 1 · Full Release',
      summaryZh: `果断切换「${PLAY_STYLE_META[chorusStyle].labelZh}」，第 1、3 拍突出低音根音，打开动态！`,
      summaryEn: `Open up with ${PLAY_STYLE_META[chorusStyle].labelEn} for full chorus energy.`,
      playStyle: chorusStyle,
      rhythmHintZh: PLAY_STYLE_META[chorusStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[chorusStyle].patternText,
      measures: mkMeasures(chorus, { zh: '副歌爆发', en: 'Chorus!' }, { zh: '衔接间奏', en: 'To Interlude' }),
    },
    {
      id: 'interlude',
      nameZh: '间奏 Interlude · 过渡呼吸',
      nameEn: 'Interlude · Breathing Space',
      summaryZh: `收回力度切回清澈分解，给第二段主歌留出明暗对比。`,
      summaryEn: `Pull dynamics back into clean arpeggios before Verse 2.`,
      playStyle: introStyle,
      rhythmHintZh: PLAY_STYLE_META[introStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[introStyle].patternText,
      measures: mkMeasures(interlude, { zh: '间奏过渡', en: 'Interlude' }),
    },
    {
      id: 'verse2',
      nameZh: '主歌 B + 终极副歌 · 全曲高潮',
      nameEn: 'Verse 2 & Final Chorus',
      summaryZh: `前 4 小节紧凑递进，后 8 小节切回高燃「${PLAY_STYLE_META[chorusStyle].labelZh}」推向全曲顶点！`,
      summaryEn: `Compact Verse 2 turnaround launching straight into the final climactic chorus.`,
      playStyle: chorusStyle,
      rhythmHintZh: PLAY_STYLE_META[chorusStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[chorusStyle].patternText,
      measures: mkMeasures(
        [...core8.slice(0, 4), ...chorus],
        { zh: '二段递进', en: 'Verse 2' },
        { zh: '高潮收束', en: 'Climax' }
      ),
    },
    {
      id: 'outro',
      nameZh: '尾奏 Outro · 渐弱收尾',
      nameEn: 'Outro · Gentle Cadence',
      summaryZh: `最后 4 小节放慢手速，用轻柔琶音稳稳落回主和弦 ${pal.I}。`,
      summaryEn: `Ease tempo slightly and let the final ${pal.I} ring out warmly.`,
      playStyle: 'sustained',
      rhythmHintZh: PLAY_STYLE_META.sustained.patternText,
      rhythmHintEn: PLAY_STYLE_META.sustained.patternText,
      measures: mkMeasures(outro, { zh: '尾奏渐弱', en: 'Outro' }, { zh: '圆满落地', en: 'Finish' }),
    },
  ];
}

/** Pick active bass & upper strings of a chord cleanly */
function getChordVoicingStrings(chordName: string): {
  bass: number;
  playable: TabNoteItem[];
  byString: Map<number, TabNoteItem>;
} {
  const ch = findChordByName(chordName);
  const playable: TabNoteItem[] = [];
  const byString = new Map<number, TabNoteItem>();
  for (let s = 0; s < 6; s++) {
    const f = ch.frets[s];
    if (f >= 0) {
      const item: TabNoteItem = { s, f, finger: ch.fingers[s] || undefined };
      playable.push(item);
      byString.set(s, item);
    }
  }
  const bass = playable.length > 0 ? playable[0].s : 0;
  return { bass, playable, byString };
}

function resolveStringNote(byString: Map<number, TabNoteItem>, playable: TabNoteItem[], wantedS: number): TabNoteItem {
  const exact = byString.get(wantedS);
  if (exact) return exact;
  // Nearest playable string fallback
  let best = playable[0] ?? { s: 0, f: 0 };
  let bestDist = 99;
  for (const item of playable) {
    const d = Math.abs(item.s - wantedS);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

/**
 * Convert a single MeasureData + SectionPlayStyle into authentic 6-line TAB events
 * with exact guitar string/fret numbers, chord headers, section badges & strum directions.
 */
export function buildMeasureTabEvents(
  m: MeasureData,
  playStyle: SectionPlayStyle,
  measureIndex: number,
  sectionBadge?: string
): TabNoteEvent[] {
  const { bass, playable, byString } = getChordVoicingStrings(m.chord);
  const bassNote = resolveStringNote(byString, playable, bass);
  const s3 = resolveStringNote(byString, playable, 3); // 3G
  const s2 = resolveStringNote(byString, playable, 4); // 2B
  const s1 = resolveStringNote(byString, playable, 5); // 1e
  const top3 = playable.filter((n) => n.s >= 3);
  const fullStack = playable.length > 0 ? playable : [bassNote];
  const highStack = top3.length >= 2 ? top3 : fullStack.slice(-Math.min(3, fullStack.length));
  const lowStack = fullStack.slice(0, Math.min(3, fullStack.length));

  const tagFirst = (ev: TabNoteEvent): TabNoteEvent => ({
    ...ev,
    chordName: m.chord,
    sectionTag: sectionBadge,
    barNumber: m.bar,
    measureIndex,
  });

  const tagRest = (ev: TabNoteEvent): TabNoteEvent => ({
    ...ev,
    barNumber: m.bar,
    measureIndex,
  });

  const beats = m.beats === 3 ? 3 : 4;

  // 1. 3/4 Waltz Arpeggio (6 eighth-notes = 3 beats: P - 3 - 2&1 - 3 - 2&1 - 3)
  if (playStyle === 'arp-waltz' || (beats === 3 && playStyle.startsWith('arp'))) {
    const evs: TabNoteEvent[] = [
      { notes: [bassNote], label: 'P', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s2, s1], label: '21', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s2, s1], label: '21', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 2. 3/4 Waltz Strum (P - ↓ - ↓ ↑)
  if (playStyle === 'strum-waltz' || (beats === 3 && playStyle.startsWith('strum'))) {
    const evs: TabNoteEvent[] = [
      { notes: [bassNote], label: 'P', beats: 1, strumDir: 'D' },
      { notes: highStack, label: '↓', beats: 1, strumDir: 'D' },
      { notes: highStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 3. Sustained / Intro-Outro gentle ring-out (P - 3 - 2 - 1 quarter notes)
  if (playStyle === 'sustained') {
    const evs: TabNoteEvent[] =
      beats === 3
        ? [
            { notes: [bassNote], label: 'P', beats: 1 },
            { notes: [s3], label: '3', beats: 1 },
            { notes: [s2, s1], label: '21', beats: 1 },
          ]
        : [
            { notes: [bassNote], label: 'P', beats: 1 },
            { notes: [s3], label: '3', beats: 1 },
            { notes: [s2], label: '2', beats: 1 },
            { notes: [s1], label: '1', beats: 1 },
          ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 4. 4/4 Classic 53231323 Folk Arpeggio (8 eighth-notes)
  if (playStyle === 'arp-53231323') {
    const evs: TabNoteEvent[] = [
      { notes: [bassNote], label: 'P', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s2], label: '2', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s1], label: '1', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s2], label: '2', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 5. 4/4 Gentle Ballad Arpeggio (P(1) - 3(0.5) - 2(0.5) - 1(1) - 2(0.5) - 3(0.5))
  if (playStyle === 'arp-532132') {
    const evs: TabNoteEvent[] = [
      { notes: [bassNote], label: 'P', beats: 1 },
      { notes: [s3], label: '3', beats: 0.5 },
      { notes: [s2], label: '2', beats: 0.5 },
      { notes: [s1], label: '1', beats: 1 },
      { notes: [s2], label: '2', beats: 0.5 },
      { notes: [s3], label: '3', beats: 0.5 },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 6. 4/4 Folk Golden Strum: ↓(1) - ↓(0.5) ↑(0.5) - ~(0.5) ↑(0.5) - ↓(0.5) ↑(0.5)
  if (playStyle === 'strum-folk') {
    const evs: TabNoteEvent[] = [
      { notes: fullStack, label: '↓', beats: 1, strumDir: 'D' },
      { notes: highStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
      { notes: [], label: '~', beats: 0.5, rest: true, strumDir: '~' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
      { notes: fullStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 7. 4/4 Pop Groove Strum with beat-3 chuck: ↓(1) - ↓(0.5) ↑(0.5) - ×(1) - ↓(0.5) ↑(0.5)
  if (playStyle === 'strum-pop') {
    const mutedHigh = highStack.map((n) => ({ ...n, muted: true }));
    const evs: TabNoteEvent[] = [
      { notes: fullStack, label: '↓', beats: 1, strumDir: 'D' },
      { notes: highStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
      { notes: mutedHigh, label: '×', beats: 1, strumDir: 'X', tech: '切音' },
      { notes: fullStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 8. 4/4 Rock Driving 8ths (Accent 1 & 2.5, Palm-Mute chugs)
  if (playStyle === 'strum-rock') {
    const pmLow = lowStack.map((n) => ({ ...n, muted: true }));
    const evs: TabNoteEvent[] = [
      { notes: lowStack, label: '↓', beats: 0.5, strumDir: 'D', tech: '重' },
      { notes: pmLow, label: '↓', beats: 0.5, strumDir: 'D', tech: 'PM' },
      { notes: pmLow, label: '↓', beats: 0.5, strumDir: 'D', tech: 'PM' },
      { notes: lowStack, label: '↓', beats: 0.5, strumDir: 'D', tech: '重' },
      { notes: pmLow, label: '↓', beats: 0.5, strumDir: 'D', tech: 'PM' },
      { notes: pmLow, label: '↓', beats: 0.5, strumDir: 'D', tech: 'PM' },
      { notes: fullStack, label: '↓', beats: 0.5, strumDir: 'D' },
      { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
    ];
    return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
  }

  // 9. Jazz Comping (↓(1) - ×(0.5) ↑(0.5) - ↓(1.5) - ↑(0.5))
  const mutedMid = highStack.map((n) => ({ ...n, muted: true }));
  const evs: TabNoteEvent[] = [
    { notes: fullStack, label: '↓', beats: 1, strumDir: 'D' },
    { notes: mutedMid, label: '×', beats: 0.5, strumDir: 'X' },
    { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
    { notes: fullStack, label: '↓', beats: 1.5, strumDir: 'D' },
    { notes: highStack, label: '↑', beats: 0.5, strumDir: 'U' },
  ];
  return evs.map((e, i) => (i === 0 ? tagFirst(e) : tagRest(e)));
}

/** Infer default playStyle if a legacy/custom SongSection doesn't specify one */
export function resolveSectionPlayStyle(section: SongSection, song: SongItem, sectionIdx: number): SectionPlayStyle {
  if (section.playStyle) return section.playStyle;
  if (song.timeSig === '3/4') {
    return sectionIdx % 2 === 1 ? 'strum-waltz' : 'arp-waltz';
  }
  const nm = `${section.nameZh} ${section.nameEn}`.toLowerCase();
  if (nm.includes('摇滚') || nm.includes('riff') || nm.includes('rock') || song.genreZh.includes('摇滚') || song.genreZh.includes('电吉他')) {
    return 'strum-rock';
  }
  if (nm.includes('爵士') || nm.includes('布鲁斯') || song.genreZh.includes('爵士')) {
    return 'strum-jazz';
  }
  if (nm.includes('尾奏') || nm.includes('outro') || nm.includes('收尾')) {
    return 'sustained';
  }
  if (nm.includes('副歌') || nm.includes('chorus') || nm.includes('高潮') || nm.includes('扫弦')) {
    return 'strum-folk';
  }
  if (nm.includes('前奏') || nm.includes('intro') || nm.includes('间奏')) {
    return 'arp-532132';
  }
  return 'arp-53231323';
}

/** Short clean badge text for scrolling TAB section markers */
function shortSectionBadge(nameZh: string): string {
  const first = nameZh.split(/[·•\s]+/)[0]?.trim() || nameZh;
  return first.slice(0, 6);
}

/** Synthesize full-song scrolling TAB event stream + measure index lookup */
export function buildSongTabTimeline(song: SongItem): {
  events: TabNoteEvent[];
  measureStartEventIdx: number[];
  sectionStartEventIdx: number[];
  sectionEndEventIdx: number[];
} {
  const events: TabNoteEvent[] = [];
  const measureStartEventIdx: number[] = [];
  const sectionStartEventIdx: number[] = [];
  const sectionEndEventIdx: number[] = [];

  let flatMeasureIdx = 0;
  song.sections.forEach((sec, sIdx) => {
    const style = resolveSectionPlayStyle(sec, song, sIdx);
    sectionStartEventIdx.push(events.length);
    sec.measures.forEach((m, mIdx) => {
      measureStartEventIdx.push(events.length);
      const badge = mIdx === 0 ? shortSectionBadge(sec.nameZh) : undefined;
      const barEvs = buildMeasureTabEvents(m, style, flatMeasureIdx, badge);
      events.push(...barEvs);
      flatMeasureIdx++;
    });
    sectionEndEventIdx.push(Math.max(0, events.length - 1));
  });

  return { events, measureStartEventIdx, sectionStartEventIdx, sectionEndEventIdx };
}

/** Play one TabNoteEvent cleanly using the Karplus-Strong guitar synthesizer */
export function playTabNoteEvent(ev: TabNoteEvent, capo: number, voice: GuitarVoice): void {
  if (ev.rest || ev.notes.length === 0) return;

  if (ev.strumDir === 'X') {
    const frets = [-1, -1, -1, -1, -1, -1];
    ev.notes.forEach((n) => {
      if (n.s >= 0 && n.s < 6) frets[n.s] = Math.max(0, n.f + capo);
    });
    guitarSynth.playMutedStrum(frets, { volume: 0.48, voice, style: 'chuck' });
    return;
  }

  if (ev.strumDir === 'D' || ev.strumDir === 'U') {
    const isMuted = ev.notes.every((n) => n.muted);
    const ordered = ev.strumDir === 'U' ? [...ev.notes].reverse() : ev.notes;
    ordered.forEach((n, idx) => {
      const midi = (OPEN_STRING_MIDI[n.s] ?? 40) + n.f + capo;
      guitarSynth.playNote(midi, {
        delaySec: idx * 0.014,
        volume: isMuted ? 0.34 : ev.tech === '重' ? 0.56 : 0.42,
        muted: isMuted,
        voice,
      });
    });
    return;
  }

  // Arpeggio / fingerpick / pinch
  ev.notes.forEach((n, idx) => {
    const midi = (OPEN_STRING_MIDI[n.s] ?? 40) + n.f + capo;
    guitarSynth.playNote(midi, {
      delaySec: idx * 0.008,
      volume: n.s <= 2 ? 0.54 : 0.46,
      muted: Boolean(n.muted),
      voice,
    });
  });
}
