/**
 * All 21 Interactive Training Drills matching guitar123.cc's exact 4 categories:
 * 热身 Warmup (6) · 节奏 Rhythm (7) · 听力 Ear Training (5) · 音阶与识谱 Scales & Reading (3)
 */

export type DrillCategory = 'warmup' | 'rhythm' | 'ear' | 'scale';

export interface DrillItem {
  id: string;
  category: DrillCategory;
  nameZh: string;
  nameEn: string;
  stars: 1 | 2 | 3;
  descZh: string;
  descEn: string;
  aiTipZh: string;
  aiTipEn: string;
  defaultBpm: number;
  kind:
    | 'spider'
    | 'strum'
    | 'chord-switch'
    | 'rhythm-tap'
    | 'ear-interval'
    | 'ear-chord'
    | 'ear-root'
    | 'fret-interval'
    | 'ear-function'
    | 'scale-improv'
    | 'staff-read'
    | 'key-sig';
  // Optional drill-specific parameters
  fingerPattern?: number[]; // e.g. [1,2,3,4] or [1,3,2,4]
  strumPattern?: ('D' | 'U' | 'x')[];
  chordCycle?: string[];
  rhythmMode?: 'basic4' | 'syncopated' | 'meter34' | 'poly32' | 'random-accent' | 'accel' | 'adaptive';
}

export const DRILL_CATEGORIES: { id: DrillCategory; nameZh: string; nameEn: string; color: string; bgSoft: string }[] = [
  { id: 'warmup', nameZh: '热身', nameEn: 'Warmup', color: '#FF2D55', bgSoft: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
  { id: 'rhythm', nameZh: '节奏', nameEn: 'Rhythm', color: '#F59E0B', bgSoft: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  { id: 'ear', nameZh: '听力', nameEn: 'Ear', color: '#06B6D4', bgSoft: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400' },
  { id: 'scale', nameZh: '音阶与识谱', nameEn: 'Scales & Reading', color: '#8B5CF6', bgSoft: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
];

export const ALL_DRILLS: DrillItem[] = [
  // ===== 1. 热身 Warmup (6) =====
  {
    id: 'chromatic-crawl',
    category: 'warmup',
    nameZh: '半音阶爬格子',
    nameEn: 'Chromatic Crawl',
    stars: 1,
    descZh: '1-2-3-4 顺序爬弦，建立 V4.5 四指永久色码与 2mm 贴品丝肌肉记忆',
    descEn: '1-2-3-4 chromatic ascent/descent for finger independence & 2mm fret accuracy',
    aiTipZh: '每根手指紧贴金属品丝后方 2mm，按完 1 指不要急着抬起，保留在弦上直到换弦！',
    aiTipEn: 'Land each fingertip 2mm behind the metal fret and keep fingers down until string switch.',
    defaultBpm: 72,
    kind: 'spider',
    fingerPattern: [1, 2, 3, 4],
  },
  {
    id: 'spider-walk',
    category: 'warmup',
    nameZh: '蜘蛛指法',
    nameEn: 'Spider Walk',
    stars: 2,
    descZh: '1-3-2-4 交叉跨指独立性训练，彻底根治无名指和小指“连体打架”',
    descEn: '1-3-2-4 cross-fingering to separate ring and pinky independence',
    aiTipZh: '速度放慢到 60 BPM，虎口留出 O 型空隙，让每根手指独立垂直落弦。',
    aiTipEn: 'Slow down to 60 BPM with an open thumb O-gap so every fingertip drops cleanly at 90°.',
    defaultBpm: 64,
    kind: 'spider',
    fingerPattern: [1, 3, 2, 4],
  },
  {
    id: 'alt-strum',
    category: 'warmup',
    nameZh: '交替扫弦',
    nameEn: 'Alternate Strumming',
    stars: 1,
    descZh: '下-上-下-上 匀速手腕钟摆热身，告别僵硬“锯木头”',
    descEn: 'Steady Down-Up-Down-Up wrist pendulum for loose acoustic flow',
    aiTipZh: 'EP.21 心法：像轻轻拧门把手一样转动手腕，拨片微倾 15° 顺滑掠过琴弦。',
    aiTipEn: 'Rotate the wrist like turning a doorknob with a 15° pick angle.',
    defaultBpm: 84,
    kind: 'strum',
    strumPattern: ['D', 'U', 'D', 'U', 'D', 'U', 'D', 'U'],
    chordCycle: ['G', 'Em', 'Cadd9', 'D'],
  },
  {
    id: 'folk-rhythm',
    category: 'warmup',
    nameZh: '民谣黄金节奏',
    nameEn: 'Classic Folk Strum',
    stars: 2,
    descZh: '下 — 下上 — 上下上（D · D-U · U-D-U），80% 华语民谣万能扫弦型',
    descEn: 'Down — Down-Up — Up-Down-Up universal acoustic groove',
    aiTipZh: 'EP.11 钟摆法则：第 3 拍下挥时故意“空扫不碰弦”，右手绝对不要停下来！',
    aiTipEn: 'Keep your wrist swinging nonstop — ghost-strum past the strings on beat 3 downstroke!',
    defaultBpm: 80,
    kind: 'strum',
    strumPattern: ['D', 'x', 'D', 'U', 'x', 'U', 'D', 'U'],
    chordCycle: ['C', 'G', 'Am', 'Fmaj7'],
  },
  {
    id: 'open-chords-loop',
    category: 'warmup',
    nameZh: '开放和弦组',
    nameEn: 'Open Chord Loop',
    stars: 1,
    descZh: 'C → G → Am → Fmaj7 经典 1-5-6-4 锚点切换，空中提前成型',
    descEn: 'C → G → Am → Fmaj7 anchor-finger transition drill',
    aiTipZh: 'EP.07 锚点手指法：C 换 Am 锁死食指与中指不动，只挪无名指速度翻倍！',
    aiTipEn: 'Lock shared anchor fingers (index & middle between C and Am) to double switching speed.',
    defaultBpm: 72,
    kind: 'chord-switch',
    chordCycle: ['C', 'G', 'Am', 'Fmaj7'],
  },
  {
    id: 'barre-chords-loop',
    category: 'warmup',
    nameZh: '大横按和弦',
    nameEn: 'Barre Chord Transitions',
    stars: 3,
    descZh: 'F → Bm → Gm → C 杠杆省力横按切换，攻克新手最大关卡',
    descEn: 'F → Bm → Gm → C leverage-physics barre endurance',
    aiTipZh: 'EP.10 省力三招：别靠虎口死掐！让食指贴品丝 2mm + 向外微旋 15° 用硬骨侧边按弦。',
    aiTipEn: 'Roll your index 15° onto its bony side 2mm behind the fret instead of squeezing the thumb.',
    defaultBpm: 62,
    kind: 'chord-switch',
    chordCycle: ['F', 'Bm', 'Gm', 'C'],
  },

  // ===== 2. 节奏 Rhythm (7) =====
  {
    id: 'rhythm-basic-4',
    category: 'rhythm',
    nameZh: '基础四拍',
    nameEn: 'Steady 4/4 Pulse',
    stars: 1,
    descZh: '跟着节拍点击屏幕或拍手，毫秒级测出你是抢拍还是拖拍',
    descEn: 'Tap along to 4/4 beats with millisecond early/late timing feedback',
    aiTipZh: 'EP.18 人体时钟：不要听见滴答声再反应，而是用身体晃动去“预判”下一拍落点。',
    aiTipEn: 'Feel the pulse in your shoulders and anticipate the beat instead of reacting late.',
    defaultBpm: 80,
    kind: 'rhythm-tap',
    rhythmMode: 'basic4',
  },
  {
    id: 'rhythm-syncopation',
    category: 'rhythm',
    nameZh: '切分音节奏',
    nameEn: 'Syncopation Feel',
    stars: 2,
    descZh: '强化反拍（and）与空拍重音，让普通扫弦立刻充满弹跳律动',
    descEn: 'Master off-beat “and” accents for infectious rhythmic bounce',
    aiTipZh: '心里默数 1-and-2-and-3-and-4-and，只在发光的高亮反拍点精准按下！',
    aiTipEn: 'Count 1-&-2-&-3-&-4-& aloud and nail only the highlighted off-beat pulses.',
    defaultBpm: 76,
    kind: 'rhythm-tap',
    rhythmMode: 'syncopated',
  },
  {
    id: 'rhythm-meter-switch',
    category: 'rhythm',
    nameZh: '变拍子切换',
    nameEn: '4/4 ↔ 3/4 Meter Switch',
    stars: 3,
    descZh: '在 4/4 流行拍与 3/4 华尔兹之间无缝切换，稳住强拍重音',
    descEn: 'Switch cleanly between 4/4 pop groove and 3/4 waltz without losing beat 1',
    aiTipZh: '死死盯住每小节第 1 拍的红光强拍，3/4 拍心里念“强-弱-弱”。',
    aiTipEn: 'Anchor on every glowing Beat 1; feel 3/4 as a swaying ONE-two-three.',
    defaultBpm: 84,
    kind: 'rhythm-tap',
    rhythmMode: 'meter34',
  },
  {
    id: 'rhythm-polyrhythm',
    category: 'rhythm',
    nameZh: '复合节奏 (3 对 2)',
    nameEn: '3-against-2 Polyrhythm',
    stars: 3,
    descZh: '节拍器走 3 连音、手拍走 2 拍（“吃-个-葡-萄”口诀轻松解开）',
    descEn: 'Metronome pulses 3 while you tap 2 — unlock pro rhythmic independence',
    aiTipZh: '记住经典口诀“一起 - 右 - 左 - 右”（Nice cup of tea），第 1 下永远重合！',
    aiTipEn: 'Say “Nice cup of tea” — both land together on beat 1, then alternate cleanly.',
    defaultBpm: 72,
    kind: 'rhythm-tap',
    rhythmMode: 'poly32',
  },
  {
    id: 'rhythm-random-accent',
    category: 'rhythm',
    nameZh: '随机重音',
    nameEn: 'Random Accents',
    stars: 2,
    descZh: '每小节随机点亮 1–2 个强拍位置，练就舞台即兴控场反应',
    descEn: 'Hit randomly highlighted accented beats each bar for razor-sharp reflexes',
    aiTipZh: '提前用余光扫下一小节的重音亮灯，保持手腕轻重对比分明。',
    aiTipEn: 'Read ahead to the highlighted accent markers and keep unaccented taps light.',
    defaultBpm: 82,
    kind: 'rhythm-tap',
    rhythmMode: 'random-accent',
  },
  {
    id: 'rhythm-accel',
    category: 'rhythm',
    nameZh: '渐进加速耐力',
    nameEn: 'Accelerating Endurance',
    stars: 3,
    descZh: '每 2 小节自动 +6 BPM 阶梯提速，检验高速下是否稳如时钟',
    descEn: 'Auto-accelerates +6 BPM every 2 bars to build high-speed lock',
    aiTipZh: '速度越快动作幅度要越小，放松肩膀和手指关节绝不耸肩！',
    aiTipEn: 'Make movements smaller and lighter as tempo rises; keep shoulders relaxed.',
    defaultBpm: 76,
    kind: 'rhythm-tap',
    rhythmMode: 'accel',
  },
  {
    id: 'rhythm-adaptive',
    category: 'rhythm',
    nameZh: '渐进式速度训练',
    nameEn: 'Adaptive Speed Trainer',
    stars: 2,
    descZh: '稳过 1 小节自动 +5 BPM，偏拍自动 -5 BPM，找到你的极限舒适区',
    descEn: '+5 BPM on clean bars, -5 BPM on slips to push your true clean tempo ceiling',
    aiTipZh: 'EP.18 考级提速法：永远在零失误的前提下小步提速，肌肉记忆才不会记错！',
    aiTipEn: 'Only speed up when clean — never drill mistakes into muscle memory.',
    defaultBpm: 80,
    kind: 'rhythm-tap',
    rhythmMode: 'adaptive',
  },

  // ===== 3. 听力 Ear Training (5) =====
  {
    id: 'ear-interval',
    category: 'ear',
    nameZh: '音程识别',
    nameEn: 'Interval Recognition',
    stars: 1,
    descZh: '听两个真实吉他音，辨别大二度到纯八度（10 题计分挑战）',
    descEn: 'Hear two plucked guitar notes and identify the interval (10-question quiz)',
    aiTipZh: '用熟悉旋律记音程：纯四度=《义勇军进行曲》开头，纯五度=《小星星》1-5！',
    aiTipEn: 'Anchor intervals to melodies: Perfect 5th = Twinkle Twinkle, Major 3rd = Doorbell.',
    defaultBpm: 80,
    kind: 'ear-interval',
  },
  {
    id: 'ear-chord',
    category: 'ear',
    nameZh: '和弦色彩辨别',
    nameEn: 'Chord Quality Ear',
    stars: 2,
    descZh: '闭眼听扫弦，瞬间分辨大三（晴天）/ 小三（雨夜）/ 属七 / 大七 / 挂留',
    descEn: 'Distinguish Major, Minor, Dom7, Maj7 & Sus4 purely by ear',
    aiTipZh: 'EP.02 情绪听辨法：大三明亮阳光、小三温柔忧伤、属七想回家、大七像日落咖啡馆。',
    aiTipEn: 'Major = sunny, Minor = rainy night, Dom7 = restless pull, Maj7 = sunset café.',
    defaultBpm: 80,
    kind: 'ear-chord',
  },
  {
    id: 'ear-root',
    category: 'ear',
    nameZh: '低音根音识别',
    nameEn: 'Bass Root Finder',
    stars: 3,
    descZh: '听一段流行和弦进行，抓出最底层的低音走向——无谱扒歌第一步',
    descEn: 'Hear a chord progression and identify its bass root motion — key to playing by ear',
    aiTipZh: 'EP.26 扒谱秘诀：先别管高音旋律，把耳朵沉到最浑厚的低音弦上哼出来！',
    aiTipEn: 'Ignore the shiny top strings and hum the deepest bass voice first.',
    defaultBpm: 80,
    kind: 'ear-root',
  },
  {
    id: 'fret-interval',
    category: 'ear',
    nameZh: '指板音程几何训练',
    nameEn: 'Fretboard Interval Shapes',
    stars: 2,
    descZh: 'EP.19 四大几何图形：在发光指板上直接点出指定音程坐标',
    descEn: 'Spot & tap exact interval geometry right on the glowing guitar fretboard',
    aiTipZh: '记住 4 个固定几何：正下方=纯四度、斜右 2 格=纯五度、斜左 1 格=大三度（跨 2 弦右移 1 格）！',
    aiTipEn: 'Straight down = P4, down 1 & right 2 = P5, down 1 & left 1 = M3 (shift +1 crossing B string).',
    defaultBpm: 80,
    kind: 'fret-interval',
  },
  {
    id: 'ear-function',
    category: 'ear',
    nameZh: '和弦级数功能训练',
    nameEn: 'Diatonic Chord Functions',
    stars: 3,
    descZh: '建立主和弦参照后，听辨 1-4-5-6 级数（大小小大大小减实战）',
    descEn: 'Hear the tonic cadence then identify I, ii, iii, IV, V, vi degrees by ear',
    aiTipZh: 'EP.27 T-S-D 能量三角：先听它是“在家(I/vi)”、“出发远行(IV/ii)”还是“站在悬崖想回家(V)”！',
    aiTipEn: 'Classify stability first: Home (I/vi), Departure (IV/ii), or Tension wanting home (V).',
    defaultBpm: 80,
    kind: 'ear-function',
  },

  // ===== 4. 音阶与识谱 Scales & Reading (3) =====
  {
    id: 'scale-improv',
    category: 'scale',
    nameZh: '音阶与 5 颗魔法音即兴',
    nameEn: 'Scale & Pentatonic Improv',
    stars: 1,
    descZh: '12 调 × 6 大音阶交互发光指板 + 4 种风格实时伴奏轨，零基础即刻 SOLO',
    descEn: '12 keys × 6 scales on interactive fretboard with Rock/Blues/Pop/Jazz backing tracks',
    aiTipZh: 'EP.13 核心秘诀：打开 Am 五声小调 + 流行/布鲁斯伴奏，只点发光圆点随便弹都不会跑调！',
    aiTipEn: 'Pick A Minor Pentatonic + Blues/Pop groove — every glowing dot sounds musical!',
    defaultBpm: 90,
    kind: 'scale-improv',
  },
  {
    id: 'staff-reading',
    category: 'scale',
    nameZh: '五线谱高音谱号识读',
    nameEn: 'Treble Staff Flashcards',
    stars: 1,
    descZh: '高音谱表随机音符闪卡（线间口诀辅助 + 真声吉他发声反馈）',
    descEn: 'Interactive treble-clef note flashcards with real guitar audio feedback',
    aiTipZh: '考级秒记口诀：四个间从下往上拼单词 F-A-C-E，五条线是 E-G-B-D-F！',
    aiTipEn: 'Spaces spell F-A-C-E from bottom to top; lines are E-G-B-D-F.',
    defaultBpm: 80,
    kind: 'staff-read',
  },
  {
    id: 'key-signatures',
    category: 'scale',
    nameZh: '调号升降号识别',
    nameEn: 'Key Signature Mastery',
    stars: 2,
    descZh: '看升/降号数量秒报大调与关系小调名（五度圈实战速记）',
    descEn: 'Bidirectional key-signature ↔ major/minor key recognition drill',
    aiTipZh: '终极速算：最后一个升号往上半音 = 大调名；倒数第二个降号直接就是大调名！',
    aiTipEn: 'Last sharp + 1 semitone = Major key; second-to-last flat IS the Major key!',
    defaultBpm: 80,
    kind: 'key-sig',
  },
];
