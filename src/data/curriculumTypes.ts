import type { GuitarVoice } from '../audio/guitarSynth';
import type { DrillCategory } from './drills';

export type CurriculumTrackId = 'acoustic' | 'electric';

export interface CurriculumStep {
  titleZh: string;
  titleEn: string;
  bodyZh: string;
  bodyEn: string;
}

export interface CurriculumActionLink {
  labelZh: string;
  labelEn: string;
  to: string;
  kind: 'drill' | 'tool' | 'song' | 'studio';
}

export interface TabNoteItem {
  /** 0 = 6E (thickest) .. 5 = 1e (thinnest) */
  s: number;
  f: number;
  finger?: number;
  harmonic?: 5 | 7 | 12;
  muted?: boolean;
}

export interface TabNoteEvent {
  notes: TabNoteItem[];
  label: string;
  sub?: string;
  /** Beat duration in quarter notes (0.25=16th, 0.33=triplet, 0.5=8th, 1=qtr, 1.5=dotted qtr, 2=half, 4=whole) */
  beats: number;
  rest?: boolean;
  tech?: string;
  /** Optional chord symbol displayed at the start of a measure on song-mode scrolling TAB */
  chordName?: string;
  /** Optional section badge (e.g. 前奏 / 主歌 / 副歌 / 尾奏) displayed at section start */
  sectionTag?: string;
  /** Optional strumming direction indicator for chord strumming bars */
  strumDir?: 'D' | 'U' | 'X' | '~';
  /** Original 1-based measure number in the song (keeps bar numbers accurate when viewing a single section) */
  barNumber?: number;
  /** Zero-based flat measure index in the song for instant playhead <-> measure sync */
  measureIndex?: number;
}

export interface TabMelodyPreset {
  id: string;
  labelZh: string;
  labelEn: string;
  bpm: number;
  timeSig: '4/4' | '3/4';
  fretRange: [number, number];
  hintZh: string;
  hintEn: string;
  events: TabNoteEvent[];
}

export type PickingSlotToken =
  | { kind: 'bass'; finger: 'P' }
  | { kind: 'string'; stringNum: 1 | 2 | 3 | 4 | 5 | 6; finger: 'P' | 'i' | 'm' | 'a' }
  | { kind: 'pinch'; strings: ('bass' | 1 | 2 | 3 | 4 | 5 | 6)[]; label: string; finger: string }
  | { kind: 'slap'; label: string }
  | { kind: 'tie' }
  | { kind: 'rest' };

export interface PickingPreset {
  id: string;
  labelZh: string;
  labelEn: string;
  bpm: number;
  subdivision: 8 | 16;
  chords: string[];
  hintZh: string;
  hintEn: string;
  slots: PickingSlotToken[];
}

export type StrumSlotCode = 'D' | 'D>' | 'U' | 'U>' | 'C' | 'X' | 'S' | 'B' | '~' | '.';

export interface StrumPreset {
  id: string;
  labelZh: string;
  labelEn: string;
  bpm: number;
  subdivision: 8 | 16;
  chords: string[];
  slideFromChord?: string;
  palmMuteStyle?: boolean;
  hintZh: string;
  hintEn: string;
  slots: StrumSlotCode[];
}

export interface FretboardDot {
  s: number; // 0=6E..5=1e
  f: number;
  label: string;
  role: 'root' | 'chord' | 'scale' | 'blue' | 'ext';
}

export interface ChordScalePreset {
  id: string;
  labelZh: string;
  labelEn: string;
  bpm: number;
  chords: { label: string; chord: string; playMode?: 'strum' | 'arpeggio' }[];
  fretRange?: [number, number];
  dots?: FretboardDot[];
  hintZh: string;
  hintEn: string;
}

export type LessonExercise =
  | { kind: 'tab-melody'; presets: TabMelodyPreset[] }
  | { kind: 'picking-grid'; presets: PickingPreset[] }
  | { kind: 'strum-groove'; presets: StrumPreset[] }
  | { kind: 'chord-scale-lab'; presets: ChordScalePreset[] };

export interface CurriculumLesson {
  id: string;
  trackId: CurriculumTrackId;
  stageId: string;
  lessonNumber: number;
  shortTitleZh: string;
  shortTitleEn: string;
  titleZh: string;
  titleEn: string;
  badgeTagZh: string;
  badgeTagEn: string;
  epRef?: string;
  difficulty: 1 | 2 | 3;
  durationMin: number;
  recommendedVoice: GuitarVoice;
  practiceCategory: DrillCategory;
  goalZh: string;
  goalEn: string;
  memoryHackZh: string;
  memoryHackEn: string;
  steps: CurriculumStep[];
  commonMistakeZh: string;
  commonMistakeEn: string;
  practiceTargetZh: string;
  practiceTargetEn: string;
  featuredChords: string[];
  exercise: LessonExercise;
  actions: CurriculumActionLink[];
  aiCoachPromptZh: string;
}

export interface CurriculumStage {
  id: string;
  trackId: CurriculumTrackId;
  stageIndex: number;
  badgeZh: string;
  badgeEn: string;
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  accentColor: string;
}

export interface CurriculumTrack {
  id: CurriculumTrackId;
  titleZh: string;
  titleEn: string;
  shortLabelZh: string;
  shortLabelEn: string;
  subtitleZh: string;
  subtitleEn: string;
  gradient: string;
  defaultVoice: GuitarVoice;
}
