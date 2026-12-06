export type BoardMode = 'guitar' | 'stem';
export type BoardStyle = 'chalk' | 'notebook' | 'whiteboard' | 'lab';

export interface QuickCheck {
  question: string;
  hint: string;
  answer: string;
}

export interface TutorStepItem {
  stepNo: number;
  title: string;
  formula: string;
  plainExplain: string;
  why?: string;
}

export type VisualDiagramSpec =
  | {
      kind: 'bar_model';
      caption: string;
      bars: {
        label: string;
        value: number;
        display: string;
        color?: 'blue' | 'orange' | 'green' | 'purple' | 'red';
        note?: string;
      }[];
      footerNote?: string;
    }
  | {
      kind: 'balance';
      caption: string;
      leftText: string;
      rightText: string;
      actionHint: string;
      resultText: string;
    }
  | {
      kind: 'geometry';
      caption: string;
      shape: 'rect' | 'right_triangle';
      aLabel: string;
      bLabel: string;
      cLabel?: string;
      hLabel?: string;
      highlightFormula: string;
    }
  | {
      kind: 'guitar_chords';
      caption: string;
      chords: { name: string; tip?: string }[];
      practiceTip?: string;
    }
  | {
      kind: 'flow_cards';
      caption: string;
      nodes: { badge: string; text: string; tone?: 'blue' | 'orange' | 'green' | 'purple' }[];
    };

export interface TutorGuide {
  givenItems: { label: string; value: string }[];
  targetGoal: string;
  metaphor: string;
  steps: TutorStepItem[];
  verifyCheck: string;
  commonPitfall: string;
  visual?: VisualDiagramSpec;
}

/**
 * v3 Clear Step-by-Step Tutor Whiteboard + optional handcrafted interactive theater.
 */
export interface BoardLesson {
  id?: string;
  version?: 1 | 2 | 3;
  mode: BoardMode;
  subject: string;
  title: string;
  recommendedStyle: BoardStyle;
  problemStatement: string;
  keyInsight: string;
  finalAnswer: string;
  memoryTip: string;
  tutorGuide?: TutorGuide;
  htmlCode?: string; // Optional handcrafted 60fps interactive sandbox (showcase or legacy v2)
  quickCheck?: QuickCheck;
  createdAt?: string;
  views?: number;
  simplerVersion?: boolean;
  // Legacy v1 fields for backwards compatibility with older D1 links
  keyClues?: string[];
  steps?: {
    id: string;
    badge: string;
    heading: string;
    boardLines: { text: string; latex?: string; tone?: string }[];
    spokenZh: string;
    durationSec: number;
    revealLevel: number;
    callout?: string;
  }[];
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
