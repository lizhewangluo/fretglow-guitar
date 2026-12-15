import type {
  CurriculumLesson,
  CurriculumStage,
  CurriculumTrack,
  CurriculumTrackId,
} from './curriculumTypes';
import { ACOUSTIC_SET_1_AND_2_LESSONS } from './curriculumAcoustic12';
import { ACOUSTIC_SET_3_AND_4_LESSONS } from './curriculumAcoustic34';
import { ELECTRIC_SYSTEM_LESSONS } from './curriculumElectric';

export * from './curriculumTypes';

export const CURRICULUM_TRACKS: CurriculumTrack[] = [
  {
    id: 'acoustic',
    titleZh: '系统吉他四套课 · 零基础到全指板',
    titleEn: 'Complete 4-Set Acoustic Guitar Course',
    shortLabelZh: '🎸 民谣四套课 (27关)',
    shortLabelEn: '🎸 Acoustic (27)',
    subtitleZh: '第一套单音与弹唱地基 → 第二套全调横按/七和弦/技巧 → 第三套 CAGED → 第四套音阶即兴',
    subtitleEn: 'Set 1 Single notes & grooves → Set 2 Barre, 7ths & techniques → Set 3 CAGED → Set 4 Scales & jam',
    gradient: 'linear-gradient(135deg, #1E1B2E 0%, #5B1A33 52%, #FA2D48 100%)',
    defaultVoice: 'acoustic',
  },
  {
    id: 'electric',
    titleZh: '电吉他实战系统课 · 三大核心模块',
    titleEn: 'Electric Guitar Live Band System · 3 Modules',
    shortLabelZh: '⚡ 电吉他实战 (15关)',
    shortLabelEn: '⚡ Electric (15)',
    subtitleZh: '实用乐理与小型转位 → 失真节奏/切口/Funk 七步体系 → 布鲁斯推揉、加花与即兴 Solo',
    subtitleEn: 'Band theory & triads → Distortion, Breaks & 7-step Funk → Blues, Fills & Improv Solo',
    gradient: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 52%, #06B6D4 100%)',
    defaultVoice: 'electric',
  },
];

export const CURRICULUM_STAGES: CurriculumStage[] = [
  // ===== Track 1: 民谣系统吉他四套课（严格对应教材 1–4 套顺序） =====
  {
    id: 'ac-stage-1',
    trackId: 'acoustic',
    stageIndex: 1,
    badgeZh: '第一套',
    badgeEn: 'Set 1',
    titleZh: '零基础启蒙与弹唱地基（10 关）',
    titleEn: 'Zero-Basis Notes, Chords & Grooves (10)',
    summaryZh: '前三品单音 → 欢乐颂/两只老虎/生日快乐 → C 调六和弦 → 八/十六分分解与扫弦 → 指弹毕业',
    summaryEn: 'Open C scale → 3 starter melodies → C triads → 8th/16th picking & strumming → Solo capstone',
    accentColor: '#FA2D48',
  },
  {
    id: 'ac-stage-2',
    trackId: 'acoustic',
    stageIndex: 2,
    badgeZh: '第二套',
    badgeEn: 'Set 2',
    titleZh: '全调横按、七和弦与实战技巧（7 关）',
    titleEn: '7 Keys, Barres, 7ths & Techniques (7)',
    summaryZh: '十二平均律 → 4 大横按打通 7 调 → 顺阶七和弦与 D 调走向 → 击勾/泛音/闷音/切音拍弦/编配',
    summaryEn: '12-TET → 4 movable barres → Diatonic 7ths + D7 etude → Legato, harmonics, chuck/slap & arranging',
    accentColor: '#FF9500',
  },
  {
    id: 'ac-stage-3',
    trackId: 'acoustic',
    stageIndex: 3,
    badgeZh: '第三套',
    badgeEn: 'Set 3',
    titleZh: '和弦构成、CAGED 连接与色彩（5 关）',
    titleEn: 'Chord Theory, CAGED & Colors (5)',
    summaryZh: '音程推五类和弦 → CAGED 五把位串联 → 七和弦退格改造 → Sus/Add9 → 同把位不跳把',
    summaryEn: 'Intervals & chord building → CAGED triads & 7ths → Sus/Add9 colors → In-position diatonic zones',
    accentColor: '#AF52DE',
  },
  {
    id: 'ac-stage-4',
    trackId: 'acoustic',
    stageIndex: 4,
    badgeZh: '第四套',
    badgeEn: 'Set 4',
    titleZh: '五大型音阶、3NPS 与布鲁斯全指板（5 关）',
    titleEn: '5 Scale Shapes, 3NPS & Blues Neck (5)',
    summaryZh: 'Mi/Sol/La/Ti/Re 绑定 CAGED → 3NPS 斜向跑动 → 1-3-5 内音骨架 → 五声/布鲁斯 → 7 大伴奏毕业',
    summaryEn: '5 CAGED scale shapes → 3NPS runs → 1-3-5 chord tones → Pentatonic & Blues → 7-key jam finale',
    accentColor: '#34C759',
  },

  // ===== Track 2: 电吉他实战系统课（三大实战模块） =====
  {
    id: 'el-stage-1',
    trackId: 'electric',
    stageIndex: 1,
    badgeZh: '模块一',
    badgeEn: 'Module 1',
    titleZh: '乐队实用乐理、指板音程与小型转位（5 关）',
    titleEn: 'Band Theory, Intervals & Small Triads (5)',
    summaryZh: '基本乐理 1–4 → 12 调级数移调 → 5 品音程几何(含9/11/13) → CAGED & 常用三和弦转位',
    summaryEn: 'Theory 1–4 → 12-key degrees → 5-fret compound intervals → CAGED & compact band inversions',
    accentColor: '#06B6D4',
  },
  {
    id: 'el-stage-2',
    trackId: 'electric',
    stageIndex: 2,
    badgeZh: '模块二',
    badgeEn: 'Module 2',
    titleZh: '失真节奏、乐队切口与 Funk 七步体系（6 关）',
    titleEn: 'Distortion, Breaks & 7-Step Funk (6)',
    summaryZh: '掌根闷音重音与马蹄音 → 7 大切口单元 → Funk 第 1–7 课全套 16 分钟摆/休止/哑音/Eb9→E9滑音',
    summaryEn: 'Palm-mute gallops & 3+3+2 → 7 break cells → Complete Funk L1–7 pendulum, rests, scratches & slides',
    accentColor: '#3B82F6',
  },
  {
    id: 'el-stage-3',
    trackId: 'electric',
    stageIndex: 3,
    badgeZh: '模块三',
    badgeEn: 'Module 3',
    titleZh: '布鲁斯推揉、摸进加花与即兴 Solo（4 关）',
    titleEn: 'Blues Bends, Fills & Improv Solo (4)',
    summaryZh: '大小调布鲁斯与推揉 → 击勾连奏与音阶摸进 → 9/11/13 延伸音加花 → 三音导向/调式/同主音借用',
    summaryEn: 'Blues bending & vibrato → Legato & sequences → Safe extension fills → Guide tones, modes & borrow',
    accentColor: '#8B5CF6',
  },
];

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  ...ACOUSTIC_SET_1_AND_2_LESSONS,
  ...ACOUSTIC_SET_3_AND_4_LESSONS,
  ...ELECTRIC_SYSTEM_LESSONS,
];

export function getLessonsByTrack(trackId: CurriculumTrackId): CurriculumLesson[] {
  return CURRICULUM_LESSONS.filter((l) => l.trackId === trackId).sort((a, b) => a.lessonNumber - b.lessonNumber);
}

export function getStagesByTrack(trackId: CurriculumTrackId): CurriculumStage[] {
  return CURRICULUM_STAGES.filter((s) => s.trackId === trackId).sort((a, b) => a.stageIndex - b.stageIndex);
}

export function getLessonsByStage(stageId: string): CurriculumLesson[] {
  return CURRICULUM_LESSONS.filter((l) => l.stageId === stageId).sort((a, b) => a.lessonNumber - b.lessonNumber);
}

export function findCurriculumLessonById(id: string | undefined): CurriculumLesson | undefined {
  if (!id) return undefined;
  return CURRICULUM_LESSONS.find((l) => l.id === id);
}
