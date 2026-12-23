/**
 * Curated Song Library (20 full songs + support for user-uploaded custom songs).
 * Each song includes measure-by-measure chords, Roman numerals, Jianpu melody guide,
 * harmonic pattern recognition tags, AI tips, and real-time Live Breakdown scripts.
 */

import { EXTRA_CURATED_SONGS } from './songCatalogExtra';
import { COURSE_CURATED_SONGS } from './songCatalogCourse';
import {
  buildFullSongSections,
  buildJianpuGuide,
  computeRomanForKey,
  PLAY_STYLE_META,
} from '../utils/songArrangement';
import type { TabNoteEvent } from './curriculumTypes';
import { OPEN_STRING_MIDI } from '../audio/guitarSynth';

export type SectionPlayStyle =
  | 'arp-53231323'
  | 'arp-532132'
  | 'arp-waltz'
  | 'strum-folk'
  | 'strum-pop'
  | 'strum-rock'
  | 'strum-waltz'
  | 'strum-jazz'
  | 'sustained';

export interface MeasureData {
  bar: number;
  chord: string;
  roman: string;
  jianpu: string;
  beats: number;
  lyric?: string;
  tagZh?: string;
  tagEn?: string;
  melodyMidi?: number[]; // optional playable melody guide notes
}

export interface SongSection {
  id: string;
  nameZh: string;
  nameEn: string;
  summaryZh: string;
  summaryEn: string;
  playStyle?: SectionPlayStyle;
  rhythmHintZh?: string;
  rhythmHintEn?: string;
  measures: MeasureData[];
}

export interface SongItem {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  timeSig: '4/4' | '3/4';
  capo: number;
  difficulty: 1 | 2 | 3;
  verified: boolean;
  hasLive: boolean;
  isHomework?: boolean; // Unlocked highlight for Jiayin students
  genreZh: string;
  genreEn: string;
  hookZh: string;
  hookEn: string;
  patternNameZh: string;
  patternNameEn: string;
  aiTipsZh: string[];
  aiTipsEn: string[];
  sections: SongSection[];
}

const FLAGSHIP_SONGS: SongItem[] = [
  {
    id: 'canon-c',
    title: '卡农 · Canon in C',
    artist: '约翰·帕赫贝尔',
    key: 'C',
    bpm: 82,
    timeSig: '4/4',
    capo: 2,
    difficulty: 1,
    verified: true,
    hasLive: true,
    isHomework: true,
    genreZh: '新手第一首 · 古典流行',
    genreEn: 'First Song · Classic',
    hookZh: '一条「1-7-6-5-4-3-4-5」低音瀑布记牢 8 个和弦，3 分钟弹响 400 年神曲！',
    hookEn: 'One descending bass staircase (1-7-6-5-4-3-4-5) unlocks all 8 iconic chords in 3 minutes!',
    patternNameZh: '卡农顺阶低音下行（1-7-6-5-4-3-4-5）',
    patternNameEn: 'Canon Descending Bass Staircase',
    aiTipsZh: [
      '先别死背 8 个字母！盯住低音阶梯：C(1) → G/B(7) → Am(6) → Em(5/3) → F(4) → C(3) → F(4) → G(5)。',
      'C 换 G/B 只需把 5 弦 3 品无名指换成 5 弦 2 品食指，动作幅度不到 2 厘米！',
      '第 5 小节的 F 和弦，新手可直接点用免横按的 Fmaj7（3-2-1 阶梯按法）丝滑通关。',
      '原曲为 D 调：将变调夹夹在 2 品，用本页 C 调指型弹出来立刻就是 100% 原调！',
      '练稳后开启下方「自适应流速」，手慢自动降速、弹稳自动提速。',
    ],
    aiTipsEn: [
      'Don’t memorize 8 letters — follow the descending bass staircase: C → B → A → G/E → F → E → F → G.',
      'Between C and G/B, your bass finger only moves down 1 fret!',
      'Swap F barre for open Fmaj7 while building finger strength.',
      'Put Capo on Fret 2 to match Pachelbel’s original key of D major.',
      'Enable Adaptive Tempo to auto-slow on tricky transitions and speed up as you lock in.',
    ],
    sections: [
      {
        id: 'p1',
        nameZh: '第一页 · 基础低音瀑布',
        nameEn: 'Part 1 · Core Bass Staircase',
        summaryZh: '用最慢最稳的分解与长音建立 8 小节循环记忆，每小节 4 拍，专心听低音一级一级往下走。',
        summaryEn: 'Establish the iconic 8-bar bass staircase with slow, clear sustained chords.',
        measures: [
          { bar: 1, chord: 'C', roman: 'I', jianpu: '3 - 5 -', beats: 4, tagZh: '起点 · 家', tagEn: 'Home', melodyMidi: [64, 67] },
          { bar: 2, chord: 'G/B', roman: 'V/7', jianpu: '2 - 5 -', beats: 4, tagZh: '顺阶下行', tagEn: 'Bass Walk', melodyMidi: [62, 67] },
          { bar: 3, chord: 'Am', roman: 'vi', jianpu: '1 - 3 -', beats: 4, tagZh: '温柔叙事', tagEn: 'Relative Minor', melodyMidi: [60, 64] },
          { bar: 4, chord: 'Em', roman: 'iii', jianpu: '7̣ - 3 -', beats: 4, tagZh: '静谧过渡', tagEn: 'Bridge', melodyMidi: [59, 64] },
          { bar: 5, chord: 'Fmaj7', roman: 'IV', jianpu: '1 - 4 -', beats: 4, tagZh: '温暖抬升', tagEn: 'Lift', melodyMidi: [60, 65] },
          { bar: 6, chord: 'C', roman: 'I', jianpu: '5̣ - 3 -', beats: 4, tagZh: '短暂停靠', tagEn: 'Rest', melodyMidi: [55, 64] },
          { bar: 7, chord: 'Fmaj7', roman: 'IV', jianpu: '1 - 6 -', beats: 4, tagZh: '情绪蓄力', tagEn: 'Build', melodyMidi: [60, 69] },
          { bar: 8, chord: 'G', roman: 'V', jianpu: '2 - 7 -', beats: 4, tagZh: '古典终止', tagEn: 'Cadence', melodyMidi: [62, 71] },
        ],
      },
      {
        id: 'p2',
        nameZh: '第二页 · 进阶流动旋律',
        nameEn: 'Part 2 · Flowing Melody',
        summaryZh: '同样 8 个和弦完全不变，右手加入 53231323 流动分解，让巴洛克织体自然流淌。',
        summaryEn: 'Same 8-chord DNA with flowing fingerpicked arpeggios.',
        measures: [
          { bar: 9, chord: 'C', roman: 'I', jianpu: '3 1 5 3', beats: 4, melodyMidi: [64, 60, 67, 64] },
          { bar: 10, chord: 'G/B', roman: 'V/7', jianpu: '2 7̣ 5 2', beats: 4, melodyMidi: [62, 59, 67, 62] },
          { bar: 11, chord: 'Am', roman: 'vi', jianpu: '1 6̣ 3 1', beats: 4, melodyMidi: [60, 57, 64, 60] },
          { bar: 12, chord: 'Em', roman: 'iii', jianpu: '7̣ 5̣ 3 7̣', beats: 4, melodyMidi: [59, 55, 64, 59] },
          { bar: 13, chord: 'F', roman: 'IV', jianpu: '6̣ 4̣ 1 6̣', beats: 4, tagZh: '进阶横按', tagEn: 'Barre Challenge', melodyMidi: [57, 53, 60, 57] },
          { bar: 14, chord: 'C/E', roman: 'I/3', jianpu: '5̣ 3̣ 1 5̣', beats: 4, tagZh: '低音上行', tagEn: 'Bass Climb', melodyMidi: [55, 52, 60, 55] },
          { bar: 15, chord: 'Dm7', roman: 'ii7', jianpu: '6̣ 4 2 1', beats: 4, tagZh: '色彩升级', tagEn: 'ii7 Color', melodyMidi: [57, 65, 62, 60] },
          { bar: 16, chord: 'G7', roman: 'V7', jianpu: '7̣ 2 5 4', beats: 4, tagZh: '强力回家', tagEn: 'V7 Pull', melodyMidi: [59, 62, 67, 65] },
        ],
      },
      {
        id: 'p3',
        nameZh: '第三页 · 华彩收尾',
        nameEn: 'Part 3 · Bright Finale',
        summaryZh: '用饱满扫弦推向情绪顶点，最后温柔落回纯净 C 大三和弦。',
        summaryEn: 'Build full acoustic warmth and resolve cleanly back home to C.',
        measures: [
          { bar: 17, chord: 'C', roman: 'I', jianpu: '5 3 4 5', beats: 4, melodyMidi: [67, 64, 65, 67] },
          { bar: 18, chord: 'G', roman: 'V', jianpu: '2 5 7 2', beats: 4, melodyMidi: [62, 67, 71, 74] },
          { bar: 19, chord: 'Am', roman: 'vi', jianpu: '1 3 5 3', beats: 4, melodyMidi: [72, 64, 67, 64] },
          { bar: 20, chord: 'Em', roman: 'iii', jianpu: '7 5 3 5', beats: 4, melodyMidi: [71, 67, 64, 67] },
          { bar: 21, chord: 'Fmaj7', roman: 'IV', jianpu: '4 3 2 1', beats: 4, melodyMidi: [65, 64, 62, 60] },
          { bar: 22, chord: 'C', roman: 'I', jianpu: '3 2 1 5̣', beats: 4, melodyMidi: [64, 62, 60, 55] },
          { bar: 23, chord: 'F/G', roman: 'V9sus', jianpu: '6 5 4 2', beats: 4, tagZh: '华彩悬停', tagEn: 'Lush Hold', melodyMidi: [69, 67, 65, 62] },
          { bar: 24, chord: 'C', roman: 'I', jianpu: '1 - - -', beats: 4, tagZh: '圆满落地', tagEn: 'Resolved', melodyMidi: [60] },
        ],
      },
    ],
  },
  {
    id: 'farewell-songbie',
    title: '送别',
    artist: '李叔同 · 经典启蒙',
    key: 'C',
    bpm: 74,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: true,
    isHomework: true,
    genreZh: '少儿必学 · 民谣启蒙',
    genreEn: 'Kids Essential · Folk',
    hookZh: '只需要 C / Fmaj7 / G7 三个和弦就能完整弹唱，零横按、孩子 15 分钟弹会！',
    hookEn: 'Play the entire timeless song with just 3 easy chords (C, Fmaj7, G7) — zero barres!',
    patternNameZh: '正三和弦 I - IV - V - I（家 → 远行 → 回家）',
    patternNameEn: 'Primary Triads I - IV - V - I',
    aiTipsZh: [
      '整首歌只需 C、Fmaj7、G7 三个最友好开放和弦，非常适合小朋友建立第一首完整曲成就感。',
      '右手用轻柔的 5-3-2-1 分解，每拍一个音就能弹出浓郁书卷气。',
      '从 C 换到 Fmaj7 时，保持食指按在 2 弦 1 品做锚点不动！',
    ],
    aiTipsEn: [
      'Only 3 friendly open chords — ideal confidence builder for young beginners.',
      'Use a gentle 5-3-2-1 arpeggio (one note per beat).',
      'Keep your index finger anchored on 2nd string fret 1 between C and Fmaj7!',
    ],
    sections: [
      {
        id: 'verse',
        nameZh: '主歌 · 长亭外古道边',
        nameEn: 'Verse · Peaceful Walk',
        summaryZh: '纯粹的 I-IV-I-V 正三和弦框架，听出“回家 → 出发 → 悬停 → 回家”的情感呼吸。',
        summaryEn: 'Pure I-IV-I-V harmonic foundation illustrating Home, Departure, and Return.',
        measures: [
          { bar: 1, chord: 'C', roman: 'I', jianpu: '5 3 5 1̇', beats: 4, tagZh: '主和弦 · 家', tagEn: 'Tonic', melodyMidi: [67, 64, 67, 72] },
          { bar: 2, chord: 'Fmaj7', roman: 'IV', jianpu: '6 1̇ 5 -', beats: 4, tagZh: '下属 · 远望', tagEn: 'Subdominant', melodyMidi: [69, 72, 67] },
          { bar: 3, chord: 'C', roman: 'I', jianpu: '5 1 2 3', beats: 4, melodyMidi: [67, 60, 62, 64] },
          { bar: 4, chord: 'G7', roman: 'V7', jianpu: '2 - - -', beats: 4, tagZh: '半终止悬停', tagEn: 'Half Cadence', melodyMidi: [62] },
          { bar: 5, chord: 'C', roman: 'I', jianpu: '5 3 5 1̇', beats: 4, melodyMidi: [67, 64, 67, 72] },
          { bar: 6, chord: 'Fmaj7', roman: 'IV', jianpu: '6 1̇ 5 -', beats: 4, melodyMidi: [69, 72, 67] },
          { bar: 7, chord: 'G7', roman: 'V7', jianpu: '5 2 3 2', beats: 4, tagZh: '强力牵引', tagEn: 'Dominant Pull', melodyMidi: [67, 62, 64, 62] },
          { bar: 8, chord: 'C', roman: 'I', jianpu: '1 - - -', beats: 4, tagZh: '温暖落地', tagEn: 'Home', melodyMidi: [60] },
        ],
      },
      {
        id: 'chorus',
        nameZh: '副歌 · 天之涯地之角',
        nameEn: 'Chorus · Gentle Lift',
        summaryZh: '副歌推向高音 Fmaj7 与 Am 色彩，随后自然落回清澈主音。',
        summaryEn: 'Lifts warmly to IV and vi before settling back home.',
        measures: [
          { bar: 9, chord: 'Fmaj7', roman: 'IV', jianpu: '6 1̇ 1̇ -', beats: 4, melodyMidi: [69, 72, 72] },
          { bar: 10, chord: 'C', roman: 'I', jianpu: '7 6 7 1̇', beats: 4, melodyMidi: [71, 69, 71, 72] },
          { bar: 11, chord: 'Am', roman: 'vi', jianpu: '6 7 1̇ 6', beats: 4, tagZh: '淡淡思念', tagEn: 'Wistful vi', melodyMidi: [69, 71, 72, 69] },
          { bar: 12, chord: 'G7', roman: 'V7', jianpu: '5 - - -', beats: 4, melodyMidi: [67] },
          { bar: 13, chord: 'C', roman: 'I', jianpu: '5 3 5 1̇', beats: 4, melodyMidi: [67, 64, 67, 72] },
          { bar: 14, chord: 'Fmaj7', roman: 'IV', jianpu: '6 1̇ 5 -', beats: 4, melodyMidi: [69, 72, 67] },
          { bar: 15, chord: 'G7', roman: 'V7', jianpu: '5 2 3 2', beats: 4, melodyMidi: [67, 62, 64, 62] },
          { bar: 16, chord: 'C', roman: 'I', jianpu: '1 - - -', beats: 4, melodyMidi: [60] },
        ],
      },
    ],
  },
  {
    id: 'chengdu-folk',
    title: '成都（G 调指型实战）',
    artist: '赵雷 · 民谣弹唱',
    key: 'G',
    bpm: 72,
    timeSig: '4/4',
    capo: 2,
    difficulty: 2,
    verified: true,
    hasLive: true,
    genreZh: '国民民谣 · 锚点换和弦',
    genreEn: 'Folk Classic · Anchor Chords',
    hookZh: '锁死无名指+小指在 2/1 弦 3 品不动，G → Em7 → Cadd9 → D 一路丝滑弹完！',
    hookEn: 'Lock ring & pinky on strings 2 & 1 fret 3 to glide through G → Em7 → Cadd9 → D!',
    patternNameZh: 'G 调 1-3-6-4-5 经典民谣循环',
    patternNameEn: 'G-Key Folk Progression (I-iii-vi-IV-V)',
    aiTipsZh: [
      'Cadd9 是这首歌的灵魂！和 G 相比只需把食指和中指往下平挪一根弦。',
      '第 2 小节 Bm7 可用免横按开放手型，清脆又不累手。',
      '变调夹夹 2 品即接近原调温暖人声高度。',
    ],
    aiTipsEn: [
      'Cadd9 switches from G by moving just index & middle down one string.',
      'Use open Bm7 instead of full barre while getting the groove tight.',
      'Capo 2 places the chords right in the warm vocal sweet spot.',
    ],
    sections: [
      {
        id: 's1',
        nameZh: '主歌 · 让我掉下眼泪的',
        nameEn: 'Verse · Warm Folk Flow',
        summaryZh: '极简锁指民谣进行，用均匀 8 分音符分解带出城市夜色质感。',
        summaryEn: 'Locked-finger G-key progression with steady folk arpeggio feel.',
        measures: [
          { bar: 1, chord: 'G', roman: 'I', jianpu: '5 3 2 1', beats: 4, tagZh: '锁 2/1 弦 3 品', tagEn: 'Anchor 3rd Fret' },
          { bar: 2, chord: 'Bm7', roman: 'iii7', jianpu: '2 3 5 3', beats: 4, tagZh: '免横按救星', tagEn: 'Open iii7' },
          { bar: 3, chord: 'Cadd9', roman: 'IVadd9', jianpu: '1 2 3 5', beats: 4, tagZh: '民谣神仙色彩', tagEn: 'Folk Sparkle' },
          { bar: 4, chord: 'D', roman: 'V', jianpu: '2 - 5 -', beats: 4, tagZh: '回家引力', tagEn: 'Dominant' },
          { bar: 5, chord: 'G', roman: 'I', jianpu: '5 3 2 1', beats: 4 },
          { bar: 6, chord: 'Em7', roman: 'vi7', jianpu: '6 5 3 2', beats: 4, tagZh: '丝滑小七', tagEn: 'Lush vi7' },
          { bar: 7, chord: 'Cadd9', roman: 'IVadd9', jianpu: '1 3 2 1', beats: 4 },
          { bar: 8, chord: 'D7sus4', roman: 'V7sus', jianpu: '2 - - -', beats: 4, tagZh: '柔和悬停', tagEn: 'Soft Hold' },
        ],
      },
      {
        id: 's2',
        nameZh: '副歌 · 和我在成都的街头走一走',
        nameEn: 'Chorus · Sing-Along Strumming',
        summaryZh: '右手切换经典民谣扫弦「下 — 下上 — 上下上」，推起温暖合唱氛围。',
        summaryEn: 'Switch to classic folk strumming (D - DU - UDU) for sing-along energy.',
        measures: [
          { bar: 9, chord: 'G', roman: 'I', jianpu: '5 5 6 5', beats: 4 },
          { bar: 10, chord: 'D/F#', roman: 'V/7', jianpu: '5 3 2 1', beats: 4, tagZh: '顺阶低音下行', tagEn: 'Bass Walk' },
          { bar: 11, chord: 'Em7', roman: 'vi7', jianpu: '3 3 5 3', beats: 4 },
          { bar: 12, chord: 'Bm7', roman: 'iii7', jianpu: '2 1 6̣ 5̣', beats: 4 },
          { bar: 13, chord: 'Cadd9', roman: 'IVadd9', jianpu: '1 1 2 3', beats: 4 },
          { bar: 14, chord: 'G', roman: 'I', jianpu: '5 3 2 1', beats: 4 },
          { bar: 15, chord: 'Am7', roman: 'ii7', jianpu: '6̣ 1 2 3', beats: 4 },
          { bar: 16, chord: 'D', roman: 'V', jianpu: '2 - - -', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'sunny-day-1645',
    title: '晴天（1645 黄金循环实战）',
    artist: '经典流行 · 色彩和弦',
    key: 'G',
    bpm: 78,
    timeSig: '4/4',
    capo: 0,
    difficulty: 2,
    verified: true,
    hasLive: true,
    genreZh: '华语金曲 · 1645 万能公式',
    genreEn: 'Mandopop · 1-6-4-5 Code',
    hookZh: '一套「Em7 → Cadd9 → G → D」四和弦循环 + 扫弦切分，秒变校园吉他主角！',
    hookEn: 'Master the 4-chord campus anthem loop (Em7 → Cadd9 → G → D) with silky anchor transitions!',
    patternNameZh: '流行黄金 6-4-1-5（vi - IV - I - V）',
    patternNameEn: 'Pop Gold vi - IV - I - V',
    aiTipsZh: [
      'EP.05 数字密码实战：6-4-1-5 可以直接无缝套用上百首华语流行副歌！',
      '前奏扫弦注意弱拍轻扫高音 3 弦、强拍饱满扫全弦（EP.21 呼吸扫弦）。',
      '全程保持 2 弦 3 品无名指不抬起，换和弦稳如泰山。',
    ],
    aiTipsEn: [
      'The 6-4-1-5 formula powers hundreds of chart-topping pop choruses.',
      'Accent low strings on beats 1 & 3, brush lightly on high strings in between.',
      'Keep ring finger locked on 2nd string fret 3 throughout the loop.',
    ],
    sections: [
      {
        id: 'intro',
        nameZh: '主循环 · 校园青春前奏',
        nameEn: 'Main Loop · Youthful Groove',
        summaryZh: 'Em7 - Cadd9 - G - D 四小节黄金循环，重点练习右手手腕画弧的律动呼吸。',
        summaryEn: 'Iconic 4-bar Em7-Cadd9-G-D cycle focusing on wrist-arc strumming.',
        measures: [
          { bar: 1, chord: 'Em7', roman: 'vi7', jianpu: '3 5 3 2', beats: 4, tagZh: '青春序幕', tagEn: 'vi7 Opener' },
          { bar: 2, chord: 'Cadd9', roman: 'IVadd9', jianpu: '1 3 5 3', beats: 4, tagZh: '阳光铺开', tagEn: 'Warm Lift' },
          { bar: 3, chord: 'G', roman: 'I', jianpu: '5 3 2 1', beats: 4, tagZh: '明亮主场', tagEn: 'Tonic Glow' },
          { bar: 4, chord: 'D', roman: 'V', jianpu: '2 3 2 5̣', beats: 4, tagZh: '推进回环', tagEn: 'Turnaround' },
          { bar: 5, chord: 'Em7', roman: 'vi7', jianpu: '3 5 6 5', beats: 4 },
          { bar: 6, chord: 'Cadd9', roman: 'IVadd9', jianpu: '1 2 3 2', beats: 4 },
          { bar: 7, chord: 'G', roman: 'I', jianpu: '5 3 1 2', beats: 4 },
          { bar: 8, chord: 'Dsus4', roman: 'Vsus4', jianpu: '2 3 2 -', beats: 4, tagZh: '挂留呼吸', tagEn: 'Sus4 Breath' },
        ],
      },
    ],
  },
  {
    id: 'twinkle-kids',
    title: '小星星（少儿四指色码启蒙）',
    artist: '莫扎特变奏 · 少儿必练',
    key: 'C',
    bpm: 76,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: true,
    isHomework: true,
    genreZh: '少儿启蒙 · 单音+和弦',
    genreEn: 'Kids Starter · First Tune',
    hookZh: '最适合 6–12 岁小朋友的第一首双轨启蒙曲：跟着亮灯简谱弹，3 分钟建立成就感！',
    hookEn: 'Perfect first song for kids 6–12: bright glowing cues for instant first-day joy!',
    patternNameZh: '纯正三和弦 I - IV - I - V - I',
    patternNameEn: 'Pure I - IV - I - V - I',
    aiTipsZh: [
      '家长陪练小技巧：先让孩子跟着发声唱出简谱 1-1-5-5-6-6-5，再合上和弦！',
      '每弹完一遍点右上角「打卡战报」，给孩子存一张今日通关勋章发家族群～',
    ],
    aiTipsEn: [
      'Sing 1-1-5-5-6-6-5 aloud first before strumming along.',
      'Generate a Daily Practice Honor Card afterward to celebrate the milestone!',
    ],
    sections: [
      {
        id: 'main',
        nameZh: '完整旋律 · 一闪一闪亮晶晶',
        nameEn: 'Full Melody · Bright Stars',
        summaryZh: '简谱清晰对称，帮小朋友同时建立音高听觉与 C/Fmaj7/G 换和弦肌肉记忆。',
        summaryEn: 'Clear symmetrical phrasing linking ear training with basic open chords.',
        measures: [
          { bar: 1, chord: 'C', roman: 'I', jianpu: '1 1 5 5', beats: 4, melodyMidi: [60, 60, 67, 67] },
          { bar: 2, chord: 'Fmaj7', roman: 'IV', jianpu: '6 6 5 -', beats: 4, melodyMidi: [69, 69, 67] },
          { bar: 3, chord: 'Fmaj7', roman: 'IV', jianpu: '4 4 3 3', beats: 4, melodyMidi: [65, 65, 64, 64] },
          { bar: 4, chord: 'G', roman: 'V', jianpu: '2 2 1 -', beats: 4, melodyMidi: [62, 62, 60] },
          { bar: 5, chord: 'C', roman: 'I', jianpu: '5 5 4 4', beats: 4, melodyMidi: [67, 67, 65, 65] },
          { bar: 6, chord: 'G', roman: 'V', jianpu: '3 3 2 -', beats: 4, melodyMidi: [64, 64, 62] },
          { bar: 7, chord: 'C', roman: 'I', jianpu: '1 1 5 5', beats: 4, melodyMidi: [60, 60, 67, 67] },
          { bar: 8, chord: 'C', roman: 'I', jianpu: '2 2 1 -', beats: 4, melodyMidi: [62, 62, 60] },
        ],
      },
    ],
  },
  {
    id: 'romanza-classical',
    title: '爱的罗曼史（古典尼龙弦精选）',
    artist: '西班牙古典名曲',
    key: 'Em',
    bpm: 92,
    timeSig: '3/4',
    capo: 0,
    difficulty: 2,
    verified: true,
    hasLive: true,
    isHomework: true,
    genreZh: '古典吉他 · 3/4 拍三连音',
    genreEn: 'Classical · 3/4 Arpeggio',
    hookZh: '切换到「古典尼龙弦」音色体验！右手 P-a-m-i 经典轮指与 3/4 拍浪漫起伏。',
    hookEn: 'Switch to Classical Nylon voice! Timeless 3/4 right-hand p-a-m-i arpeggio flow.',
    patternNameZh: '古典小调 i - iv - V7 - i 浪漫进行',
    patternNameEn: 'Classical Minor i - iv - V7 - i',
    aiTipsZh: [
      '建议在顶部把吉他音色切换为「古典尼龙」，立刻听见温润木质共鸣！',
      '右手遵循 EP.15 领地法则：大拇指 P 负责 6/5/4 低音，无名指 a 负责 1 弦歌唱旋律。',
    ],
    aiTipsEn: [
      'Switch the top voice selector to Classical Nylon for authentic warm resonance!',
      'Let ring finger (a) sing out the top melody on string 1 while thumb (p) anchors the bass.',
    ],
    sections: [
      {
        id: 'partA',
        nameZh: 'A 段 · 经典 E 小调深情分解',
        nameEn: 'Section A · E Minor Romance',
        summaryZh: '3/4 拍优雅圆舞曲呼吸，感受 Em → Am → B7 → Em 极致的古典张力与释放。',
        summaryEn: 'Elegant 3/4 waltz pulse highlighting Em → Am → B7 → Em tension and release.',
        measures: [
          { bar: 1, chord: 'Em', roman: 'i', jianpu: '3 3 3', beats: 3, tagZh: '深情起手', tagEn: 'Minor Tonic' },
          { bar: 2, chord: 'Em', roman: 'i', jianpu: '3 2 1', beats: 3 },
          { bar: 3, chord: 'Em', roman: 'i', jianpu: '1 7̣ 6̣', beats: 3 },
          { bar: 4, chord: 'B7', roman: 'V7', jianpu: '6̣ 7̣ 2', beats: 3, tagZh: '古典属七张力', tagEn: 'Spanish V7' },
          { bar: 5, chord: 'Am', roman: 'iv', jianpu: '6 6 6', beats: 3, tagZh: '高潮抬升', tagEn: 'Subdominant iv' },
          { bar: 6, chord: 'Em', roman: 'i', jianpu: '5 4 3', beats: 3 },
          { bar: 7, chord: 'B7', roman: 'V7', jianpu: '2 3 2', beats: 3, tagZh: '强烈回归', tagEn: 'Cadence' },
          { bar: 8, chord: 'Em', roman: 'i', jianpu: '3 - -', beats: 3, tagZh: '余韵落定', tagEn: 'Resolve' },
        ],
      },
    ],
  },
  {
    id: 'fly-me-jazz',
    title: 'Fly Me to the Moon（爵士七和弦）',
    artist: 'Bart Howard · 爵士标准曲',
    key: 'C',
    bpm: 112,
    timeSig: '4/4',
    capo: 0,
    difficulty: 2,
    verified: true,
    hasLive: true,
    genreZh: '爵士入门 · 五度圈下行',
    genreEn: 'Jazz Standard · Circle of 5ths',
    hookZh: '整段副歌就是沿「五度圈」逆时针一步步走下来：Am7 → Dm7 → G7 → Cmaj7！',
    hookEn: 'Walk straight around the Circle of Fifths: Am7 → Dm7 → G7 → Cmaj7!',
    patternNameZh: '五度圈级联进行（vi7 - ii7 - V7 - Imaj7）',
    patternNameEn: 'Circle-of-Fifths Jazz Cascade',
    aiTipsZh: [
      '全曲几乎全由开放七和弦组成，手型极其松弛，零大横按也能弹出高级爵士味！',
      '试试切换到「清音电吉他」音色，配合轻摇摆拍立刻像置身爵士酒吧。',
    ],
    aiTipsEn: [
      'Almost all open 7th chords — lush jazz vibe with zero heavy barres!',
      'Try switching the guitar voice to Clean Electric for authentic lounge warmth.',
    ],
    sections: [
      {
        id: 'a1',
        nameZh: 'A 段 · 经典五度圈瀑布',
        nameEn: 'Section A · Circle Cascade',
        summaryZh: '亲耳听见每个和弦向下走五度带来的丝滑磁力牵引。',
        summaryEn: 'Hear the irresistible gravity of descending-fifth root motion.',
        measures: [
          { bar: 1, chord: 'Am7', roman: 'vi7', jianpu: '1̇ 7 6 5', beats: 4, tagZh: '爵士松弛起手', tagEn: 'vi7 Start' },
          { bar: 2, chord: 'Dm7', roman: 'ii7', jianpu: '4 5 6 1̇', beats: 4, tagZh: '顺五度下行', tagEn: 'Down a 5th' },
          { bar: 3, chord: 'G7', roman: 'V7', jianpu: '7 6 5 4', beats: 4, tagZh: '属七引力', tagEn: 'V7 Pull' },
          { bar: 4, chord: 'Cmaj7', roman: 'Imaj7', jianpu: '3 - - -', beats: 4, tagZh: '日落梦幻落地', tagEn: 'Lush Imaj7' },
          { bar: 5, chord: 'Fmaj7', roman: 'IVmaj7', jianpu: '6 5 4 3', beats: 4, tagZh: '继续顺五度', tagEn: 'IVmaj7 Glow' },
          { bar: 6, chord: 'Bm7b5', roman: 'viiø7', jianpu: '2 3 4 6', beats: 4, tagZh: '半减七点睛', tagEn: 'Half-Dim Drama' },
          { bar: 7, chord: 'E7', roman: 'V7/vi', jianpu: '5# 4 3 2', beats: 4, tagZh: '离调回小调', tagEn: 'Secondary V7' },
          { bar: 8, chord: 'Am7', roman: 'vi7', jianpu: '1 - - -', beats: 4, tagZh: '丝滑闭环', tagEn: 'Loop Home' },
        ],
      },
    ],
  },
  {
    id: 'blues-12bar',
    title: '12 小节布鲁斯蓝图（即兴伴奏）',
    artist: 'EP.23 摇滚与流行之源',
    key: 'A',
    bpm: 96,
    timeSig: '4/4',
    capo: 0,
    difficulty: 2,
    verified: true,
    hasLive: true,
    genreZh: '电吉他/民谣 · 即兴根基',
    genreEn: 'Electric & Folk · Improv Core',
    hookZh: 'EP.23 三行跑道秒记法：A7 / D7 / E7 三个属七和弦撑起 100 年摇滚与流行史！',
    hookEn: 'Just 3 dominant 7th chords (A7, D7, E7) in 3 easy rows — the DNA of rock & blues!',
    patternNameZh: '标准 12 小节布鲁斯（I7 - IV7 - V7）',
    patternNameEn: 'Classic 12-Bar Blues',
    aiTipsZh: [
      '只用记住 3 行：第 1 行 4 个 A7｜第 2 行 2 个 D7 + 2 个 A7｜第 3 行 E7-D7-A7-E7！',
      '练熟后去「训练 → 音阶即兴」用 A 五声小调 5 颗魔法音跟着这段进行随便 SOLO！',
    ],
    aiTipsEn: [
      '3 easy rows: 4×A7 | 2×D7 + 2×A7 | E7-D7-A7-E7.',
      'Pair this progression with the A Minor Pentatonic box in Training for instant soloing!',
    ],
    sections: [
      {
        id: 'row1',
        nameZh: '12 小节三行完整跑道',
        nameEn: 'Full 12-Bar Track',
        summaryZh: '全部 12 小节一目了然，感受 2:1 Shuffle 摇摆律动与结尾 Turnaround 回环。',
        summaryEn: 'Complete 12-bar blueprint with classic V7 turnaround.',
        measures: [
          { bar: 1, chord: 'A7', roman: 'I7', jianpu: '1 3 5 b7', beats: 4, tagZh: '第 1 行起点', tagEn: 'Row 1' },
          { bar: 2, chord: 'A7', roman: 'I7', jianpu: '1 3 5 b7', beats: 4 },
          { bar: 3, chord: 'A7', roman: 'I7', jianpu: '1 3 5 b7', beats: 4 },
          { bar: 4, chord: 'A7', roman: 'I7', jianpu: '1 b7 5 3', beats: 4 },
          { bar: 5, chord: 'D7', roman: 'IV7', jianpu: '4 6 1 b3', beats: 4, tagZh: '第 2 行转向 IV', tagEn: 'Row 2 · IV7' },
          { bar: 6, chord: 'D7', roman: 'IV7', jianpu: '4 6 1 b3', beats: 4 },
          { bar: 7, chord: 'A7', roman: 'I7', jianpu: '1 3 5 b7', beats: 4 },
          { bar: 8, chord: 'A7', roman: 'I7', jianpu: '1 3 5 b7', beats: 4 },
          { bar: 9, chord: 'E7', roman: 'V7', jianpu: '5 7 2 4', beats: 4, tagZh: '第 3 行高潮 V', tagEn: 'Row 3 · V7' },
          { bar: 10, chord: 'D7', roman: 'IV7', jianpu: '4 6 1 b3', beats: 4 },
          { bar: 11, chord: 'A7', roman: 'I7', jianpu: '1 3 5 6', beats: 4 },
          { bar: 12, chord: 'E7', roman: 'V7', jianpu: '5 6 7 2', beats: 4, tagZh: '经典回环', tagEn: 'Turnaround' },
        ],
      },
    ],
  },
  // Additional rich library entries for 16+ verified songs
  {
    id: 'lanlianhua',
    title: '蓝莲花（G 调热血扫弦）',
    artist: '许巍 · 民谣摇滚',
    key: 'G',
    bpm: 86,
    timeSig: '4/4',
    capo: 2,
    difficulty: 2,
    verified: true,
    hasLive: false,
    genreZh: '民谣摇滚 · 畅快扫弦',
    genreEn: 'Folk Rock · Energetic',
    hookZh: 'Em → G → D → C 极简热血 4 和弦，最练右手强弱分层扫弦！',
    hookEn: 'Driving 4-chord rock anthem (Em → G → D → C) for confident dynamic strumming.',
    patternNameZh: '摇滚奋进進行（vi - I - V - IV）',
    patternNameEn: 'Anthemic vi - I - V - IV',
    aiTipsZh: ['注意 Em 到 G 时食指/中指可留作过渡轴心，强拍果断扫低音弦。'],
    aiTipsEn: ['Accent beats 1 & 3 strongly on the bass strings for anthemic momentum.'],
    sections: [
      {
        id: 'chorus',
        nameZh: '副歌 · 没有什么能够阻挡',
        nameEn: 'Chorus · Unstoppable',
        summaryZh: '热血开阔的四和弦进行，适合练手腕爆发力。',
        summaryEn: 'Wide-open four-chord anthem loop.',
        measures: [
          { bar: 1, chord: 'Em', roman: 'vi', jianpu: '3 5 6 5', beats: 4 },
          { bar: 2, chord: 'G', roman: 'I', jianpu: '5 6 1̇ 6', beats: 4 },
          { bar: 3, chord: 'D', roman: 'V', jianpu: '2 3 5 3', beats: 4 },
          { bar: 4, chord: 'C', roman: 'IV', jianpu: '1 2 3 1', beats: 4 },
          { bar: 5, chord: 'Em', roman: 'vi', jianpu: '3 5 6 1̇', beats: 4 },
          { bar: 6, chord: 'Bm7', roman: 'iii7', jianpu: '7 6 5 3', beats: 4 },
          { bar: 7, chord: 'C', roman: 'IV', jianpu: '1 3 5 3', beats: 4 },
          { bar: 8, chord: 'D', roman: 'V', jianpu: '2 - - -', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'ordinary-road',
    title: '平凡之路（4 和弦循环全曲）',
    artist: '朴树 · 新手神曲',
    key: 'G',
    bpm: 104,
    timeSig: '4/4',
    capo: 3,
    difficulty: 1,
    verified: true,
    hasLive: false,
    isHomework: true,
    genreZh: '新手必弹 · 全程 4 和弦',
    genreEn: 'Beginner Hero · 4 Chords',
    hookZh: '整首歌从头到尾只需 Em → C → G → D 四个和弦重复，最快建立完整弹唱信心！',
    hookEn: 'One 4-chord cycle (Em → C → G → D) carries the entire song from start to finish!',
    patternNameZh: '极简全曲循环（vi - IV - I - V）',
    patternNameEn: 'Full-Song 4-Chord Loop',
    aiTipsZh: ['前段用闷音/轻分解，副歌放开扫弦，只靠强弱对比就能弹出整首歌的层次！'],
    aiTipsEn: ['Play softly on the verse and open up your strum on the chorus for instant dynamics.'],
    sections: [
      {
        id: 'loop',
        nameZh: '核心循环 · 我曾经跨过山和大海',
        nameEn: 'Core Loop',
        summaryZh: 'Em → C → G → D 无限循环，专心把换和弦做到零卡顿。',
        summaryEn: 'Smooth zero-pause transitions across Em → C → G → D.',
        measures: [
          { bar: 1, chord: 'Em', roman: 'vi', jianpu: '6̣ 7̣ 1 2', beats: 4 },
          { bar: 2, chord: 'C', roman: 'IV', jianpu: '3 2 1 6̣', beats: 4 },
          { bar: 3, chord: 'G', roman: 'I', jianpu: '5̣ 6̣ 1 2', beats: 4 },
          { bar: 4, chord: 'D', roman: 'V', jianpu: '2 1 7̣ 6̣', beats: 4 },
          { bar: 5, chord: 'Em', roman: 'vi', jianpu: '3 3 2 1', beats: 4 },
          { bar: 6, chord: 'C', roman: 'IV', jianpu: '1 2 3 5', beats: 4 },
          { bar: 7, chord: 'G', roman: 'I', jianpu: '5 3 2 1', beats: 4 },
          { bar: 8, chord: 'D', roman: 'V', jianpu: '2 - - -', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'moon-heart',
    title: '月亮代表我的心（温暖 1625）',
    artist: '经典情歌 · C 调必会',
    key: 'C',
    bpm: 68,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: false,
    genreZh: '经典金曲 · 家庭合唱',
    genreEn: 'Evergreen · Sing-Along',
    hookZh: '最经典的 C → Em → Fmaj7 → G7 舒缓分解，长辈与孩子全家都会唱！',
    hookEn: 'Beloved evergreen ballad with ultra-smooth C-key open chords.',
    patternNameZh: '经典抒情 I - iii - IV - V7',
    patternNameEn: 'Classic Ballad I - iii - IV - V7',
    aiTipsZh: ['用 53231323 万能分解和弦，68 BPM 慢慢享受每一根弦的延音。'],
    aiTipsEn: ['Use the classic 5-3-2-3-1-3-2-3 pattern at a relaxed 68 BPM.'],
    sections: [
      {
        id: 'v1',
        nameZh: '主歌 · 你问我爱你有多深',
        nameEn: 'Verse',
        summaryZh: 'C 调最经典入门抒情进行。',
        summaryEn: 'Classic lyrical C-major progression.',
        measures: [
          { bar: 1, chord: 'C', roman: 'I', jianpu: '5̣ 1 3 5', beats: 4 },
          { bar: 2, chord: 'Em', roman: 'iii', jianpu: '7̣ 3 5 3', beats: 4 },
          { bar: 3, chord: 'Am', roman: 'vi', jianpu: '6̣ 1 3 1', beats: 4 },
          { bar: 4, chord: 'Dm7', roman: 'ii7', jianpu: '4 3 2 1', beats: 4 },
          { bar: 5, chord: 'Fmaj7', roman: 'IV', jianpu: '6 5 4 3', beats: 4 },
          { bar: 6, chord: 'C', roman: 'I', jianpu: '5 3 2 1', beats: 4 },
          { bar: 7, chord: 'Dm7', roman: 'ii7', jianpu: '2 3 4 2', beats: 4 },
          { bar: 8, chord: 'G7', roman: 'V7', jianpu: '5 - - -', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'childhood-tongnian',
    title: '童年（欢快民谣扫弦）',
    artist: '罗大佑 · 校园经典',
    key: 'G',
    bpm: 118,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: false,
    genreZh: '少儿活力 · 扫弦必练',
    genreEn: 'Upbeat Kids · Strumming',
    hookZh: '欢快明亮的 G / Em / C / D 节奏型，练完瞬间找到扫弦快乐！',
    hookEn: 'Joyful upbeat strumming drill using G, Em, C, and D.',
    patternNameZh: '欢快 1-6-4-5 流行进行',
    patternNameEn: 'Upbeat I - vi - IV - V',
    aiTipsZh: ['先降速到 90 BPM 把扫弦节奏稳住，再逐步提速到 118 BPM。'],
    aiTipsEn: ['Start at 90 BPM to lock the strum pattern before pushing up to 118 BPM.'],
    sections: [
      {
        id: 'main',
        nameZh: '主歌 · 池塘边的榕树上',
        nameEn: 'Main Groove',
        summaryZh: '经典 1645 欢快循环。',
        summaryEn: 'Classic upbeat 1-6-4-5 loop.',
        measures: [
          { bar: 1, chord: 'G', roman: 'I', jianpu: '3 5 5 3', beats: 4 },
          { bar: 2, chord: 'Em', roman: 'vi', jianpu: '6 6 5 3', beats: 4 },
          { bar: 3, chord: 'C', roman: 'IV', jianpu: '5 5 3 2', beats: 4 },
          { bar: 4, chord: 'D7', roman: 'V7', jianpu: '2 3 2 1', beats: 4 },
          { bar: 5, chord: 'G', roman: 'I', jianpu: '3 5 6 5', beats: 4 },
          { bar: 6, chord: 'Em', roman: 'vi', jianpu: '3 2 1 6̣', beats: 4 },
          { bar: 7, chord: 'C', roman: 'IV', jianpu: '1 2 3 5', beats: 4 },
          { bar: 8, chord: 'G', roman: 'I', jianpu: '5 - - -', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'rock-power-riff',
    title: '强力和弦摇滚引擎（电吉他入门）',
    artist: 'EP.22 电吉他专项',
    key: 'E',
    bpm: 110,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: false,
    genreZh: '电吉他 · 强力和弦',
    genreEn: 'Electric · Power Chords',
    hookZh: '只需 2 根手指！切到「电吉他」音色体验 E5 → G5 → A5 → G5 摇滚推力！',
    hookEn: '2-finger rock engine! Switch to Electric voice and rock E5 → G5 → A5!',
    patternNameZh: '摇滚五度引擎（I5 - bIII5 - IV5）',
    patternNameEn: 'Rock Power Engine',
    aiTipsZh: ['右手用全下扫（Down-Picking）加轻微手掌护弦闷音，节奏立刻带电！'],
    aiTipsEn: ['Use punchy all-downstrokes with subtle palm muting near the bridge.'],
    sections: [
      {
        id: 'riff',
        nameZh: '主 Riff · 2 指横扫指板',
        nameEn: 'Main Rock Riff',
        summaryZh: 'E5 / G5 / A5 固定夹钳手型横移练习。',
        summaryEn: 'Movable 2-finger power-chord shifting workout.',
        measures: [
          { bar: 1, chord: 'E5', roman: 'I5', jianpu: '1 1 1 1', beats: 4, tagZh: '低音炸裂', tagEn: 'Low Punch' },
          { bar: 2, chord: 'G5', roman: 'bIII5', jianpu: 'b3 b3 b3 b3', beats: 4, tagZh: '3 品夹钳', tagEn: 'Fret 3 Clamp' },
          { bar: 3, chord: 'A5', roman: 'IV5', jianpu: '4 4 4 4', beats: 4, tagZh: '5 弦根音', tagEn: '5th String Root' },
          { bar: 4, chord: 'E5', roman: 'I5', jianpu: '1 1 b3 4', beats: 4 },
        ],
      },
    ],
  },
  {
    id: 'little-luck',
    title: '小幸运（卡农变体 · 进阶横按）',
    artist: '校园抒情 · F 和弦实战',
    key: 'C',
    bpm: 78,
    timeSig: '4/4',
    capo: 3,
    difficulty: 2,
    verified: true,
    hasLive: false,
    genreZh: '华语热歌 · 副歌进阶',
    genreEn: 'Pop Ballad · F-Barre Prep',
    hookZh: '副歌完美融合 C / G/B / Am / F / Dm7 / G7，验收 EP.10 省力横按与锚点切换！',
    hookEn: 'Showcases smooth basslines and effortless F transitions in a soaring pop chorus.',
    patternNameZh: '现代卡农流行进行',
    patternNameEn: 'Modern Pop Canon Variant',
    aiTipsZh: ['副歌 F 和弦先用 F/C 或 Fmaj7 跑通，再挑战完整 6 弦 F 大横按。'],
    aiTipsEn: ['Start with F/C or Fmaj7, then upgrade to full 6-string F barre.'],
    sections: [
      {
        id: 'chorus',
        nameZh: '副歌 · 原来你是我最想留住的幸运',
        nameEn: 'Chorus',
        summaryZh: '经典 4536251 黄金华语抒情引擎。',
        summaryEn: 'Signature Mandopop 4-5-3-6-2-5-1 progression.',
        measures: [
          { bar: 1, chord: 'F', roman: 'IV', jianpu: '4 5 6 1̇', beats: 4, tagZh: '4536 黄金起手', tagEn: '4-5-3-6 Start' },
          { bar: 2, chord: 'G', roman: 'V', jianpu: '7 6 5 3', beats: 4 },
          { bar: 3, chord: 'Em7', roman: 'iii7', jianpu: '3 5 6 5', beats: 4 },
          { bar: 4, chord: 'Am7', roman: 'vi7', jianpu: '6 5 3 1', beats: 4 },
          { bar: 5, chord: 'Dm7', roman: 'ii7', jianpu: '2 3 4 6', beats: 4 },
          { bar: 6, chord: 'G7', roman: 'V7', jianpu: '5 4 3 2', beats: 4 },
          { bar: 7, chord: 'C', roman: 'I', jianpu: '1 3 5 1̇', beats: 4 },
          { bar: 8, chord: 'C7', roman: 'V7/IV', jianpu: '1 3 5 b7', beats: 4, tagZh: '离调再推高潮', tagEn: 'Push to IV' },
        ],
      },
    ],
  },
  {
    id: 'sus-folk-intro',
    title: '清晨民谣挂留前奏（Sus2/Sus4）',
    artist: 'EP.20 氛围吉他实战',
    key: 'D',
    bpm: 76,
    timeSig: '4/4',
    capo: 0,
    difficulty: 1,
    verified: true,
    hasLive: false,
    genreZh: '民谣前奏 · 一指氛围魔法',
    genreEn: 'Folk Intro · Sus Magic',
    hookZh: '按住 D 和弦只动中指和小指：Dsus2 → D → Dsus4 → D，10 秒弹出高级电影前奏！',
    hookEn: 'Hold D and move just middle & pinky for instant cinematic acoustic intro magic!',
    patternNameZh: '挂留呼吸循环（Dsus2 - D - Dsus4 - D）',
    patternNameEn: 'Suspended Breathing Cycle',
    aiTipsZh: ['食指和无名指全程锁死 3 弦 2 品与 2 弦 3 品不动，只抬中指或落小指！'],
    aiTipsEn: ['Keep index & ring locked; only lift middle (sus2) or add pinky (sus4).'],
    sections: [
      {
        id: 's1',
        nameZh: '一指变色 · 清晨空气感',
        nameEn: 'Morning Air Loop',
        summaryZh: '最能听懂挂留和弦呼吸感的 4 小节循环。',
        summaryEn: '4-bar showcase of sus2 openness and sus4 tension.',
        measures: [
          { bar: 1, chord: 'Dsus2', roman: 'Isus2', jianpu: '5 2 3 5', beats: 4, tagZh: '清晨空灵', tagEn: 'Airy Sus2' },
          { bar: 2, chord: 'D', roman: 'I', jianpu: '5 2 4# 5', beats: 4, tagZh: '踏实落地', tagEn: 'Stable D' },
          { bar: 3, chord: 'Dsus4', roman: 'Isus4', jianpu: '5 2 5 5', beats: 4, tagZh: '蓄力悬停', tagEn: 'Tense Sus4' },
          { bar: 4, chord: 'D', roman: 'I', jianpu: '4# - - -', beats: 4 },
          { bar: 5, chord: 'Asus2', roman: 'Vsus2', jianpu: '2 5 6 5', beats: 4 },
          { bar: 6, chord: 'Asus4', roman: 'Vsus4', jianpu: '2 5 1̇ 7', beats: 4 },
          { bar: 7, chord: 'G', roman: 'IV', jianpu: '5 3 2 1', beats: 4 },
          { bar: 8, chord: 'D', roman: 'I', jianpu: '2 - - -', beats: 4 },
        ],
      },
    ],
  },
];

/**
 * Upgrade flagship songs that originally had only 1–2 preview sections into complete
 * multi-section playable scores while keeping every custom melodyMidi & flagship bar intact.
 */
function hydrateFlagshipSong(song: SongItem): SongItem {
  const existingBars = song.sections.reduce((acc, s) => acc + s.measures.length, 0);
  if (existingBars >= 24 && song.sections.length >= 3) {
    // Already multi-section (e.g. Canon 24 bars / 3 sections): enrich playStyle + add gentle outro cadence
    const styles: SectionPlayStyle[] = ['arp-532132', 'arp-53231323', 'strum-folk'];
    const enriched = song.sections.map((sec, idx) => {
      const ps = sec.playStyle ?? styles[Math.min(idx, styles.length - 1)];
      return {
        ...sec,
        playStyle: ps,
        rhythmHintZh: sec.rhythmHintZh ?? PLAY_STYLE_META[ps].patternText,
        rhythmHintEn: sec.rhythmHintEn ?? PLAY_STYLE_META[ps].patternText,
      };
    });
    const lastBar = existingBars;
    const outroSection: SongSection = {
      id: 'outro',
      nameZh: '第四页 · 经典尾奏渐弱收束',
      nameEn: 'Part 4 · Gentle Cadence Outro',
      summaryZh: '放慢呼吸，从下属到属和弦最后稳稳落回主和弦，完整结束全曲。',
      summaryEn: 'Ease the tempo and resolve cleanly home.',
      playStyle: 'sustained',
      rhythmHintZh: PLAY_STYLE_META.sustained.patternText,
      rhythmHintEn: PLAY_STYLE_META.sustained.patternText,
      measures: [
        { bar: lastBar + 1, chord: 'Fmaj7', roman: 'IV', jianpu: '4 3 2 1', beats: 4, tagZh: '尾奏渐弱', tagEn: 'Outro' },
        { bar: lastBar + 2, chord: 'C', roman: 'I', jianpu: '3 2 1 5̣', beats: 4 },
        { bar: lastBar + 3, chord: 'G7', roman: 'V7', jianpu: '2 5 4 2', beats: 4, tagZh: '最后悬停', tagEn: 'Cadence' },
        { bar: lastBar + 4, chord: 'C', roman: 'I', jianpu: '1 - - -', beats: 4, tagZh: '圆满落幕', tagEn: 'Finish' },
      ],
    };
    return { ...song, sections: [...enriched, outroSection] };
  }

  // Extract flagship core chords and expand to complete multi-section form while preserving original sections!
  const firstSec = song.sections[0];
  const secondSec = song.sections[1];
  const coreChords = firstSec ? firstSec.measures.map((m) => m.chord) : [song.key];
  const chorusChords = secondSec ? secondSec.measures.map((m) => m.chord) : undefined;
  const genreAll = `${song.genreZh} ${song.title}`.toLowerCase();
  const cat: 'kids' | 'folk' | 'pop' | 'classical' | 'rock' | 'western' | 'jazz' =
    genreAll.includes('少儿') || genreAll.includes('启蒙') || genreAll.includes('送别')
      ? 'kids'
      : genreAll.includes('古典')
        ? 'classical'
        : genreAll.includes('爵士') || genreAll.includes('布鲁斯')
          ? 'jazz'
          : genreAll.includes('电吉他') || genreAll.includes('摇滚')
            ? 'rock'
            : genreAll.includes('民谣')
              ? 'folk'
              : 'pop';

  const generated = buildFullSongSections({
    key: song.key,
    timeSig: song.timeSig,
    cat,
    coreChords,
    chorusChords,
    compactForm: cat === 'kids' || cat === 'classical' || song.id === 'blues-12bar' || song.id === 'rock-power-riff',
  });

  // Preserve original flagship verse/chorus melodies & tags inside the matching sections, renumbering bars seamlessly
  const merged = generated.map((sec) => {
    if (sec.id === 'verse1' && firstSec && firstSec.measures.length === sec.measures.length) {
      return {
        ...sec,
        nameZh: firstSec.nameZh,
        nameEn: firstSec.nameEn,
        summaryZh: firstSec.summaryZh,
        summaryEn: firstSec.summaryEn,
        measures: firstSec.measures.map((m) => ({ ...m })),
      };
    }
    if (sec.id === 'chorus1' && secondSec && secondSec.measures.length === sec.measures.length) {
      return {
        ...sec,
        nameZh: secondSec.nameZh,
        nameEn: secondSec.nameEn,
        summaryZh: secondSec.summaryZh,
        summaryEn: secondSec.summaryEn,
        measures: secondSec.measures.map((m) => ({ ...m })),
      };
    }
    return sec;
  });

  let barNo = 1;
  const renumbered = merged.map((sec) => ({
    ...sec,
    measures: sec.measures.map((m) => ({ ...m, bar: barNo++ })),
  }));
  return { ...song, sections: renumbered };
}

const HYDRATED_FLAGSHIP_SONGS: SongItem[] = FLAGSHIP_SONGS.map(hydrateFlagshipSong);

export const CURATED_SONGS: SongItem[] = [
  ...HYDRATED_FLAGSHIP_SONGS,
  ...EXTRA_CURATED_SONGS,
  ...COURSE_CURATED_SONGS,
];

/** Convert a user-uploaded custom song into a full SongItem playable in Live & Practice */
export function customSongToSongItem(custom: {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  timeSig: '4/4' | '3/4';
  chords: string[];
  lyrics?: string[];
  capo?: number;
  tabEvents?: TabNoteEvent[];
}): SongItem {
  const beats = custom.timeSig === '3/4' ? 3 : 4;
  const chunkSize = 8;
  const sections: SongSection[] = [];
  const total = Math.max(1, custom.chords.length);
  const sectionLabelsZh = ['前奏 / 第一段', '主歌 / 第二段', '副歌 / 第三段', '间奏 / 第四段', '终极副歌 / 第五段', '尾奏 / 收束段'];
  const sectionLabelsEn = ['Part 1 · Intro/Verse', 'Part 2 · Verse', 'Part 3 · Chorus', 'Part 4 · Interlude', 'Part 5 · Final Chorus', 'Part 6 · Outro'];

  // Group optional transcribed TAB melody notes by bar number
  const barMelodyMap = new Map<number, number[]>();
  if (custom.tabEvents && custom.tabEvents.length > 0) {
    custom.tabEvents.forEach((ev) => {
      if (ev.rest || ev.notes.length === 0) return;
      const n = ev.notes[0];
      const midi = (OPEN_STRING_MIDI[n.s] ?? 40) + n.f;
      const bNo = ev.barNumber ?? (ev.measureIndex !== undefined ? ev.measureIndex + 1 : 1);
      const list = barMelodyMap.get(bNo) ?? [];
      list.push(midi);
      barMelodyMap.set(bNo, list);
    });
  }

  for (let start = 0; start < total; start += chunkSize) {
    const slice = custom.chords.slice(start, start + chunkSize);
    const sIdx = Math.floor(start / chunkSize);
    const playStyle: SectionPlayStyle =
      custom.timeSig === '3/4'
        ? sIdx % 2 === 1
          ? 'strum-waltz'
          : 'arp-waltz'
        : sIdx === 2 || sIdx === 4
          ? 'strum-folk'
          : 'arp-53231323';
    sections.push({
      id: `custom-s${sIdx + 1}`,
      nameZh: sectionLabelsZh[sIdx] ?? `第 ${sIdx + 1} 段`,
      nameEn: sectionLabelsEn[sIdx] ?? `Part ${sIdx + 1}`,
      summaryZh: `第 ${start + 1}–${start + slice.length} 小节 · ${PLAY_STYLE_META[playStyle].labelZh}（${custom.key} 调 · ${custom.bpm} BPM）。`,
      summaryEn: `Bars ${start + 1}–${start + slice.length} · ${PLAY_STYLE_META[playStyle].labelEn}.`,
      playStyle,
      rhythmHintZh: PLAY_STYLE_META[playStyle].patternText,
      rhythmHintEn: PLAY_STYLE_META[playStyle].patternText,
      measures: slice.map((ch, idx) => {
        const barNo = start + idx + 1;
        return {
          bar: barNo,
          chord: ch,
          roman: computeRomanForKey(ch, custom.key),
          jianpu: buildJianpuGuide(ch, custom.key, beats, idx),
          beats,
          lyric: custom.lyrics?.[start + idx] || undefined,
          melodyMidi: barMelodyMap.get(barNo),
        };
      }),
    });
  }

  return {
    id: custom.id,
    title: custom.title,
    artist: custom.artist || '我的自建曲谱',
    key: custom.key,
    bpm: custom.bpm,
    timeSig: custom.timeSig,
    capo: custom.capo ?? 0,
    difficulty: 2,
    verified: false,
    hasLive: true,
    genreZh: '我的上传 · AI 拆解',
    genreEn: 'My Upload · Parsed',
    hookZh: '由你上传/粘贴并自动解析生成的完整多段交互式曲谱，支持六线谱红线跟弹与变调夹一键移调！',
    hookEn: 'Parsed from your uploaded chord sheet — full scrolling TAB & live capo transposition ready!',
    patternNameZh: '自定义和声进行',
    patternNameEn: 'Custom Chord Progression',
    aiTipsZh: [
      '点下方任意小节或六线谱音符可随时试听原声，或拖动变调夹一键换成 C / G 友好指型！',
      '可开启「段落循环」与「越练越快」，把最卡壳的一段圈出来反复攻克。',
    ],
    aiTipsEn: [
      'Tap any measure or TAB dot to audition, or shift the Capo to find easier open shapes.',
      'Loop tricky sections with Progressive Speed-Up enabled.',
    ],
    sections,
  };
}
