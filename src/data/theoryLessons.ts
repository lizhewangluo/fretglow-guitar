/**
 * 15 Interactive Music Theory Lessons across 6 Topic Groups
 * Matching guitar123.cc's exact 15-lesson mastery hub + enhanced with V4.5 visual memory hacks!
 */

export interface TheoryLesson {
  id: string;
  groupId: 'symbols' | 'intervals' | 'functions' | 'modes' | 'scales' | 'harmony';
  titleZh: string;
  titleEn: string;
  quickStartOrder?: number; // 1..5 for "5分钟乐理入门"
  epRef: string;
  summaryZh: string;
  summaryEn: string;
  hackZh: string;
  hackEn: string;
  pointsZh: string[];
  pointsEn: string[];
  demoChords: { label: string; chord: string }[];
  relatedToolPath: string;
  relatedToolLabelZh: string;
  relatedToolLabelEn: string;
}

export const THEORY_GROUPS: { id: TheoryLesson['groupId']; nameZh: string; nameEn: string; color: string }[] = [
  { id: 'symbols', nameZh: '和弦代号', nameEn: 'Chord Symbols', color: '#FF2D55' },
  { id: 'intervals', nameZh: '音程', nameEn: 'Intervals', color: '#06B6D4' },
  { id: 'functions', nameZh: '和弦功能', nameEn: 'Harmony Functions', color: '#F59E0B' },
  { id: 'modes', nameZh: '调式', nameEn: 'Modes', color: '#8B5CF6' },
  { id: 'scales', nameZh: '音阶与调', nameEn: 'Scales & Keys', color: '#10B981' },
  { id: 'harmony', nameZh: '进阶和声', nameEn: 'Advanced Harmony', color: '#EC4899' },
];

export const THEORY_LESSONS: TheoryLesson[] = [
  // ===== 1. 和弦代号 (3) =====
  {
    id: 'triads-vs-sevenths',
    groupId: 'symbols',
    quickStartOrder: 1,
    epRef: 'EP.02 & EP.17',
    titleZh: '三和弦与七和弦：一指切换晴天与日落',
    titleEn: 'Triads & 7th Chords: Instant Emotional Color',
    summaryZh: '三和弦决定晴天(大)还是雨夜(小)，再叠一颗七音就立刻升级成咖啡馆电影高级感。',
    summaryEn: 'Triads set sunny/rainy mood; adding a 7th unlocks lush café & jazz sophistication.',
    hackZh: '少按一根指口诀：C 抬食指 = Cmaj7（梦幻）、Am 抬无名指 = Am7（松弛）、E 抬食指 = Em（雨夜）！',
    hackEn: 'Lift-one-finger hack: C→Cmaj7 (dreamy), Am→Am7 (relaxed), E→Em (rainy)!',
    pointsZh: [
      '大三和弦 = 1-3-5（大三度+小三度，4+3 稳固金字塔）',
      '小三和弦 = 1-b3-5（三音退 1 品，立刻温柔忧伤）',
      '大七 Maj7 = 加大七度，梦幻浪漫；属七 7 = 加小七度，强力回家引力',
    ],
    pointsEn: [
      'Major Triad = 1-3-5 (4+3 semitones, sunny & grounded)',
      'Minor Triad = 1-b3-5 (drop the 3rd by 1 fret for instant emotion)',
      'Maj7 adds sunset glow; Dom7 adds restless gravity back home',
    ],
    demoChords: [
      { label: 'C (晴天)', chord: 'C' },
      { label: 'Cmaj7 (日落)', chord: 'Cmaj7' },
      { label: 'Am (雨夜)', chord: 'Am' },
      { label: 'Am7 (松弛)', chord: 'Am7' },
      { label: 'G7 (回家引力)', chord: 'G7' },
    ],
    relatedToolPath: '/tools/chords',
    relatedToolLabelZh: '打开 110+ 和弦字典试听',
    relatedToolLabelEn: 'Explore 110+ Chord Dictionary',
  },
  {
    id: 'chord-naming-rules',
    groupId: 'symbols',
    quickStartOrder: 3,
    epRef: 'EP.17 & EP.20',
    titleZh: '和弦代号规则：一眼看懂 m / 7 / sus / add9 / 斜杠',
    titleEn: 'Reading Chord Symbols: m, 7, sus, add9 & Slash',
    summaryZh: '和弦字母就像乐高配方表：根音 + 色彩后缀 + 斜杠低音，拆开看 10 秒全懂。',
    summaryEn: 'Chord symbols work like LEGO recipes: Root + Quality + Optional /Bass.',
    hackZh: '看见「/」别慌！G/B 的意思是“按 G 和弦，但最底下的低音弹 B 音”，专造《卡农》低音瀑布！',
    hackEn: 'Don’t fear slashes! G/B simply means a G chord with B as the lowest bass note.',
    pointsZh: [
      '单独大写字母（C / G）默认大三和弦；加小写 m 变小三（Am）',
      'sus2 / sus4 是“拿走三音”，既不喜也不悲，充满清晨呼吸感',
      'add9 是在原三和弦上直接多加 1 颗晶莹九音（如民谣神器 Cadd9）',
    ],
    pointsEn: [
      'Plain capital letter = Major; lowercase “m” = Minor',
      'sus2 / sus4 replaces the 3rd for open folk breathing space',
      'add9 sparkles by adding the 9th directly onto a triad (like Cadd9)',
    ],
    demoChords: [
      { label: 'D (标准)', chord: 'D' },
      { label: 'Dsus2 (空灵)', chord: 'Dsus2' },
      { label: 'Dsus4 (悬停)', chord: 'Dsus4' },
      { label: 'Cadd9 (晶莹)', chord: 'Cadd9' },
      { label: 'G/B (转位)', chord: 'G/B' },
    ],
    relatedToolPath: '/tools/fretboard',
    relatedToolLabelZh: '去指板反查器亲手拼和弦',
    relatedToolLabelEn: 'Build Chords in Fretboard Inspector',
  },
  {
    id: 'dim-aug-power',
    groupId: 'symbols',
    epRef: 'EP.22',
    titleZh: '减和弦、增和弦与摇滚强力和弦（5）',
    titleEn: 'Diminished, Augmented & Rock Power Chords',
    summaryZh: '除了大小调，还有三类极具戏剧性格的特种和弦：悬疑减、飘浮增、炸裂摇滚 5。',
    summaryEn: 'Meet three high-drama chord families: tense Dim, dreamy Aug, and punchy Power 5.',
    hackZh: '电吉他失真只弹 2 根手指的强力和弦（根音+纯五度 3:2），砍掉三音彻底告别泥浆杂音！',
    hackEn: 'Under distortion, 2-finger Power Chords (Root + 5th) stay razor-clean without mud!',
    pointsZh: [
      '强力和弦（E5 / G5）只含 1 和 5，无大小调之分，一指夹钳横扫全指板',
      '减七和弦（dim7）每平移 3 品音完全一样，是半音转调百搭润滑剂',
      '增三和弦（aug）把五音升半音，制造电影梦幻上浮感',
    ],
    pointsEn: [
      'Power chords (E5, G5) omit the 3rd — pure 3:2 rock clarity',
      'Dim7 repeats symmetrically every 3 frets for dramatic passing links',
      'Aug raises the 5th for dreamy floating anticipation',
    ],
    demoChords: [
      { label: 'E5 (摇滚)', chord: 'E5' },
      { label: 'G5 (移位)', chord: 'G5' },
      { label: 'Bdim (悬疑)', chord: 'Bdim' },
      { label: 'Caug (飘浮)', chord: 'Caug' },
    ],
    relatedToolPath: '/tools/chords',
    relatedToolLabelZh: '查看全部减·增与摇滚和弦',
    relatedToolLabelEn: 'Browse Dim/Aug & Power Chords',
  },

  // ===== 2. 音程 (2) =====
  {
    id: 'degrees-and-intervals',
    groupId: 'intervals',
    quickStartOrder: 2,
    epRef: 'EP.19',
    titleZh: '度数与音程：指板 4 个固定几何图形',
    titleEn: 'Scale Degrees & 4 Geometric Fretboard Intervals',
    summaryZh: '两个音之间的距离叫音程。在吉他指板上，你根本不用死算半音——直接认 4 个几何形状！',
    summaryEn: 'Intervals are fixed visual shapes on guitar — memorize 4 shapes instead of counting frets!',
    hackZh: '正下方 = 纯四度｜斜右 2 格 = 纯五度｜斜左 1 格 = 大三度｜隔弦右 2 格 = 八度闪电！',
    hackEn: 'Directly below = P4 | Down 1, Right 2 = P5 | Down 1, Left 1 = M3 | Skip 1, Right 2 = Octave!',
    pointsZh: [
      '协和度从纯到紧张：八度 (2:1) → 纯五度 (3:2) → 大三度 (5:4) → 三全音 (防空警报)',
      '吉他指板唯一特例：跨过 2 弦（B 弦）时，任何图形都要向右补偿 +1 品（EP.14）',
    ],
    pointsEn: [
      'Consonance spectrum: Octave (2:1) → P5 (3:2) → M3 (5:4) → Tritone (siren)',
      'B-string rule: shift any shape +1 fret right whenever crossing string 2',
    ],
    demoChords: [
      { label: 'E5 (纯五度)', chord: 'E5' },
      { label: 'C (大三度)', chord: 'C' },
      { label: 'Am (小三度)', chord: 'Am' },
    ],
    relatedToolPath: '/training',
    relatedToolLabelZh: '去「指板音程几何训练」实战',
    relatedToolLabelEn: 'Play Fretboard Interval Drill',
  },
  {
    id: 'b-string-and-octaves',
    groupId: 'intervals',
    epRef: 'EP.03 & EP.14',
    titleZh: '为什么 B 弦与众不同？4 锚点 + 2 条八度闪电通全指板',
    titleEn: 'Why the B String Shifts + 2 Octave Lightnings',
    summaryZh: '6 根弦里 5 对隔纯四度（5 品），唯独 3 弦到 2 弦隔大三度（4 品），都是为了让你按得动大三和弦！',
    summaryEn: 'The 5-5-5-4-5 tuning rule sacrifices symmetry so human hands can effortlessly grab full chords.',
    hackZh: '先背 6 弦 4 颗发光锚点（3G·5A·7B·8C），再用 2 条八度闪电折线 30 秒推演 144 格全指板！',
    hackEn: 'Memorize 4 anchor dots on string 6 (3G·5A·7B·8C) + 2 octave shapes to unlock all 144 frets!',
    pointsZh: [
      '调弦密码 5-5-5-4-5：如果 2 弦不降半音，常见开放 C/G 和弦手指根本跨不过去',
      '八度闪电 A（6→4 / 5→3 弦）：隔一弦、右移 2 品',
      '八度闪电 B（4→2 / 3→1 弦，跨 B 弦）：隔一弦、右移 3 品',
    ],
    pointsEn: [
      'Tuning intervals 5-5-5-4-5 keep open chords playable with four human fingers',
      'Octave Shape A (strings 6→4 & 5→3): skip 1 string, right 2 frets',
      'Octave Shape B (crossing B string): skip 1 string, right 3 frets',
    ],
    demoChords: [
      { label: 'C (开放)', chord: 'C' },
      { label: 'G (开放)', chord: 'G' },
    ],
    relatedToolPath: '/tools/fretboard',
    relatedToolLabelZh: '在指板探索器开启「4锚点+八度闪电」',
    relatedToolLabelEn: 'Toggle Anchors in Fretboard Explorer',
  },

  // ===== 3. 和弦功能 (2) =====
  {
    id: 'tsd-harmonic-gravity',
    groupId: 'functions',
    quickStartOrder: 4,
    epRef: 'EP.27',
    titleZh: '主·下属·属（T · S · D）：音乐的“家 → 远行 → 回家”三角',
    titleEn: 'Tonic, Subdominant & Dominant: Musical Gravity',
    summaryZh: '所有好听的和弦进行都在讲同一个三幕故事：在家安稳(T) → 出发探索(S) → 悬崖想回家(D) → 落地(T)！',
    summaryEn: 'Every satisfying progression follows a 3-act journey: Home (T) → Adventure (S) → Tension (D) → Home (T).',
    hackZh: '记住 3 个家族：家 T（1/6/3）、出发 S（4/2）、回家磁铁 D（5/7），任意按 T→S→D→T 替换就能写歌！',
    hackEn: 'Swap freely within T (I/vi/iii), S (IV/ii), and D (V/vii°) to compose instantly!',
    pointsZh: [
      'T（主功能 C / Am / Em）：100% 稳定港湾，适合开头与收尾',
      'S（下属功能 F / Dm）：温柔推离主音，制造画面展开感',
      'D（属功能 G / G7）：导音 7 像磁铁一样强拉回主音 1',
    ],
    pointsEn: [
      'Tonic (I/vi/iii): stable home base for beginnings & endings',
      'Subdominant (IV/ii): warm motion away from home',
      'Dominant (V/V7): magnetic leading-tone pull straight back to I',
    ],
    demoChords: [
      { label: 'C (T·家)', chord: 'C' },
      { label: 'Fmaj7 (S·出发)', chord: 'Fmaj7' },
      { label: 'G7 (D·悬崖)', chord: 'G7' },
      { label: 'C (T·落地)', chord: 'C' },
    ],
    relatedToolPath: '/tools/circle',
    relatedToolLabelZh: '用五度圈看 12 调 T-S-D 家族',
    relatedToolLabelEn: 'Inspect T-S-D in Circle of Fifths',
  },
  {
    id: 'diatonic-7-words',
    groupId: 'functions',
    epRef: 'EP.05',
    titleZh: '万能 7 字口诀「大小小大大小减」：秒懂 90% 流行歌级数',
    titleEn: '7 Magic Words: Diatonic Chord Number Code',
    summaryZh: '高手脑子里记的不是字母，而是数字级数！背下 7 个字，任何调的 7 个顺阶和弦 3 秒推完。',
    summaryEn: 'Pros think in numbers, not letters. One 7-word rule generates all 7 chords in every major key.',
    hackZh: '铁打口诀「1大 - 2小 - 3小 - 4大 - 5大 - 6小 - 7减」，套上 1-6-4-5 瞬间任意换调弹唱！',
    hackEn: 'Major-minor-minor-Major-Major-minor-dim (I-ii-iii-IV-V-vi-vii°) works in ALL 12 keys!',
    pointsZh: [
      'C 调 1645 = C - Am - F - G',
      'G 调 1645 = G - Em - C - D（免 F 横按！）',
      'D 调 1645 = D - Bm - G - A',
    ],
    pointsEn: [
      'Key of C (1-6-4-5) = C - Am - F - G',
      'Key of G (1-6-4-5) = G - Em - C - D (zero F barre!)',
      'Key of D (1-6-4-5) = D - Bm - G - A',
    ],
    demoChords: [
      { label: 'I (C)', chord: 'C' },
      { label: 'vi (Am)', chord: 'Am' },
      { label: 'IV (F)', chord: 'F' },
      { label: 'V (G)', chord: 'G' },
    ],
    relatedToolPath: '/tools/circle',
    relatedToolLabelZh: '用五度圈一键换调',
    relatedToolLabelEn: 'Transpose Keys in Circle of Fifths',
  },

  // ===== 4. 调式 (2) =====
  {
    id: 'major-vs-minor-modes',
    groupId: 'modes',
    quickStartOrder: 5,
    epRef: 'EP.02',
    titleZh: '大调与小调：同一套音，换个起点改天气',
    titleEn: 'Major vs Relative Minor: Same Notes, New World',
    summaryZh: 'C 大调与 A 小调在指板上用的是完全相同的 7 颗音，只因“回家主音”不同，晴天秒变雨夜。',
    summaryEn: 'C Major and A Minor share the exact same 7 notes — shifting the home center transforms the mood.',
    hackZh: '找任意大调的关系小调：沿琴弦向左退 3 品（小三度）就是它！C 退 3 品 = Am，G 退 3 品 = Em。',
    hackEn: 'Find any relative minor by sliding 3 frets down: C − 3 frets = Am; G − 3 = Em!',
    pointsZh: [
      '大调以 1（Do）为家：温暖开朗、光明希望',
      '关系小调以 6（La）为家：深情内敛、史诗叙事',
      '在吉他上学会 C 大调指型，你就白赚了 A 小调全部音阶！',
    ],
    pointsEn: [
      'Major centers on Do (1): bright, optimistic energy',
      'Relative minor centers on La (6): expressive, emotional storytelling',
      'Learning one major pattern automatically gifts you its relative minor!',
    ],
    demoChords: [
      { label: 'C 大调主页', chord: 'C' },
      { label: 'Am 关系小调', chord: 'Am' },
      { label: 'G 大调主页', chord: 'G' },
      { label: 'Em 关系小调', chord: 'Em' },
    ],
    relatedToolPath: '/training',
    relatedToolLabelZh: '去「音阶即兴」对比大小调伴奏',
    relatedToolLabelEn: 'Compare Modes in Scale Improv',
  },
  {
    id: 'dorian-mixolydian-color',
    groupId: 'modes',
    epRef: 'EP.13',
    titleZh: '中古调式色彩：Dorian 都市放克与 Mixolydian 摇滚',
    titleEn: 'Colorful Modes: Dorian Funk & Mixolydian Rock',
    summaryZh: '只要改动七声音阶里的 1 颗特征音，就能瞬间拥有电影配乐、放克与凯尔特民谣高级味！',
    summaryEn: 'Altering a single characteristic note shifts standard scales into fusion, rock, or film-score colors.',
    hackZh: 'Dorian = 自然小调把 6 音升高半音；Mixolydian = 自然大调把 7 音降低半音！',
    hackEn: 'Dorian = Minor + natural 6th; Mixolydian = Major + flat 7th!',
    pointsZh: [
      'Dorian 特征音大六度：非常适合配 Am7 → D7 的现代融合律动',
      'Mixolydian 特征音小七度：经典摇滚与布鲁斯大调即兴最爱',
    ],
    pointsEn: [
      'Dorian’s bright 6th glows over Am7 → D7 grooves',
      'Mixolydian’s b7 drives classic rock & blues-rock riffs',
    ],
    demoChords: [
      { label: 'Am7', chord: 'Am7' },
      { label: 'D9 (Dorian)', chord: 'D9' },
      { label: 'A7 (Mixo)', chord: 'A7' },
    ],
    relatedToolPath: '/training',
    relatedToolLabelZh: '在音阶训练试弹 Dorian 调式',
    relatedToolLabelEn: 'Jam with Dorian in Scale Trainer',
  },

  // ===== 5. 音阶与调 (3) =====
  {
    id: 'pentatonic-5-magic-notes',
    groupId: 'scales',
    epRef: 'EP.13',
    titleZh: '5 颗魔法音闭眼即兴：五声音阶与宫商角徵羽',
    titleEn: '5 Magic Notes: Foolproof Pentatonic Soloing',
    summaryZh: '七声音阶里删掉最容易打架的 2 个半音，剩下的 5 颗音怎么组合都好听——东西方音乐居然同源！',
    summaryEn: 'Remove the 2 clashing semitones and every remaining note harmonizes effortlessly!',
    hackZh: 'Am 五声 1 号发光方块口诀（从 6 弦到 1 弦）：1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4（从 5 品开始）！',
    hackEn: 'A Minor Pentatonic Box 1 (from fret 5): 1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4!',
    pointsZh: [
      '大调五声（1-2-3-5-6）即中国传统「宫商角徵羽」',
      '小调五声（6-1-2-3-5）是摇滚、流行与布鲁斯 SOLO 的黄金密码',
    ],
    pointsEn: [
      'Major Pentatonic (1-2-3-5-6) matches traditional Chinese pentatonic melody',
      'Minor Pentatonic (1-b3-4-5-b7) is the universal rock & blues solo kit',
    ],
    demoChords: [
      { label: 'Am7 伴奏', chord: 'Am7' },
      { label: 'Dm7 伴奏', chord: 'Dm7' },
      { label: 'Em7 伴奏', chord: 'Em7' },
    ],
    relatedToolPath: '/training',
    relatedToolLabelZh: '立即打开「5 颗魔法音伴奏即兴」',
    relatedToolLabelEn: 'Open Pentatonic Backing Track',
  },
  {
    id: 'capo-clock-12-keys',
    groupId: 'scales',
    epRef: 'EP.06',
    titleZh: '1 根变调夹秒弹 12 调：半音时钟与 C/G 通吃法',
    titleEn: 'Capo Semitone Clock: C & G Shapes Cover All 12 Keys',
    summaryZh: '变调夹本质是“可移动的琴枕”，每往右夹 1 品整把琴升高 1 个半音。',
    summaryEn: 'A capo is simply a movable nut — each fret moves every open chord up 1 semitone.',
    hackZh: '极简口诀：只背熟 C 调（0–6 品，覆盖 7 调）和 G 调（0–4 品，覆盖 5 调），100% 通吃全部 12 调！',
    hackEn: 'Master ONLY C & G open shapes + Capo (frets 0–6) to play in all 12 keys with zero stress!',
    pointsZh: [
      '遇到难按的降 B 调（Bb）？变调夹夹 3 品弹 G 调指型即可！',
      '遇到 F 调？变调夹夹 5 品弹 C 调，立刻告别大横按！',
    ],
    pointsEn: [
      'Tricky Bb song? Capo fret 3 + G shapes!',
      'Key of F? Capo fret 5 + C shapes — zero barres needed!',
    ],
    demoChords: [
      { label: 'C 指型', chord: 'C' },
      { label: 'G 指型', chord: 'G' },
    ],
    relatedToolPath: '/tools/circle',
    relatedToolLabelZh: '打开「变调夹半音时钟计算器」',
    relatedToolLabelEn: 'Open Capo Clock Calculator',
  },
  {
    id: 'caged-5-puzzle-pieces',
    groupId: 'scales',
    epRef: 'EP.09',
    titleZh: 'CAGED 五大拼图：5 个开放和弦打通全指板',
    titleEn: 'The CAGED System: 5 Shapes Unlock the Whole Neck',
    summaryZh: '其实你早就学过全指板高把位和弦了——它们全部都是开放 C、A、G、E、D 五个指型首尾相接的拼图！',
    summaryEn: 'Every high-neck voicing is just one of your 5 familiar open shapes (C-A-G-E-D) interlocked.',
    hackZh: '牢记单词 C-A-G-E-D 就是铁打的从左到右循环顺序：前一块拼图右侧的根音，就是下一块的起点！',
    hackEn: 'The word C-A-G-E-D IS the exact left-to-right neck order — each shape shares root notes with the next!',
    pointsZh: [
      '从 1 品到 12 品能用 C-A-G-E-D 连续弹出 5 个音色不同的 C 和弦',
      '整条 5 块光带向右平移 2 品，立刻得到全部 5 个把位的 D 和弦！',
    ],
    pointsEn: [
      'Play 5 distinct C major voicings from fret 0 to fret 12 in C-A-G-E-D order',
      'Shift the entire ribbon +2 frets right to instantly unlock all 5 positions of D!',
    ],
    demoChords: [
      { label: 'C 型', chord: 'C' },
      { label: 'A 型', chord: 'A' },
      { label: 'G 型', chord: 'G' },
      { label: 'E 型', chord: 'E' },
      { label: 'D 型', chord: 'D' },
    ],
    relatedToolPath: '/tools/caged',
    relatedToolLabelZh: '去「CAGED 系统交互器」看 5 块拼图',
    relatedToolLabelEn: 'Explore CAGED Visualizer',
  },

  // ===== 6. 进阶和声 (3) =====
  {
    id: 'secondary-dominants-borrowed',
    groupId: 'harmony',
    epRef: 'EP.25',
    titleZh: '副歌催泪魔法：平行小四（Fm）与离调属七',
    titleEn: 'Tear-Jerker Harmony: Borrowed iv (Fm) & Secondary V7',
    summaryZh: '为什么某些情歌副歌突然一瞬间让人起鸡皮疙瘩？90% 用了「F → Fm → C」平行借用和弦！',
    summaryEn: 'Get instant goosebumps by borrowing minor iv (Fm) into a major key: F → Fm → C!',
    hackZh: 'C 调万能催泪桥段：C → C7（推向 F）→ F（明亮）→ Fm（突然揪心）→ C（温暖释怀）！',
    hackEn: 'Try C → C7 → F → Fm → C right now and hear cinema-grade emotional release!',
    pointsZh: [
      'C7 是 F 的“专属磁铁”（离调属七 V7/IV），瞬间拉开情绪空间',
      'Fm 借自同名小调（C 小调），降 6 音向下滑落到 5 音极其动人',
    ],
    pointsEn: [
      'C7 acts as a temporary dominant magnet pulling irresistibly into F',
      'Fm introduces the heartbreaking b6 → 5 voice-leading resolution',
    ],
    demoChords: [
      { label: 'C', chord: 'C' },
      { label: 'C7 (推进)', chord: 'C7' },
      { label: 'F (明亮)', chord: 'F' },
      { label: 'Fm (催泪)', chord: 'Fm' },
      { label: 'C (释怀)', chord: 'C' },
    ],
    relatedToolPath: '/tools/chords',
    relatedToolLabelZh: '试听更多色彩与借用和弦',
    relatedToolLabelEn: 'Audition Borrowed Chords',
  },
  {
    id: 'bassline-inversions',
    groupId: 'harmony',
    epRef: 'EP.08',
    titleZh: '斜杠和弦与低音瀑布：《卡农》400 年不朽的秘密',
    titleEn: 'Slash Chords & Stepwise Basslines',
    summaryZh: '把笨重跳跃的根音，改造成一级一级如水下沉的斜杠转位低音，编曲高级感直接拉满。',
    summaryEn: 'Transform blocky root leaps into liquid stepwise basslines using slash inversions.',
    hackZh: '记住两组黄金瀑布：C 调「C → G/B → Am → Am/G → F」，G 调「G → D/F# → Em → Em/D → C」！',
    hackEn: 'Two golden basslines: C → G/B → Am → Am/G → F and G → D/F# → Em → C!',
    pointsZh: [
      '斜杠后方的字母只代表“最低的那个低音”，高音和弦色彩保持不变',
      '低音每步只走 1–2 个品格，右手分解听起来像钢琴一样优雅连贯',
    ],
    pointsEn: [
      'The letter after the slash sets the lowest bass note only',
      'Stepwise bass motion creates piano-like elegance on acoustic guitar',
    ],
    demoChords: [
      { label: 'C (1)', chord: 'C' },
      { label: 'G/B (7)', chord: 'G/B' },
      { label: 'Am (6)', chord: 'Am' },
      { label: 'Am/G (5)', chord: 'Am/G' },
      { label: 'Fmaj7 (4)', chord: 'Fmaj7' },
    ],
    relatedToolPath: '/score/canon-c/live',
    relatedToolLabelZh: '看《卡农》动态现场解析',
    relatedToolLabelEn: 'Watch Canon Live Breakdown',
  },
  {
    id: 'ear-find-key-3-steps',
    groupId: 'harmony',
    epRef: 'EP.26',
    titleZh: '30 秒无谱听音定调：1 根弦扒出任何歌的和弦',
    titleEn: 'Find Any Song’s Key by Ear in 30 Seconds',
    summaryZh: '听到一首喜欢的歌没有谱子？只需沿着 1 弦滑找「回家主音」，3 步就能推出全曲 6 个常用和弦！',
    summaryEn: 'No tab needed: slide up string 1 to locate home base, check +4/+3 for major/minor, then unlock every chord.',
    hackZh: '3 步定调法：① 沿 1 弦找最安稳的“回家音” ② 往右试 +4 品(大调)或 +3 品(小调) ③ 打开五度圈直接拿全曲 6 和弦！',
    hackEn: '1) Slide string 1 to find home note → 2) Test +4 (Major) or +3 (Minor) → 3) Grab all 6 chords from Circle of Fifths!',
    pointsZh: [
      '歌曲副歌最后一句落定的那个最稳的音，90% 就是主音（1 或 6）',
      '定完调后立刻配合「变调夹半音时钟」转换成最顺手的 C / G 指型弹唱',
    ],
    pointsEn: [
      'The final resting note of the chorus is almost always the tonic',
      'Use the Capo Clock right after to map it to comfy C or G shapes',
    ],
    demoChords: [
      { label: 'C 主音', chord: 'C' },
      { label: 'G 属音', chord: 'G' },
      { label: 'Am 关系小', chord: 'Am' },
    ],
    relatedToolPath: '/training',
    relatedToolLabelZh: '去「低音根音识别」练扒谱耳力',
    relatedToolLabelEn: 'Practice Bass Root Ear Training',
  },
];
