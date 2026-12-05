export type BoardMode = 'guitar' | 'stem';
export type BoardStyle = 'chalk' | 'notebook' | 'whiteboard' | 'lab';

export interface QuickCheck {
  question: string;
  hint: string;
  answer: string;
}

/**
 * v2 Living Interactive Theater Lesson:
 * Renders a bespoke, self-contained 60fps interactive HTML5 Canvas/SVG micro-theater
 * inside a sandboxed iframe (with zero external CDN dependencies).
 */
export interface BoardLesson {
  id?: string;
  version?: 1 | 2;
  mode: BoardMode;
  subject: string;
  title: string;
  recommendedStyle: BoardStyle;
  problemStatement: string;
  keyInsight: string;
  finalAnswer: string;
  memoryTip: string;
  htmlCode?: string; // v2 bespoke interactive 60fps HTML5 theater
  quickCheck?: QuickCheck;
  createdAt?: string;
  views?: number;
  // Optional legacy v1 fields for backwards compatibility with older D1 links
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
