export type BoardMode = 'guitar' | 'stem';
export type BoardStyle = 'chalk' | 'notebook' | 'whiteboard' | 'lab';

export interface QuickCheck {
  question: string;
  hint: string;
  answer: string;
}

export interface FollowUpPayload {
  question: string;
  previousProblem: string;
  previousAnswer: string;
  previousSteps: { stepNo: number; title: string; formula: string; plainExplain: string }[];
}

export interface MathGraphCurve {
  kind: 'linear' | 'quadratic' | 'inverse' | 'sin' | 'cos' | 'exp';
  label: string;
  a: number;
  b?: number;
  c?: number;
  d?: number;
  color?: 'blue' | 'orange' | 'green' | 'purple' | 'red';
}

export interface MathGraphKeyPoint {
  x: number;
  y: number;
  label: string;
  color?: 'red' | 'blue' | 'green' | 'orange';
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
      kind: 'physics_forces';
      caption: string;
      scene: 'flat' | 'incline' | 'buoyancy';
      objectLabel: string;
      forces: {
        dir: 'up' | 'down' | 'left' | 'right' | 'up_right' | 'down_left';
        label: string;
        color?: 'red' | 'blue' | 'green' | 'orange' | 'purple';
      }[];
      summaryFormula: string;
    }
  | {
      kind: 'physics_circuit';
      caption: string;
      topology: 'single' | 'series' | 'parallel';
      voltageLabel: string;
      components: { name: string; value: string; extra?: string }[];
      summaryFormula: string;
    }
  | {
      kind: 'chem_equation';
      caption: string;
      reactants: { coef?: string; formula: string; name?: string }[];
      condition?: string;
      products: { coef?: string; formula: string; name?: string; mark?: '↑' | '↓' | '' }[];
      atomCheck: string;
      massRatioNote?: string;
    }
  | {
      kind: 'math_graph';
      caption: string;
      xRange: [number, number];
      yRange: [number, number];
      curves: MathGraphCurve[];
      keyPoints?: MathGraphKeyPoint[];
      axisOfSymmetryX?: number;
      highlightFormula: string;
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
  followUpNote?: string;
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
