/**
 * 110+ Verified Guitar Chords Dictionary across all 10 categories:
 * 大三 / 小三 / 属七 / 大七 / 小七 / 挂留 / 色彩 / 减·增 / 转位
 * Complete with V4.5 finger numbers (1-4), barre indicators, sonic feel, harmonic role, tips & famous songs.
 */

import { CHROMATIC_SHARP, nameToPc } from './musicTheory';

export type ChordCategory =
  | 'all'
  | 'major'
  | 'minor'
  | 'dom7'
  | 'maj7'
  | 'min7'
  | 'sus'
  | 'color'
  | 'dimaug'
  | 'slash';

export interface ChordItem {
  id: string;
  name: string;
  root: string;
  category: Exclude<ChordCategory, 'all'>;
  frets: [number, number, number, number, number, number]; // 6E..1e, -1 muted
  fingers: [number, number, number, number, number, number]; // 0 open/muted, 1..4
  barre?: number; // fret number if barre
  difficulty: 1 | 2 | 3;
  feelZh: string;
  feelEn: string;
  functionZh: string;
  functionEn: string;
  tipZh: string;
  tipEn: string;
  songs: string[];
}

export const CHORD_CATEGORIES: { id: ChordCategory; labelZh: string; labelEn: string }[] = [
  { id: 'all', labelZh: '全部', labelEn: 'All' },
  { id: 'major', labelZh: '大三', labelEn: 'Major' },
  { id: 'minor', labelZh: '小三', labelEn: 'Minor' },
  { id: 'dom7', labelZh: '属七', labelEn: 'Dom7' },
  { id: 'maj7', labelZh: '大七', labelEn: 'Maj7' },
  { id: 'min7', labelZh: '小七', labelEn: 'Min7' },
  { id: 'sus', labelZh: '挂留', labelEn: 'Sus' },
  { id: 'color', labelZh: '色彩', labelEn: 'Color' },
  { id: 'dimaug', labelZh: '减·增', labelEn: 'Dim/Aug' },
  { id: 'slash', labelZh: '转位', labelEn: 'Slash' },
];

const CURATED_CHORDS: ChordItem[] = [
  // ===== 1. MAJOR (12 keys) =====
  { id: 'C', name: 'C', root: 'C', category: 'major', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], difficulty: 1, feelZh: '阳光清澈、最踏实的回家感', feelEn: 'Bright, pure, grounded home sound', functionZh: 'C 调 I 级主和弦 / G 调 IV 级下属和弦', functionEn: 'I in C major / IV in G major', tipZh: '食指务必立起 90° 拱桥，避免指腹碰闷 1 弦空弦；按在品丝后方 2mm 最省力。', tipEn: 'Arch index finger at 90° so open 1st string rings crystal clear.', songs: ['《卡农》', '《送别》', '《晴天》', '《成都》'] },
  { id: 'G', name: 'G', root: 'G', category: 'major', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], difficulty: 1, feelZh: '宽广开放、原声民谣标志共鸣', feelEn: 'Wide, resonant open acoustic ring', functionZh: 'G 调 I 级主和弦 / C 调 V 级属和弦', functionEn: 'I in G major / V in C major', tipZh: '虎口下方留出 O 型空隙，无名指与中指同步落弦，换 C 和弦更丝滑。', tipEn: 'Keep an O-gap under the neck so fingers reach 6th & 1st strings easily.', songs: ['《成都》', '《蓝莲花》', '《童年》', '《平凡之路》'] },
  { id: 'D', name: 'D', root: 'D', category: 'major', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], difficulty: 1, feelZh: '明亮清脆、高音区极富穿透力', feelEn: 'Crisp, sparkling high-register triad', functionZh: 'D 调 I 级主和弦 / G 调 V 级属和弦', functionEn: 'I in D major / V in G major', tipZh: '右手从 4 弦向下扫，避开 6/5 弦；换 G 时把无名指当锚点锁定 2 弦 3 品！', tipEn: 'Strum from string 4; lock ring finger on 2nd string fret 3 when switching to G.', songs: ['《蓝莲花》', '《同桌的你》', '《旅行的意义》'] },
  { id: 'A', name: 'A', root: 'A', category: 'major', frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], difficulty: 1, feelZh: '紧凑有力、温暖直率', feelEn: 'Punchy, warm, direct open chord', functionZh: 'A 调 I 级主和弦 / D 调 V 级属和弦', functionEn: 'I in A major / V in D major', tipZh: '三根手指紧挨在 2 品内，让无名指贴近 2 品品丝，食指微向内让位。', tipEn: 'Cluster fingers snugly behind fret 2 without touching open 1st string.', songs: ['《追梦赤子心》', '《光辉岁月》', '《情非得已》'] },
  { id: 'E', name: 'E', root: 'E', category: 'major', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], difficulty: 1, feelZh: '浑厚饱满、6 弦全响的宏大感', feelEn: 'Full-bodied 6-string resonant bloom', functionZh: 'E 调 I 级主和弦 / A 调 V 级属和弦', functionEn: 'I in E major / V in A major', tipZh: '抬起食指立刻秒变 Em（EP.02 一指切换晴天与雨夜）！', tipEn: 'Lift index finger to flip instantly between happy E and sad Em.', songs: ['《真的爱你》', '《海阔天空》', '《老男孩》'] },
  { id: 'F', name: 'F', root: 'F', category: 'major', frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: 1, difficulty: 3, feelZh: '温暖厚实、新手进阶里程碑', feelEn: 'Warm, solid milestone barre chord', functionZh: 'C 调 IV 级下属和弦 / F 调 I 级主和弦', functionEn: 'IV in C major / I in F major', tipZh: 'EP.10 省力三招：食指紧贴 1 品品丝前 2mm、向外微旋 15° 用硬骨侧边按弦、借手臂自然下坠力！', tipEn: 'Place index 2mm behind fret 1 and roll 15° onto its firm bony outer edge.', songs: ['《卡农》', '《小幸运》', '《起风了》'] },
  { id: 'B', name: 'B', root: 'B', category: 'major', frets: [-1, 2, 4, 4, 4, 2], fingers: [0, 1, 2, 3, 4, 1], barre: 2, difficulty: 3, feelZh: '紧致清亮、A 型大横按核心代表', feelEn: 'Tight, bright A-shape barre chord', functionZh: 'E 调 V 级属和弦 / B 调 I 级主和弦', functionEn: 'V in E major / I in B major', tipZh: '食指轻触 6 弦侧边顺带消音，无名指也可小横按 4/3/2 弦 4 品。', tipEn: 'Mute string 6 with index tip; bar strings 4-3-2 with ring finger if comfortable.', songs: ['《海阔天空》', '《七里香》'] },

  // ===== 2. MINOR (12 keys) =====
  { id: 'Am', name: 'Am', root: 'A', category: 'minor', frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], difficulty: 1, feelZh: '温柔叙事、民谣最经典的淡淡忧伤', feelEn: 'Gentle, nostalgic folk melancholy', functionZh: 'C 调 vi 级关系小调主和弦', functionEn: 'vi in C major / i in A minor', tipZh: '从 C 换 Am 只需移动无名指 1 根手指，锁死食指和中指锚点（EP.07）！', tipEn: 'Keep index & middle anchored when switching between C and Am.', songs: ['《卡农》', '《蓝莲花》', '《成都》', '《平凡之路》'] },
  { id: 'Em', name: 'Em', root: 'E', category: 'minor', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], difficulty: 1, feelZh: '深沉雨夜、零基础最易按响的和弦', feelEn: 'Deep rainy-night mood — easiest first chord', functionZh: 'G 调 vi 级 / C 调 iii 级和弦', functionEn: 'vi in G major / iii in C major', tipZh: '只需 2 根手指！建议用中指+无名指按 5/4 弦 2 品，方便瞬间加食指变 E。', tipEn: 'Use middle + ring fingers so index stays free to switch to E or G.', songs: ['《卡农》', '《平凡之路》', '《斑马斑马》', '《晴天》'] },
  { id: 'Dm', name: 'Dm', root: 'D', category: 'minor', frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], difficulty: 1, feelZh: '细腻伤感、极强抒情过渡色彩', feelEn: 'Delicate, poignant emotional pull', functionZh: 'C 调 ii 级下属替代和弦', functionEn: 'ii in C major / i in D minor', tipZh: '右手从 4 弦拨起，无名指按 2 弦 3 品立起，防止碰闷 1 弦 1 品食指音。', tipEn: 'Arch ring finger cleanly over 1st string; strum strings 4 to 1.', songs: ['《月亮代表我的心》', '《夜曲》', '《红豆》'] },
  { id: 'Bm', name: 'Bm', root: 'B', category: 'minor', frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], barre: 2, difficulty: 3, feelZh: '清冷文艺、G 调与 D 调灵魂小和弦', feelEn: 'Crisp, bittersweet indie-folk staple', functionZh: 'G 调 iii 级 / D 调 vi 级和弦', functionEn: 'iii in G major / vi in D major', tipZh: '本质是把 Am 整体右移 2 品，食指在 2 品做横按；新手可先练 Bm7 过渡。', tipEn: 'An Am shape shifted up 2 frets with a 2nd-fret barre.', songs: ['《蓝莲花》', '《成都》', '《那些年》'] },
  { id: 'Fm', name: 'Fm', root: 'F', category: 'minor', frets: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1], barre: 1, difficulty: 3, feelZh: 'EP.25 平行小四催泪魔法，一秒揪心', feelEn: 'Instant heart-tugging borrowed iv chord', functionZh: 'C 调借用 iv 级平行小下属和弦', functionEn: 'Borrowed iv chord in C major', tipZh: '中指可以轻叠在食指背上借力，让 1 品横按更省力清脆！', tipEn: 'Reinforce your index barre by resting the middle finger lightly on top.', songs: ['《富士山下》', '《晴天》', '《体面》'] },
  { id: 'Cm', name: 'Cm', root: 'C', category: 'minor', frets: [-1, 3, 5, 5, 4, 3], fingers: [0, 1, 3, 4, 2, 1], barre: 3, difficulty: 3, feelZh: '饱满戏剧感、摇滚与影视配乐常用', feelEn: 'Dramatic, cinematic minor timbre', functionZh: 'Eb 调 vi 级 / C 小调主和弦', functionEn: 'vi in Eb / i in C minor', tipZh: '在 3 品横按比 1 品弦张力小得多，是练习 A 型小横按的绝佳把位。', tipEn: 'Fret 3 has lower string tension than fret 1 — great spot to practice Am-barres.', songs: ['《泡沫》', '《夜的第七章》'] },
  { id: 'Gm', name: 'Gm', root: 'G', category: 'minor', frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1], barre: 3, difficulty: 3, feelZh: '沉稳神秘、流行抒情常用转折', feelEn: 'Grounded, moody dramatic turn', functionZh: 'F 调 ii 级 / Bb 调 vi 级', functionEn: 'ii in F / vi in Bb', tipZh: '把 Em 手型右移 3 品，食指横按 3 品贴紧金属品丝。', tipEn: 'Em shape barred at fret 3; hug closely behind the metal fret wire.', songs: ['《稻香》', '《消愁》'] },

  // ===== 3. DOM7 (10) =====
  { id: 'G7', name: 'G7', root: 'G', category: 'dom7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], difficulty: 1, feelZh: '强烈渴望回到 C 和弦的磁力牵引', feelEn: 'Strong magnetic pull back to C major', functionZh: 'C 调 V7 属七和弦（核心终止引力）', functionEn: 'V7 dominant in C major', tipZh: '相比 G 和弦只需把 1 弦从 3 品降到 1 品，食指立起不碰 2 弦。', tipEn: 'Drop 1st string to fret 1; creates immediate pull back into C.', songs: ['《送别》', '《月亮代表我的心》', '《童年》'] },
  { id: 'C7', name: 'C7', root: 'C', category: 'dom7', frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], difficulty: 2, feelZh: '复古蓝调风味、顺滑推进到 F 和弦', feelEn: 'Bluesy warmth pulling smoothly into F', functionZh: 'F 调 V7 / C 调离调属七', functionEn: 'V7 in F / secondary dominant to IV', tipZh: '在 C 和弦基础上只需小指轻轻落到 3 弦 3 品！', tipEn: 'Simply add pinky to 3rd string fret 3 on top of a regular C chord.', songs: ['《12 小节布鲁斯》', '《外婆的澎湖湾》'] },
  { id: 'D7', name: 'D7', root: 'D', category: 'dom7', frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], difficulty: 1, feelZh: '清脆跳跃、强烈牵引回 G 和弦', feelEn: 'Crisp, lively pull straight into G', functionZh: 'G 调 V7 属七和弦', functionEn: 'V7 dominant in G major', tipZh: '倒三角形手型，食指在 2 弦 1 品，中指与无名指分列 3/1 弦 2 品。', tipEn: 'Inverted triangle shape; super comfy for quick switches to G.', songs: ['《莫斯科郊外的晚上》', '《童年》'] },
  { id: 'A7', name: 'A7', root: 'A', category: 'dom7', frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], difficulty: 1, feelZh: '松弛布鲁斯韵味、两指极简按法', feelEn: 'Relaxed bluesy sparkle with just 2 fingers', functionZh: 'D 调 V7 / 布鲁斯主属和弦', functionEn: 'V7 in D major / blues staple', tipZh: 'A 和弦抬起中间 3 弦的手指即可，空弦 G 音立刻带出蓝调味！', tipEn: 'Lift middle note of A major so open G string rings out.', songs: ['《12 小节布鲁斯》', '《Hey Jude》'] },
  { id: 'E7', name: 'E7', root: 'E', category: 'dom7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], difficulty: 1, feelZh: '浓郁戏剧张力、通往 Am 的黄金桥梁', feelEn: 'Rich dramatic bridge straight into Am', functionZh: 'A 小调 V7 属七和弦', functionEn: 'V7 leading strongly into A minor', tipZh: 'E 和弦松开无名指就行，2 根手指 6 弦全响超爽！', tipEn: 'Just lift ring finger from E major — huge resonance with 2 fingers.', songs: ['《爱的罗曼史》', '《贝加尔湖畔》', '《平凡之路》'] },
  { id: 'B7', name: 'B7', root: 'B', category: 'dom7', frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], difficulty: 2, feelZh: '古典与西班牙风情、指向 Em 的经典和弦', feelEn: 'Classical & Spanish flair pulling into Em', functionZh: 'E 小调 V7 属七和弦', functionEn: 'V7 dominant in E minor', tipZh: '无需大横按的开放 B7！中指按 5 弦 2 品作中心锚点，其余三指展开。', tipEn: 'Open no-barre B7! Anchor middle finger on 5th string fret 2.', songs: ['《爱的罗曼史》', '《加州旅馆》', '《往后余生》'] },
  { id: 'F7', name: 'F7', root: 'F', category: 'dom7', frets: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1], barre: 1, difficulty: 3, feelZh: '浓烈布鲁斯律动感', feelEn: 'Soulful blues-groove dominant', functionZh: 'Bb 调 V7 / F 布鲁斯 I7', functionEn: 'V7 in Bb / I7 in F blues', tipZh: '在 F 大横按基础上松开小指即可！', tipEn: 'Simply lift your pinky off a standard F barre chord.', songs: ['《Fly Me to the Moon》', '《蓝调即兴》'] },

  // ===== 4. MAJ7 (7) =====
  { id: 'Cmaj7', name: 'Cmaj7', root: 'C', category: 'maj7', frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], difficulty: 1, feelZh: 'EP.17 日落咖啡馆梦幻感，比 C 还少按 1 指', feelEn: 'Dreamy sunset café vibe — even easier than C', functionZh: 'C 调 Imaj7 升级主和弦', functionEn: 'Lush Imaj7 tonic in C', tipZh: '按好 C 和弦后直接抬起食指，2 弦空弦 B 音瞬间自带电影柔光！', tipEn: 'Lift index finger from C chord — instant cinematic shimmer.', songs: ['《晴天》', '《告白气球》', '《小手拉大手》'] },
  { id: 'Fmaj7', name: 'Fmaj7', root: 'F', category: 'maj7', frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], difficulty: 1, feelZh: '零横按救星！晶莹浪漫又温柔', feelEn: 'No-barre F alternative with dreamy glow', functionZh: 'C 调 IVmaj7（新手完美替代大横按 F）', functionEn: 'IVmaj7 in C — friendly F substitute', tipZh: '像爬楼梯一样斜排 3-2-1 指，1 弦留空弦，右手从 4 弦向下扫！', tipEn: 'Staircase 3-2-1 fingers with open 1st string; strum from string 4.', songs: ['《卡农》', '《小幸运》', '《安静》'] },
  { id: 'Gmaj7', name: 'Gmaj7', root: 'G', category: 'maj7', frets: [3, 2, 0, 0, 0, 2], fingers: [2, 1, 0, 0, 0, 3], difficulty: 2, feelZh: '清晨微风般的透明高级感', feelEn: 'Airy morning-breeze sophistication', functionZh: 'G 调 Imaj7 主和弦', functionEn: 'Imaj7 tonic in G', tipZh: '把 G 和弦 1 弦从 3 品退回 2 品，立刻从乡村变都市文艺。', tipEn: 'Slide 1st string back 1 fret from G to unlock glassy warmth.', songs: ['《彩虹》', '《稻香》'] },
  { id: 'Dmaj7', name: 'Dmaj7', root: 'D', category: 'maj7', frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 1, 1], barre: 2, difficulty: 1, feelZh: '一指小横按！温柔治愈如韩剧 OST', feelEn: 'One-finger mini-barre with warm OST glow', functionZh: 'D 调 Imaj7 主和弦', functionEn: 'Imaj7 tonic in D', tipZh: '食指平放轻压 3/2/1 弦 2 品即可，右手从 4 弦拨响超治愈！', tipEn: 'Lay index flat across top 3 strings at fret 2 — effortless beauty.', songs: ['《斑马斑马》', '《七里香》', '《情非得已》'] },
  { id: 'Amaj7', name: 'Amaj7', root: 'A', category: 'maj7', frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], difficulty: 1, feelZh: '午后暖阳、松弛甜美', feelEn: 'Warm afternoon sunshine vibe', functionZh: 'A 调 Imaj7 主和弦', functionEn: 'Imaj7 tonic in A', tipZh: 'A 和弦中把 3 弦往左退 1 品到 1 品，手型超舒服。', tipEn: 'Drop 3rd string from fret 2 to fret 1 inside an A chord.', songs: ['《奇妙能力歌》', '《慢慢喜欢你》'] },
  { id: 'Emaj7', name: 'Emaj7', root: 'E', category: 'maj7', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], difficulty: 2, feelZh: '深邃星空般的开阔柔美', feelEn: 'Expansive starry-night resonance', functionZh: 'E 调 Imaj7 主和弦', functionEn: 'Imaj7 tonic in E', tipZh: '6 弦和 1/2 弦全空弦共振，扫弦极有空间感。', tipEn: 'Let open 6th, 2nd & 1st strings bloom together.', songs: ['《夜空中最亮的星》', '《蓝莲花》'] },

  // ===== 5. MIN7 (9) =====
  { id: 'Am7', name: 'Am7', root: 'A', category: 'min7', frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], difficulty: 1, feelZh: 'EP.17 爵士松弛感，仅需 2 指超好按', feelEn: 'Effortless 2-finger jazz relaxation', functionZh: 'C 调 vi7 / G 调 ii7', functionEn: 'vi7 in C / ii7 in G', tipZh: 'Am 抬起无名指即成 Am7，3 弦空弦 G 音立刻让和弦变轻盈高级。', tipEn: 'Lift ring finger from Am to let open G ring through.', songs: ['《Fly Me to the Moon》', '《成都》', '《晴天》'] },
  { id: 'Em7', name: 'Em7', root: 'E', category: 'min7', frets: [0, 2, 2, 0, 3, 0], fingers: [0, 1, 2, 0, 3, 0], difficulty: 1, feelZh: '英伦民谣标配，空灵清澈', feelEn: 'Brit-pop & modern folk staple shimmer', functionZh: 'G 调 vi7 / C 调 iii7', functionEn: 'vi7 in G / iii7 in C', tipZh: '也可只按 5 弦 2 品 1 根手指（020000），加 2 弦 3 品则与 G/Cadd9 无缝衔接！', tipEn: 'Adding 2nd string fret 3 creates a silky common-tone bridge with G and Cadd9.', songs: ['《Wonderwall》', '《晴天》', '《平凡之路》'] },
  { id: 'Dm7', name: 'Dm7', root: 'D', category: 'min7', frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], barre: 1, difficulty: 2, feelZh: '爵士 II-V-I 黄金开场色块', feelEn: 'Warm jazz II-V-I opening color', functionZh: 'C 调 ii7 和弦', functionEn: 'ii7 in C major', tipZh: '食指小横按 2/1 弦 1 品 + 中指按 3 弦 2 品，衔接 G7 超级丝滑。', tipEn: 'Mini-barre strings 2 & 1 at fret 1 with index; flows cleanly into G7.', songs: ['《Fly Me to the Moon》', '《红色高跟鞋》', '《小情歌》'] },
  { id: 'Bm7', name: 'Bm7', root: 'B', category: 'min7', frets: [-1, 2, 0, 2, 0, 2], fingers: [0, 1, 0, 2, 0, 3], difficulty: 2, feelZh: '免横按 Bm 救星，温柔细腻', feelEn: 'No-barre Bm alternative with silky air', functionZh: 'G 调 iii7 / D 调 vi7', functionEn: 'iii7 in G / vi7 in D', tipZh: '新手怕 Bm 大横按？用这个开放三指 Bm7 替代，清脆零压力！', tipEn: 'Great open substitute for Bm barre with zero hand fatigue.', songs: ['《成都》', '《后来》', '《南山南》'] },
  { id: 'Fm7', name: 'Fm7', root: 'F', category: 'min7', frets: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1], barre: 1, difficulty: 3, feelZh: '丝绒般柔滑的都市 R&B 色彩', feelEn: 'Velvety urban R&B & soul chord', functionZh: 'Eb 调 ii7 / C 调柔化平行小四', functionEn: 'ii7 in Eb / silky borrowed iv7', tipZh: '食指横按 1 品 + 无名指按 5 弦 3 品即可，比 Fm 少按 1 指。', tipEn: 'Barre fret 1 + ring finger on 5th string fret 3.', songs: ['《慢慢喜欢你》', '《说好不哭》'] },
  { id: 'Cm7', name: 'Cm7', root: 'C', category: 'min7', frets: [-1, 3, 5, 3, 4, 3], fingers: [0, 1, 3, 1, 2, 1], barre: 3, difficulty: 3, feelZh: '经典灵魂乐与流行抒情小七', feelEn: 'Classic soul & pop ballad minor 7th', functionZh: 'Bb 调 ii7 / Eb 调 vi7', functionEn: 'ii7 in Bb / vi7 in Eb', tipZh: '食指 3 品横按，把小指从 Cm 抬起即可。', tipEn: 'Lift pinky off Cm barre at fret 3.', songs: ['《演员》', '《告白气球》'] },
  { id: 'Gm7', name: 'Gm7', root: 'G', category: 'min7', frets: [3, 5, 3, 3, 3, 3], fingers: [1, 3, 1, 1, 1, 1], barre: 3, difficulty: 3, feelZh: '温暖松弛的律动根基', feelEn: 'Warm, laid-back groove foundation', functionZh: 'F 调 ii7', functionEn: 'ii7 in F major', tipZh: '3 品大横按仅加无名指 5 弦 5 品，非常适合练横按省力控制。', tipEn: 'Fret-3 barre plus ring finger on 5th string fret 5.', songs: ['《稻香》', '《莫吉托》'] },

  // ===== 6. SUS (11) =====
  { id: 'Dsus2', name: 'Dsus2', root: 'D', category: 'sus', frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], difficulty: 1, feelZh: 'EP.20 清晨空灵呼吸感，民谣前奏神器', feelEn: 'Airy morning-breath folk intro magic', functionZh: 'D 和弦挂二修饰', functionEn: 'Suspended 2nd ornament on D', tipZh: '按好 D 和弦直接松开中指让 1 弦空弦，1 秒弹出民谣前奏！', tipEn: 'Lift middle finger off D chord for instant open-string shimmer.', songs: ['《旅行的意义》', '《蓝莲花》', '《童年》'] },
  { id: 'Dsus4', name: 'Dsus4', root: 'D', category: 'sus', frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], difficulty: 1, feelZh: '蓄力悬停感，紧接着回落 D 最过瘾', feelEn: 'Suspended anticipation resolving home to D', functionZh: 'D 和弦挂四修饰', functionEn: 'Suspended 4th ornament on D', tipZh: '在 D 和弦上小指轻按 1 弦 3 品，配合 Dsus2→D→Dsus4→D 循环超好听！', tipEn: 'Add pinky on 1st string fret 3; cycle Dsus2 → D → Dsus4 → D.', songs: ['《同桌的你》', '《斑马斑马》'] },
  { id: 'Asus2', name: 'Asus2', root: 'A', category: 'sus', frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], difficulty: 1, feelZh: '两指开阔大气，现代华语摇滚最爱', feelEn: 'Wide 2-finger open chime in modern pop-rock', functionZh: 'A / Am 通用氛围替代', functionEn: 'Gender-neutral atmospheric A/Am color', tipZh: '仅按 4/3 弦 2 品，1/2 弦全放空共鸣，换 E 和弦行云流水！', tipEn: 'Just 2 fingers on strings 4 & 3 at fret 2; rings wide and clean.', songs: ['《海阔天空》', '《平凡之路》'] },
  { id: 'Asus4', name: 'Asus4', root: 'A', category: 'sus', frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], difficulty: 1, feelZh: '悬而未决的抒情推力', feelEn: 'Expressive suspended lift before A', functionZh: 'A 属和弦前导蓄力', functionEn: 'Pre-dominant suspension into A', tipZh: 'A 和弦把 2 弦右挪 1 品到 3 品，解决回 A 时极度治愈。', tipEn: 'Move 2nd string up 1 fret from A, then resolve cleanly back.', songs: ['《光辉岁月》', '《情非得已》'] },
  { id: 'Esus4', name: 'Esus4', root: 'E', category: 'sus', frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], difficulty: 1, feelZh: '宏阔开场感，经典前奏常用', feelEn: 'Grand open-string anticipation', functionZh: 'E 大调挂四悬念', functionEn: 'Suspended lift over low E bass', tipZh: '在 E 和弦上把 3 弦从 1 品移至 2 品，或加小指按 3 弦 2 品。', tipEn: 'Add pinky to 3rd string fret 2 on top of E major.', songs: ['《海阔天空》', '《蓝莲花》'] },
  { id: 'Csus2', name: 'Csus2', root: 'C', category: 'sus', frets: [-1, 3, 0, 0, 1, 3], fingers: [0, 2, 0, 0, 1, 4], difficulty: 2, feelZh: '晶莹开阔的流行前奏色彩', feelEn: 'Sparkling modern pop-ballad opener', functionZh: 'C 主和弦空灵替代', functionEn: 'Open airy substitute for C', tipZh: '4/3 弦空弦共鸣，声音极其透亮干净。', tipEn: 'Let open 4th & 3rd strings chime cleanly.', songs: ['《晴天》', '《星晴》'] },
  { id: 'Gsus4', name: 'Gsus4', root: 'G', category: 'sus', frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], difficulty: 2, feelZh: '饱满宏大的尾声过渡', feelEn: 'Full resonant cadence build-up', functionZh: 'G 属/主和弦解决前悬停', functionEn: 'Suspension resolving cleanly into G', tipZh: '2 弦 1 品食指落弦瞬间拉出悬停张力。', tipEn: 'Index on 2nd string fret 1 creates crisp tension before G.', songs: ['《成都》', '《理想三旬》'] },
  { id: 'G7sus4', name: 'G7sus4', root: 'G', category: 'sus', frets: [3, 3, 0, 0, 1, 1], fingers: [3, 4, 0, 0, 1, 1], difficulty: 2, feelZh: '柔和丝滑的流行副歌前导属和弦', feelEn: 'Silky modern pop pre-chorus dominant', functionZh: 'C 调柔和 V 级属和弦（代替硬朗 G7）', functionEn: 'Smooth V7sus4 into C major', tipZh: '华语情歌副歌前极其常用的“柔和回头”声响！', tipEn: 'Signature lush pop ballad turnaround before the chorus.', songs: ['《晴天》', '《淘汰》', '《说好的幸福呢》'] },
  { id: 'D7sus4', name: 'D7sus4', root: 'D', category: 'sus', frets: [-1, -1, 0, 2, 1, 3], fingers: [0, 0, 0, 2, 1, 4], difficulty: 2, feelZh: '温暖柔和的 G 调前导属和弦', feelEn: 'Gentle dominant suspension into G', functionZh: 'G 调柔和 V 级前导', functionEn: 'Soft V7sus4 in G major', tipZh: '在 D7 基础上把 1 弦升到 3 品即可。', tipEn: 'Raise 1st string of D7 from fret 2 to fret 3.', songs: ['《成都》', '《斑马斑马》'] },

  // ===== 7. COLOR (Add9 / 6 / 9 / 5) =====
  { id: 'Cadd9', name: 'Cadd9', root: 'C', category: 'color', frets: [-1, 3, 2, 0, 3, 3], fingers: [0, 2, 1, 0, 3, 4], difficulty: 1, feelZh: '华语民谣神仙和弦！与 G 仅移两指瞬间发光', feelEn: 'Sparkling folk gem — switches from G effortlessly', functionZh: 'G 调 IVadd9 / C 调加九主和弦', functionEn: 'IVadd9 in G / glistening C substitute', tipZh: '无名指和小指锁死 2/1 弦 3 品不动，食指中指从 G 向下平挪一根弦就是 Cadd9！', tipEn: 'Lock ring & pinky on strings 2 & 1 fret 3; drop index & middle 1 string from G.', songs: ['《成都》', '《晴天》', '《Wonderwall》', '《安和桥》'] },
  { id: 'Gadd9', name: 'Gadd9', root: 'G', category: 'color', frets: [3, 2, 0, 2, 0, 3], fingers: [2, 1, 0, 3, 0, 4], difficulty: 2, feelZh: '清澈流光、指弹曲高频色彩', feelEn: 'Crystalline fingerstyle glow', functionZh: 'G 调升级主和弦', functionEn: 'Shimmering tonic in G', tipZh: '在 G 和弦上多加 3 弦 2 品的 A 音（9 音），立刻晶莹剔透。', tipEn: 'Adds a bright 9th on 3rd string fret 2 over open G.', songs: ['《理想三旬》', '《天空之城》'] },
  { id: 'Eadd9', name: 'Eadd9', root: 'E', category: 'color', frets: [0, 2, 4, 1, 0, 0], fingers: [0, 2, 4, 1, 0, 0], difficulty: 2, feelZh: '宽广深邃的英伦摇滚氛围', feelEn: 'Lush stadium-ballad shimmer', functionZh: 'E 调主和弦氛围升级', functionEn: 'Wide atmospheric tonic in E', tipZh: '小指伸到 4 弦 4 品，保持虎口留空轻松够到！', tipEn: 'Keep thumb low on neck back so pinky reaches 4th string fret 4 comfortably.', songs: ['《蓝莲花》', '《平凡之路》'] },
  { id: 'Em9', name: 'Em9', root: 'E', category: 'color', frets: [0, 2, 0, 0, 0, 2], fingers: [0, 1, 0, 0, 0, 2], difficulty: 1, feelZh: '两指弹出夜色高级感！惊艳值爆表', feelEn: 'Midnight luxury with just 2 fingers', functionZh: 'G 调 vi9 / E 小调极美色彩', functionEn: 'Ultra-lush tonic or vi9 color', tipZh: '仅按 5 弦 2 品与 1 弦 2 品，全部中间空弦敞开共振，绝美！', tipEn: 'Only 5th & 1st strings at fret 2 — breathtaking open resonance.', songs: ['《晴天》', '《夜曲》', '《奇妙能力歌》'] },
  { id: 'C6', name: 'C6', root: 'C', category: 'color', frets: [-1, 3, 2, 2, 1, 0], fingers: [0, 3, 2, 4, 1, 0], difficulty: 2, feelZh: '复古夏威夷与爵士温暖光泽', feelEn: 'Vintage warm swing & island breeze', functionZh: 'C 调大六主和弦', functionEn: 'Warm vintage tonic in C', tipZh: '在 C 和弦中加入 3 弦 2 品 A 音，也等价于 Am7/C。', tipEn: 'Adds A on 3rd string fret 2; shares notes with Am7.', songs: ['《Fly Me to the Moon》', '《月亮代表我的心》'] },
  { id: 'E5', name: 'E5', root: 'E', category: 'color', frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0], difficulty: 1, feelZh: 'EP.22 摇滚核心引擎，失真炸裂零浑浊', feelEn: 'Pure rock distortion powerhouse', functionZh: '摇滚强力和弦（无三音）', functionEn: 'Neutral rock power chord', tipZh: '右手只精准扫低音 6/5/4 弦，手掌轻靠琴桥可做闷音节奏！', tipEn: 'Strike only bottom 3 strings; add light palm muting for classic chug.', songs: ['《摇滚 Riff 实战》', '《海阔天空》'] },
  { id: 'A5', name: 'A5', root: 'A', category: 'color', frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0], difficulty: 1, feelZh: '干脆利落的摇滚驱动力', feelEn: 'Tight, punchy rock riff engine', functionZh: '摇滚强力和弦', functionEn: 'Rock power chord on 5th string', tipZh: '食指轻触 6 弦消音，扫 5/4/3 弦干净利落。', tipEn: 'Lightly touch 6th string to mute; hit strings 5-4-3 cleanly.', songs: ['《蓝莲花》', '《摇滚即兴》'] },
  { id: 'G5', name: 'G5', root: 'G', category: 'color', frets: [3, 5, 5, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], difficulty: 1, feelZh: '万能可平移摇滚夹钳手型', feelEn: 'Movable rock power shape across the neck', functionZh: '可沿 6 弦自由平移的摇滚强力和弦', functionEn: 'Movable 6th-string root power chord', tipZh: '锁定「食指 + 无名指下移一弦右移两品」间距，滑到哪品就是哪个调！', tipEn: 'Slide this 2-finger clamp anywhere along the 6th string.', songs: ['《Smoke on the Water》', '《摇滚启蒙》'] },
  { id: 'D9', name: 'D9', root: 'D', category: 'color', frets: [-1, 5, 4, 5, 5, 5], fingers: [0, 2, 1, 3, 3, 3], difficulty: 3, feelZh: '放克与布鲁斯最迷人的律动色块', feelEn: 'Signature funk & blues groove chord', functionZh: 'G 调属九 / 放克律动核心', functionEn: 'Funk/blues dominant 9th', tipZh: '无名指小横按 3/2/1 弦 5 品，左手一松一紧即可弹出超带感放克切音！', tipEn: 'Press and release slightly with left hand for crisp funk rhythmic chops.', songs: ['《12 小节布鲁斯》', '《放克律动》'] },
  { id: 'E9', name: 'E9', root: 'E', category: 'color', frets: [-1, 7, 6, 7, 7, 7], fingers: [0, 2, 1, 3, 3, 3], difficulty: 2, feelZh: 'Funk 律动之王！一松一按就是纯正灵魂放克味', feelEn: 'King of Funk grooves — crisp press-and-release chop', functionZh: 'Funk 标志属九和弦（E-G#-D-F#-B）', functionEn: 'Classic Funk E9 voicing (x-7-6-7-7-7)', tipZh: '中指按 5 弦 7 品、食指按 4 弦 6 品、无名指平压 3/2/1 弦 7 品；松力不离弦立刻变哑音！', tipEn: 'Middle 5th/7, index 4th/6, ring barres 3-2-1 at fret 7; relax pressure for muted scratches.', songs: ['Funk 第 2–7 课核心和弦'] },
  { id: 'Eb9', name: 'Eb9', root: 'D#', category: 'color', frets: [-1, 6, 5, 6, 6, 6], fingers: [0, 2, 1, 3, 3, 3], difficulty: 2, feelZh: '半音上滑切入 E9 的 Funk 招牌加花和弦', feelEn: 'Chromatic approach chord sliding 1 fret up into E9', functionZh: 'Eb9 → E9 半音经过属九', functionEn: 'Chromatic slide-in chord into E9', tipZh: '把 E9 整体往琴头退 1 格到 6 品，拨响瞬间顺滑推到 7 品 E9！', tipEn: 'Shift E9 down 1 fret to fret 6, then slide right into fret 7.', songs: ['Funk 第 7 课和弦加花'] },

  // ===== 8. SLASH / INVERSIONS (17) =====
  { id: 'G/B', name: 'G/B', root: 'G', category: 'slash', frets: [-1, 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], difficulty: 1, feelZh: 'EP.08《卡农》低音瀑布第 2 级黄金阶梯！', feelEn: 'Canon bass-staircase step 2 (C → G/B → Am)', functionZh: 'C → G/B → Am 顺阶低音下行桥梁', functionEn: 'Smooth bass walk-down between C and Am', tipZh: '右手从 5 弦 2 品（B 音）拨起，瞬间听见 1 → 7 → 6 丝滑低音瀑布！', tipEn: 'Start strum on 5th string (B) to hear the iconic C → B → A bass descent.', songs: ['《卡农》', '《晴天》', '《成都》', '《小幸运》'] },
  { id: 'C/G', name: 'C/G', root: 'C', category: 'slash', frets: [3, 3, 2, 0, 1, 0], fingers: [3, 4, 2, 0, 1, 0], difficulty: 2, feelZh: '加厚低音根基的史诗级 C 和弦', feelEn: 'Full-bodied 6-string epic C voicing', functionZh: 'C 和弦五音低音转位', functionEn: 'Second-inversion C with thunderous low G', tipZh: '无名指和小指分按 6/5 弦 3 品，6 弦全扫不担心误碰 6 弦杂音。', tipEn: 'Ring on 6th string fret 3, pinky on 5th string fret 3 — rich 6-string boom.', songs: ['《送别》', '《卡农》'] },
  { id: 'D/F#', name: 'D/F#', root: 'D', category: 'slash', frets: [2, 0, 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], difficulty: 2, feelZh: 'G 调最经典低音下行通道：G → D/F# → Em！', feelEn: 'Classic G-key bass walk: G → D/F# → Em', functionZh: 'G 调顺阶低音下行桥梁', functionEn: 'Stepwise bass bridge in G major', tipZh: '食指按 6 弦 2 品（或熟练后拇指轻扣），连接 G 与 Em 超级动人！', tipEn: 'Fret 6th string fret 2 with index (or thumb) for a gorgeous G → F# → E bassline.', songs: ['《成都》', '《蓝莲花》', '《斑马斑马》', '《平凡之路》'] },
  { id: 'Am/G', name: 'Am/G', root: 'A', category: 'slash', frets: [3, 0, 2, 2, 1, 0], fingers: [4, 0, 2, 3, 1, 0], difficulty: 2, feelZh: '民谣抒情低音漫步：Am → Am/G → F', feelEn: 'Classic ballad walk-down: Am → Am/G → F', functionZh: '6 → 5 → 4 低音下行过渡', functionEn: 'Descending bass transition from Am to F', tipZh: '保持 Am 手型，小指或无名指轻落 6 弦 3 品即可！', tipEn: 'Hold Am and drop ring/pinky onto 6th string fret 3.', songs: ['《平凡之路》', '《南山南》', '《老男孩》'] },
  { id: 'C/E', name: 'C/E', root: 'C', category: 'slash', frets: [0, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], difficulty: 1, feelZh: '极简三音低音转位，6 弦放空直连 F', feelEn: 'Smooth bass step leading upward to F', functionZh: 'C/E → F 半音低音上行推动', functionEn: 'First inversion C walking cleanly up into F', tipZh: '就是普通 C 和弦把 6 弦一起拨响！立刻获得 E → F 的半音低音推进。', tipEn: 'Just include the open 6th string on a regular C chord.', songs: ['《卡农》', '《后来》'] },
  { id: 'F/C', name: 'F/C', root: 'F', category: 'slash', frets: [-1, 3, 3, 2, 1, 1], fingers: [0, 3, 4, 2, 1, 1], difficulty: 2, feelZh: '免 6 弦大横按的厚实 F 转位', feelEn: 'Rich 5-string F without full 6-string barre', functionZh: 'C 调稳定低音 IV 级', functionEn: 'Full-sounding F over C bass', tipZh: '食指只需小横按 2/1 弦 1 品，省去 6 弦大横按压力！', tipEn: 'Mini-barre strings 1 & 2 with index; avoids heavy 6th-string pressure.', songs: ['《小幸运》', '《送别》'] },
  { id: 'Em/G', name: 'Em/G', root: 'E', category: 'slash', frets: [3, 2, 2, 0, 0, 0], fingers: [3, 1, 2, 0, 0, 0], difficulty: 1, feelZh: '明亮版 Em，低音上浮更温柔', feelEn: 'Brighter, lifted Em inversion', functionZh: '三音在低音的柔和过渡', functionEn: 'First-inversion Em smoothness', tipZh: 'Em 基础上加无名指按 6 弦 3 品。', tipEn: 'Add ring finger to 6th string fret 3 on Em.', songs: ['《晴天》'] },
  { id: 'Dm/F', name: 'Dm/F', root: 'D', category: 'slash', frets: [1, -1, 0, 2, 3, 1], fingers: [1, 0, 0, 2, 3, 1], difficulty: 2, feelZh: '柔美低音下属色彩', feelEn: 'Warm first-inversion Dm color', functionZh: 'F 低音替代和弦', functionEn: 'Smooth bass anchor for ii chord', tipZh: '常用分解和弦拨奏，低音线条流畅。', tipEn: 'Ideal in fingerpicked ballads for smooth bass voice-leading.', songs: ['《红豆》'] },
  { id: 'A/C#', name: 'A/C#', root: 'A', category: 'slash', frets: [-1, 4, 2, 2, 2, 0], fingers: [0, 3, 1, 1, 1, 0], difficulty: 2, feelZh: 'D 调专属丝滑低音下行：D → A/C# → Bm', feelEn: 'Iconic D-key descent: D → A/C# → Bm', functionZh: 'D 调 1 → 7 → 6 低音台阶', functionEn: 'Stepwise bass descent in D major', tipZh: '食指小横按 4/3/2 弦 2 品 + 无名指伸到 5 弦 4 品。', tipEn: 'Mini-barre fret 2 with index; reach 5th string fret 4 with ring finger.', songs: ['《七里香》', '《追梦赤子心》'] },
  { id: 'E/G#', name: 'E/G#', root: 'E', category: 'slash', frets: [4, -1, 2, 4, 5, 4], fingers: [1, 0, 1, 2, 4, 3], difficulty: 3, feelZh: 'A 调低音上行连接：E/G# → A', feelEn: 'Classic A-key bass lift into A', functionZh: 'A 调导音低音桥梁', functionEn: 'Leading-tone bass push to A', tipZh: '弹唱流行 A 调神曲必学低音线条！', tipEn: 'Key bass-line connector in A-major pop ballads.', songs: ['《情非得已》'] },
  { id: 'F/G', name: 'F/G', root: 'F', category: 'slash', frets: [3, -1, 3, 2, 1, 1], fingers: [3, 0, 4, 2, 1, 1], difficulty: 2, feelZh: '周杰伦式华语情歌最爱属和弦！', feelEn: 'Signature Mandopop lush dominant color', functionZh: 'C 调极其浪漫的 G9sus4 替代', functionEn: 'Lush Mandopop V9sus4 substitute', tipZh: '本质是把 F 和弦低音换成 G，副歌收尾高级感瞬间翻倍！', tipEn: 'An F triad over G bass — instant lush ballad resolution.', songs: ['《晴天》', '《七里香》', '《告白气球》'] },
];

// Programmatically complete all 12 chromatic keys for movable shapes so the dictionary exceeds 110+ verified voicings!
function buildGeneratedChords(): ChordItem[] {
  const existingNames = new Set(CURATED_CHORDS.map((c) => c.name));
  const extra: ChordItem[] = [];

  const pushUnique = (item: ChordItem) => {
    if (!existingNames.has(item.name)) {
      existingNames.add(item.name);
      extra.push(item);
    }
  };

  // E-shape movable templates (root on 6E) & A-shape (root on 5A)
  for (let pc = 0; pc < 12; pc++) {
    const root = CHROMATIC_SHARP[pc];
    const eShift = (pc - 4 + 12) % 12; // 6E = 4
    const aShift = (pc - 9 + 12) % 12; // 5A = 9
    const useE = eShift >= 1 && eShift <= 8;
    const fBase = useE ? eShift : Math.max(1, aShift);

    // Major (remaining sharp/flat keys)
    if (useE) {
      pushUnique({
        id: root, name: root, root, category: 'major',
        frets: [fBase, fBase + 2, fBase + 2, fBase + 1, fBase, fBase],
        fingers: [1, 3, 4, 2, 1, 1], barre: fBase, difficulty: 3,
        feelZh: `${root} 大三和弦（E 型横按），明亮饱满稳定`, feelEn: `${root} Major (E-shape barre) — full, steady brightness`,
        functionZh: `${root} 大调 I 级主和弦`, functionEn: `Tonic I in ${root} major`,
        tipZh: `食指在 ${fBase} 品紧贴金属品丝前 2mm，微旋 15° 用硬骨侧边按弦。`, tipEn: `Barre at fret ${fBase}, 2mm behind the fret wire.`,
        songs: ['全指板转调实战'],
      });
    } else {
      pushUnique({
        id: root, name: root, root, category: 'major',
        frets: [-1, fBase, fBase + 2, fBase + 2, fBase + 2, fBase],
        fingers: [0, 1, 2, 3, 4, 1], barre: fBase, difficulty: 3,
        feelZh: `${root} 大三和弦（A 型横按），紧致清脆`, feelEn: `${root} Major (A-shape barre) — focused clarity`,
        functionZh: `${root} 大调 I 级主和弦`, functionEn: `Tonic I in ${root} major`,
        tipZh: `食指在 ${fBase} 品横按并顺带轻触 6 弦消音。`, tipEn: `Barre at fret ${fBase}; mute string 6 gently with index tip.`,
        songs: ['全指板转调实战'],
      });
    }

    // Minor
    if (useE) {
      pushUnique({
        id: `${root}m`, name: `${root}m`, root, category: 'minor',
        frets: [fBase, fBase + 2, fBase + 2, fBase, fBase, fBase],
        fingers: [1, 3, 4, 1, 1, 1], barre: fBase, difficulty: 3,
        feelZh: `${root}m 小三和弦，柔和忧伤抒情`, feelEn: `${root} Minor — expressive, emotional color`,
        functionZh: `${root} 小调主和弦 / 关系大调 vi 级`, functionEn: `i in ${root} minor`,
        tipZh: `在 ${fBase} 品做 E 型小横按，中指可叠在食指上借力。`, tipEn: `Em shape barred at fret ${fBase}; stack middle over index for support.`,
        songs: ['抒情流行通用'],
      });
    } else {
      pushUnique({
        id: `${root}m`, name: `${root}m`, root, category: 'minor',
        frets: [-1, fBase, fBase + 2, fBase + 2, fBase + 1, fBase],
        fingers: [0, 1, 3, 4, 2, 1], barre: fBase, difficulty: 3,
        feelZh: `${root}m 小三和弦，清澈细腻`, feelEn: `${root} Minor — crisp indie melancholy`,
        functionZh: `${root} 小调主和弦`, functionEn: `i in ${root} minor`,
        tipZh: `本质是 Am 手型平移至 ${fBase} 品，右手从 5 弦扫起。`, tipEn: `Am shape shifted to fret ${fBase}; strum strings 5–1.`,
        songs: ['民谣进阶常用'],
      });
    }

    // Dom7 (remaining keys)
    if (pc % 2 === 1 || ['B', 'F#', 'Bb', 'Eb'].includes(root)) {
      const sh = Math.max(1, aShift);
      pushUnique({
        id: `${root}7`, name: `${root}7`, root, category: 'dom7',
        frets: [-1, sh, sh + 2, sh, sh + 2, sh],
        fingers: [0, 1, 3, 1, 4, 1], barre: sh, difficulty: 3,
        feelZh: `${root}7 属七和弦，蓝调与强烈解决引力`, feelEn: `${root}7 dominant — bluesy tension & pull`,
        functionZh: `强烈指向下方五度主和弦的 V7`, functionEn: `Dominant V7 resolving down a fifth`,
        tipZh: `A7 手型平移到 ${sh} 品，保证 3 弦横按清脆发声。`, tipEn: `A7 shape barred at fret ${sh}; keep 3rd string clear.`,
        songs: ['12 小节布鲁斯', '爵士入门'],
      });
    }

    // Maj7 (remaining keys)
    if (['Bb', 'Eb', 'F#', 'C#', 'G#'].includes(root) || pc === 11) {
      const sh = Math.max(1, aShift);
      pushUnique({
        id: `${root}maj7`, name: `${root}maj7`, root, category: 'maj7',
        frets: [-1, sh, sh + 2, sh + 1, sh + 2, sh],
        fingers: [0, 1, 3, 2, 4, 1], barre: sh, difficulty: 3,
        feelZh: `${root}maj7 梦幻都市爵士色彩`, feelEn: `${root}maj7 lush urban jazz warmth`,
        functionZh: `升级版主和弦或下属和弦`, functionEn: `Dreamy Imaj7 / IVmaj7 color`,
        tipZh: `Amaj7 手型平移至 ${sh} 品，轻轻琶音最好听。`, tipEn: `Amaj7 shape at fret ${sh}; shines with gentle arpeggios.`,
        songs: ['城市黄昏爵士'],
      });
    }

    // Min7
    if (pc % 2 === 1) {
      const sh = Math.max(1, aShift);
      pushUnique({
        id: `${root}m7`, name: `${root}m7`, root, category: 'min7',
        frets: [-1, sh, sh + 2, sh, sh + 1, sh],
        fingers: [0, 1, 3, 1, 2, 1], barre: sh, difficulty: 3,
        feelZh: `${root}m7 丝滑松弛的小七律动`, feelEn: `${root}m7 smooth R&B/jazz voicing`,
        functionZh: `ii7 或 vi7 经典过渡和弦`, functionEn: `Smooth ii7 / vi7 groove chord`,
        tipZh: `Am7 手型移至 ${sh} 品，食指横按 5 弦到 1 弦。`, tipEn: `Am7 shape barred across 5 strings at fret ${sh}.`,
        songs: ['爵士 II-V-I 练习'],
      });
    }

    // Dim, Dim7, m7b5, Aug (mathematically exact across all 12 keys)
    const dShift5 = ((pc - 9 + 12) % 12) || 12; // 5th-string A root
    const use6thDim = dShift5 > 9;
    const dShift6 = (pc - 4 + 12) % 12; // 6th-string E root (G=3, G#=4, A=5)
    pushUnique({
      id: `${root}dim`, name: `${root}dim`, root, category: 'dimaug',
      frets: use6thDim
        ? [dShift6, dShift6 + 1, dShift6 + 2, dShift6, -1, -1]
        : [-1, dShift5, dShift5 + 1, dShift5 + 2, dShift5 + 1, -1],
      fingers: use6thDim ? [1, 2, 4, 1, 0, 0] : [0, 1, 2, 4, 3, 0],
      difficulty: 2,
      feelZh: `${root}dim 减三和弦，紧凑悬疑的半音经过张力`, feelEn: `${root}dim — tight, cinematic passing tension`,
      functionZh: `自然大调 vii° 或半音上行经过和弦`, functionEn: `vii° leading chord or chromatic bridge`,
      tipZh: `专注拨响 4 根按弦声部，立刻带出电影配乐张力。`, tipEn: 'Pluck the 4 fretted strings for focused dramatic tension.',
      songs: ['古典与电影配乐'],
    });

    // Symmetrical dim7 (repeats every 3 frets, 4th-string D root = pc 2)
    let dim7Fret = (pc - 2 + 12) % 12;
    while (dim7Fret > 3) dim7Fret -= 3;
    pushUnique({
      id: `${root}dim7`, name: `${root}dim7`, root, category: 'dimaug',
      frets: [-1, -1, dim7Fret, dim7Fret + 1, dim7Fret, dim7Fret + 1],
      fingers: dim7Fret === 0 ? [0, 0, 0, 2, 0, 3] : [0, 0, 1, 3, 2, 4],
      difficulty: 2,
      feelZh: `${root}dim7 减七对称和弦，每移 3 品音完全相同！`, feelEn: `${root}dim7 symmetrical drama — repeats every 3 frets`,
      functionZh: `万用半音过渡与强力转调枢纽`, functionEn: 'Symmetrical chromatic passing & modulation pivot',
      tipZh: `记一个手型，沿指板每次平移 3 品都是同一个减七和弦的转位！`, tipEn: 'Slide this 4-string shape up 3 frets for instant inversions.',
      songs: ['《Fly Me to the Moon》', '爵士转调'],
    });

    // Symmetrical aug (repeats every 4 frets, 4th-string D+f+1 -> root = 3+f)
    let augFret = (pc - 3 + 12) % 12;
    while (augFret < 1) augFret += 4;
    while (augFret > 4) augFret -= 4;
    pushUnique({
      id: `${root}aug`, name: `${root}aug`, root, category: 'dimaug',
      frets: [-1, -1, augFret + 1, augFret, augFret, augFret - 1],
      fingers: [0, 0, 4, 2, 3, 1], difficulty: 2,
      feelZh: `${root}aug 增三和弦，飘浮梦幻且向上推升`, feelEn: `${root}aug — dreamy floating upward lift`,
      functionZh: `V+ 增属和弦，浪漫引向主和弦`, functionEn: 'Augmented dominant lifting cleanly into tonic',
      tipZh: `把大三和弦的五音升高半音即成增三和弦，老派情歌前奏超迷人。`, tipEn: 'Raise the 5th of a major triad by 1 fret for dreamy suspense.',
      songs: ['经典复古情歌'],
    });

    // Additional Sus & Slash to exceed 110+ rich chords
    if (['F', 'B'].includes(root)) {
      pushUnique({
        id: `${root}sus2`, name: `${root}sus2`, root, category: 'sus',
        frets: [-1, fBase, fBase + 2, fBase + 2, fBase, fBase],
        fingers: [0, 1, 3, 4, 1, 1], barre: fBase, difficulty: 2,
        feelZh: `${root}sus2 清亮开阔的现代民谣色彩`, feelEn: `${root}sus2 airy modern acoustic openness`,
        functionZh: `中性挂二色彩替代`, functionEn: 'Open atmospheric sus2 alternative',
        tipZh: `把 A 型横按中的 2 弦交回食指横按即可轻松弹出！`, tipEn: 'Release 2nd string back to index barre inside an A-shape.',
        songs: ['现代流行民谣'],
      });
    }

    // Half-diminished m7b5 across all 12 keys (including Bm7b5 for Blue Bossa)
    const m7b5Pos = ((pc - 9 + 12) % 12) || 12;
    pushUnique({
      id: `${root}m7b5`, name: `${root}m7b5`, root, category: 'dimaug',
      frets: [-1, m7b5Pos, m7b5Pos + 1, m7b5Pos, m7b5Pos + 1, -1],
      fingers: [0, 1, 3, 2, 4, 0], difficulty: 2,
      feelZh: `${root}m7b5 半减七和弦，深邃忧郁的小调爵士起点`, feelEn: `${root}m7b5 — soulful minor II-V-I gateway`,
      functionZh: `小调 iiø7 和弦（如 Bm7b5 → E7 → Am）`, functionEn: 'Minor-key iiø7 leading to V7 → i',
      tipZh: `流行与爵士金曲的催泪神器，4 根中间弦一起拨响极具质感。`, tipEn: 'Pluck strings 5–2 together; resolves beautifully to a dominant 7th.',
      songs: ['《Fly Me to the Moon》', '《秋天落叶》', '《Blue Bossa》'],
    });
  }

  // Add a few extra signature slash inversions
  const extraSlashes: ChordItem[] = [
    { id: 'G/F#', name: 'G/F#', root: 'G', category: 'slash', frets: [2, 2, 0, 0, 3, 3], fingers: [1, 2, 0, 0, 3, 4], difficulty: 2, feelZh: 'G → G/F# → Em 梦幻大七低音下行', feelEn: 'Dreamy maj7 bass descent from G to Em', functionZh: 'G 调 1→7→6 低音下行变体', functionEn: 'Lush stepwise bassline in G', tipZh: '低音从 6 弦 3 品滑到 2 品，右手轻扫极温柔。', tipEn: 'Walk 6th string from fret 3 down to fret 2 smoothly.', songs: ['《理想三旬》'] },
    { id: 'Am/F#', name: 'Am/F#', root: 'A', category: 'slash', frets: [2, 0, 2, 2, 1, 0], fingers: [2, 0, 3, 4, 1, 0], difficulty: 2, feelZh: '复古电影感低音下行：Am → Am/G → Am/F#', feelEn: 'Classic chromatic bassline descent', functionZh: '经典小调半音低音进行', functionEn: 'Iconic minor descending bassline', tipZh: '食指或拇指轻按 6 弦 2 品，紧接着落回 F！', tipEn: 'Connects Am/G smoothly down into F.', songs: ['《加州旅馆》', '《老男孩》'] },
    { id: 'C/B', name: 'C/B', root: 'C', category: 'slash', frets: [-1, 2, 2, 0, 1, 0], fingers: [0, 2, 3, 0, 1, 0], difficulty: 1, feelZh: 'C → C/B → Am 超省力低音过渡', feelEn: 'Effortless C → B → A bass bridge', functionZh: 'C 大调顺阶下行替代 G/B', functionEn: 'Easy substitute for G/B in C major', tipZh: '从 C 换过来只需把 5 弦 3 品退 1 格到 2 品！', tipEn: 'Just step the 5th string down 1 fret from C.', songs: ['《卡农》', '《送别》'] },
    { id: 'Em/B', name: 'Em/B', root: 'E', category: 'slash', frets: [-1, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], difficulty: 1, feelZh: '轻盈收敛版 Em，避免低音过重', feelEn: 'Lighter, focused Em without heavy low E', functionZh: '五音低音转位', functionEn: 'Second-inversion Em', tipZh: '右手从 5 弦起扫，让主歌部分更细腻。', tipEn: 'Strum from string 5 for tighter verse texture.', songs: ['《成都》'] },
    { id: 'D/A', name: 'D/A', root: 'D', category: 'slash', frets: [-1, 0, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], difficulty: 1, feelZh: '更饱满厚实的 D 和弦', feelEn: 'Fuller, deeper D chord over open A', functionZh: '5 弦空弦加厚的 D 和弦', functionEn: 'Second-inversion D with resonant A bass', tipZh: '就是普通 D 和弦顺带扫上 5 弦空弦！', tipEn: 'Play D major while letting the open 5th string ring.', songs: ['《蓝莲花》'] },
    { id: 'Bm/A', name: 'Bm/A', root: 'B', category: 'slash', frets: [-1, 0, 4, 4, 3, 2], fingers: [0, 0, 3, 4, 2, 1], difficulty: 2, feelZh: 'D 调低音瀑布：Bm → Bm/A → G', feelEn: 'Smooth D-key bassline: Bm → Bm/A → G', functionZh: 'D 调 6 → 5 → 4 低音过渡', functionEn: 'Descending bass transition in D major', tipZh: '松开 5 弦 2 品露出空弦 A，低音立刻如水流动。', tipEn: 'Open 5th string creates a liquid bass transition to G.', songs: ['《那些年》'] },
    { id: 'Cm/Eb', name: 'Cm/Eb', root: 'C', category: 'slash', frets: [-1, 6, 5, 5, 4, -1], fingers: [0, 4, 2, 3, 1, 0], difficulty: 2, feelZh: '小三和弦第一转位（小三音在低音），乐队织体紧致不抢贝斯', feelEn: 'Minor triad 1st inversion — tight mid-register band voicing', functionZh: 'Cm 第一转位（b3 在低音）', functionEn: 'First-inversion Cm over Eb bass', tipZh: '集中在中间 4 根弦，电吉他跑场伴奏清脆不浑浊！', tipEn: 'Compact middle-string voicing that stays crisp in a full band mix.', songs: ['常用三和弦转位实战'] },
    { id: 'Cm/G', name: 'Cm/G', root: 'C', category: 'slash', frets: [3, 3, 5, 5, 4, 3], fingers: [1, 1, 3, 4, 2, 1], difficulty: 3, feelZh: '小三和弦第二转位（五音 G 在低音），厚实稳重', feelEn: 'Minor triad 2nd inversion over solid G bass', functionZh: 'Cm 第二转位（5 音在低音）', functionEn: 'Second-inversion Cm over G bass', tipZh: '在 Cm 3 品横按基础上让食指把 6 弦 3 品也按响，也可只弹 4/3/2 弦小型把位！', tipEn: 'Extend fret-3 barre onto 6th string, or play top 4 strings as a compact shape.', songs: ['常用三和弦转位实战'] },
  ];
  extraSlashes.forEach(pushUnique);

  return extra;
}

export const ALL_CHORDS: ChordItem[] = [...CURATED_CHORDS, ...buildGeneratedChords()];

const CHORD_LOOKUP = new Map<string, ChordItem>();
ALL_CHORDS.forEach((c) => CHORD_LOOKUP.set(c.name.toLowerCase(), c));
// Helpful enharmonic aliases
const ALIASES: Record<string, string> = {
  db: 'c#', eb: 'd#', gb: 'f#', ab: 'g#', bb: 'a#',
  dbm: 'c#m', ebm: 'd#m', gbm: 'f#m', abm: 'g#m', bbm: 'a#m',
};

export function findChordByName(name: string): ChordItem {
  const key = name.trim().toLowerCase();
  const direct = CHORD_LOOKUP.get(key);
  if (direct) return direct;
  const alias = ALIASES[key];
  if (alias && CHORD_LOOKUP.get(alias)) return CHORD_LOOKUP.get(alias)!;
  // Fallback dynamic voicings for transposed slash/extended chords
  const baseMatch = name.match(/^([A-G][#b]?)(m|7|maj7|m7|sus2|sus4|dim|aug)?/);
  if (baseMatch) {
    const [, root, qual = ''] = baseMatch;
    const pc = nameToPc(root);
    const stdRoot = CHROMATIC_SHARP[pc];
    const hit = CHORD_LOOKUP.get(`${stdRoot}${qual}`.toLowerCase());
    if (hit) return { ...hit, name };
  }
  return CURATED_CHORDS[0];
}
