export type MathGameId =
  | 'ten-blocks'
  | 'choco-dist'
  | 'pizza-fraction'
  | 'area-scissors'
  | 'balance-equation'
  | 'gear-clock'
  | 'chicken-farm'
  | 'train-dispatch'
  | 'cube-fold-3d'
  | 'circle-melon';

export type GradeFilter = 'all' | '1-2' | '3-4' | '5-6';

export type RecordFrameMode = 'off' | '9:16' | '16:9';

export interface MathLevelMeta {
  level: 1 | 2 | 3;
  badge: string;
  title: string;
  goalText: string;
  isBoss?: boolean;
}

export interface MathGameMeta {
  id: MathGameId;
  emoji: string;
  title: string;
  shortTitle: string;
  gradeLabel: string;
  gradeGroup: '1-2' | '3-4' | '5-6';
  topic: string;
  abilityDimension: '数感运算' | '空间几何' | '逻辑推理' | '代数思维' | '应用建模';
  hookTagline: string;
  cpaPrinciple: string;
  mnemonic: string;
  accentFrom: string;
  accentTo: string;
  batch: 1 | 2;
  ready: boolean;
  levels: [MathLevelMeta, MathLevelMeta, MathLevelMeta];
}

export interface MathBrandConfig {
  brandName: string;
  brandSubtitle: string;
  logoEmoji: string;
  teacherName: string;
  teacherTitle: string;
  wechatId: string;
  qrImageDataUrl: string;
  offerTitle: string;
  offerPrice: string;
  offerOriginalPrice: string;
  offerHighlights: string[];
  ctaText: string;
  freeLevelCount: number;
  unlockCodes?: string[];
  adminPasscode?: string;
  updatedAt?: string;
}

export interface MathProgressState {
  studentName: string;
  studentGrade: string;
  unlockedAll: boolean;
  unlockedCode?: string;
  /** Key: `${gameId}:${level}`, Value: stars earned (1-3) */
  clearedLevels: Record<string, number>;
}

export interface MathLeadRow {
  id: string;
  student_name: string;
  grade: string;
  parent_contact: string;
  score_summary: string;
  created_at: string;
}

export interface GameEngineProps {
  level: 1 | 2 | 3;
  onLevelComplete: (summary: { formulaText: string; praiseText: string; stars?: number }) => void;
  onProblemReset?: () => void;
  recordMode?: RecordFrameMode;
}
