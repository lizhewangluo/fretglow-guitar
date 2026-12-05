export type BoardMode = 'guitar' | 'stem';
export type BoardStyle = 'chalk' | 'notebook' | 'whiteboard' | 'lab';
export type HighlightTone = 'default' | 'accent' | 'cyan' | 'amber' | 'green';

export interface BoardLine {
  text: string;
  latex?: string;
  tone?: HighlightTone;
}

export interface BoardStep {
  id: string;
  badge: string;
  heading: string;
  boardLines: BoardLine[];
  spokenZh: string;
  durationSec: number;
  revealLevel: number; // 0..4 progressive diagram reveal
  callout?: string;
}

export interface GeometryPoint {
  id: string;
  x: number; // normalized 0..100
  y: number; // normalized 0..100
  label?: string;
  revealAt?: number;
}

export interface GeometrySegment {
  from: string;
  to: string;
  dashed?: boolean;
  tone?: HighlightTone;
  label?: string;
  revealAt?: number;
}

export interface BarSegment {
  label: string;
  valueLabel: string;
  units: number; // relative length 1..10
  tone?: HighlightTone;
  revealAt?: number;
}

export interface FretDot {
  stringIdx: number; // 1 (high E) .. 6 (low E)
  fret: number; // 0 (open) .. 7
  finger?: string; // '1' | '2' | '3' | '4' | 'O' | 'X'
  note?: string;
  tone?: HighlightTone;
  revealAt?: number;
}

export interface RhythmBeat {
  label: string; // '1', '&', '2', '&', '3', '&', '4', '&'
  action: 'D' | 'U' | 'P' | '-' | 'X'; // Down, Up, Pluck, Rest, Mute
  detail?: string; // e.g. '5弦' or '全扫'
  accent?: boolean;
  revealAt?: number;
}

export interface ChemBridge {
  reactantText: string;
  productText: string;
  equationLatex: string;
  lossLabel: string; // blue
  gainLabel: string; // red
  note?: string;
}

export type BoardDiagram =
  | {
      kind: 'guitar-fretboard';
      title: string;
      baseFret?: number;
      dots: FretDot[];
      caption?: string;
    }
  | {
      kind: 'guitar-rhythm';
      title: string;
      timeSig?: string;
      chords?: string[];
      beats: RhythmBeat[];
      caption?: string;
    }
  | {
      kind: 'math-geometry';
      title: string;
      points: GeometryPoint[];
      segments: GeometrySegment[];
      rightAngleAt?: string;
      caption?: string;
    }
  | {
      kind: 'math-bar';
      title: string;
      totalLabel?: string;
      rows: { rowLabel: string; bars: BarSegment[] }[];
      caption?: string;
    }
  | {
      kind: 'chem-equation';
      title: string;
      bridge: ChemBridge;
      caption?: string;
    };

export interface QuickCheck {
  question: string;
  hint: string;
  answer: string;
}

export interface BoardLesson {
  id?: string;
  mode: BoardMode;
  subject: string;
  title: string;
  recommendedStyle: BoardStyle;
  problemStatement: string;
  keyClues: string[];
  diagram: BoardDiagram;
  steps: BoardStep[];
  finalAnswer: string;
  memoryTip: string;
  quickCheck?: QuickCheck;
  createdAt?: string;
  views?: number;
}

export interface BoardLessonSummary {
  id: string;
  mode: BoardMode;
  subject: string;
  title: string;
  board_style: BoardStyle;
  creator_name: string;
  views: number;
  created_at: string;
}
