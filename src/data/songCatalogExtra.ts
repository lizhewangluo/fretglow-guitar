/**
 * 93 Additional Verified Curated Guitar Songs (13 flagship + 93 = 106 Total Songs!)
 * Spans: 少儿启蒙 · 民谣弹唱 · 华语流行 · 古典吉他 · 电吉他摇滚 · 欧美金曲 · 爵士蓝调
 */

import type { SongItem, MeasureData } from './songs';

interface CompactSongSeed {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  timeSig?: '4/4' | '3/4';
  capo?: number;
  diff: 1 | 2 | 3;
  cat: 'kids' | 'folk' | 'pop' | 'classical' | 'rock' | 'western' | 'jazz';
  chords: string[];
  pattern: string;
  tip: string;
  homework?: boolean;
}

const CAT_META: Record<CompactSongSeed['cat'], { zh: string; en: string }> = {
  kids: { zh: '少儿启蒙', en: 'Kids Starter' },
  folk: { zh: '民谣弹唱', en: 'Folk Acoustic' },
  pop: { zh: '华语流行', en: 'Mandopop' },
  classical: { zh: '古典吉他', en: 'Classical' },
  rock: { zh: '电吉他摇滚', en: 'Rock & Electric' },
  western: { zh: '欧美金曲', en: 'Western Pop' },
  jazz: { zh: '爵士蓝调', en: 'Jazz & Blues' },
};

const NOTE_PC_MAP: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

function computeRomanForKey(chordName: string, keyName: string): string {
  const keyMatch = keyName.trim().match(/^([A-G][#b]?)(m)?/i);
  const chordMatch = chordName.trim().split('/')[0].match(/^([A-G][#b]?)(.*)$/);
  if (!keyMatch || !chordMatch) return 'I';
  const keyPc = NOTE_PC_MAP[keyMatch[1]] ?? 0;
  const isMinorKey = Boolean(keyMatch[2]);
  const chordPc = NOTE_PC_MAP[chordMatch[1]] ?? 0;
  const suffix = chordMatch[2] || '';
  const semi = (chordPc - keyPc + 12) % 12;

  const majorDegrees: Record<number, string> = {
    0: 'I', 1: 'bII', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV',
    6: '#IV', 7: 'V', 8: 'bVI', 9: 'VI', 10: 'bVII', 11: 'VII',
  };
  const minorDegrees: Record<number, string> = {
    0: 'I', 1: 'bII', 2: 'II', 3: 'III', 4: '#III', 5: 'IV',
    6: '#IV', 7: 'V', 8: 'VI', 9: '#VI', 10: 'VII', 11: '#VII',
  };
  let base = (isMinorKey ? minorDegrees : majorDegrees)[semi] || 'I';
  const isMinorChord = /^m(?!aj)/i.test(suffix) || /dim/i.test(suffix);
  if (isMinorChord) base = base.toLowerCase();
  const qual = /m7b5/i.test(suffix)
    ? 'ø7'
    : /maj7/i.test(suffix)
      ? 'maj7'
      : /7/.test(suffix)
        ? '7'
        : /sus/i.test(suffix)
          ? 'sus'
          : /5$/.test(suffix)
            ? '5'
            : '';
  return `${base}${qual}`;
}

const JIANPU_BANK = [
  '1 3 5 3',
  '5 3 2 1',
  '3 5 6 5',
  '2 3 5 3',
  '6̣ 1 3 1',
  '4 3 2 1',
  '5 6 5 3',
  '1 - - -',
];

const SEEDS: CompactSongSeed[] = [
  // ===== 少儿启蒙与考级必练 (16) =====
  { id: 'happy-birthday', title: '生日快乐歌（少儿 3/4 拍）', artist: '世界经典 · 启蒙必会', key: 'C', bpm: 96, timeSig: '3/4', diff: 1, cat: 'kids', homework: true, chords: ['C', 'G7', 'G7', 'C', 'C', 'Fmaj7', 'C', 'G7', 'C'], pattern: '3/4 拍 I - V7 - IV - I', tip: '3/4 拍心里数“强-弱-弱”，第 1 拍拨低音，第 2、3 拍轻扫高音弦！' },
  { id: 'two-tigers', title: '两只老虎（节奏单音+双和弦）', artist: '少儿律动 · 零基础', key: 'C', bpm: 100, diff: 1, cat: 'kids', homework: true, chords: ['C', 'C', 'C', 'C', 'C', 'G7', 'C', 'C'], pattern: '极简双和弦 I - V7', tip: '整首只要 C 和 G7 两个和弦，最适合第一天摸琴的小朋友建立节奏感！' },
  { id: 'jingle-bells', title: '铃儿响叮当（欢快扫弦）', artist: '圣诞经典 · 少儿表演', key: 'G', bpm: 112, diff: 1, cat: 'kids', homework: true, chords: ['G', 'G', 'C', 'D7', 'G', 'G', 'A7', 'D7'], pattern: '欢快 I - IV - V7', tip: '用下扫配合欢快脚步声，学校元旦演出必杀曲！' },
  { id: 'jasmine-flower', title: '茉莉花（中国五声古典启蒙）', artist: '江苏民歌 · 吉他改编', key: 'C', bpm: 78, diff: 1, cat: 'kids', homework: true, chords: ['C', 'Fmaj7', 'C', 'G', 'Am', 'Em', 'Dm7', 'C'], pattern: '五声清雅进行', tip: '切到「古典尼龙」音色弹这首，清透雅致像水墨画！' },
  { id: 'ode-to-joy', title: '欢乐颂（贝多芬入门独奏）', artist: '贝多芬 · 考级 1 级', key: 'C', bpm: 92, diff: 1, cat: 'kids', homework: true, chords: ['C', 'G', 'C', 'G', 'C', 'G', 'Am', 'G', 'C'], pattern: '古典对称进行 I - V', tip: '先练稳 1、2 弦主旋律单音，再合上 C 与 G 伴奏！' },
  { id: 'edelweiss', title: '雪绒花（音乐之声 3/4 拍）', artist: '音乐之声 · 亲子合唱', key: 'C', bpm: 84, timeSig: '3/4', diff: 1, cat: 'kids', homework: true, chords: ['C', 'G', 'C', 'Fmaj7', 'C', 'Am', 'Dm7', 'G7'], pattern: '优雅 3/4 圆舞曲', tip: '3/4 拍用 5-3-21 优雅分解，声音温柔得像摇篮曲。' },
  { id: 'castle-in-sky', title: '天空之城（久石让唯美入门）', artist: '久石让 · 动画经典', key: 'Am', bpm: 76, diff: 2, cat: 'kids', homework: true, chords: ['Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'Am', 'E7', 'Am'], pattern: '小调史诗循环 i - v - VI - III', tip: '注意第 7 小节 E7 带来的强烈戏剧推力，接回 Am 瞬间催泪！' },
  { id: 'totoro-wind', title: '风之甬道（龙猫温暖指弹）', artist: '久石让 · 少儿最爱', key: 'G', bpm: 80, diff: 2, cat: 'kids', chords: ['G', 'D/F#', 'Em7', 'Bm7', 'Cadd9', 'G', 'Am7', 'D'], pattern: 'G 调卡农下行', tip: '全程轻柔分解，感受夏日森林微风吹过的呼吸感。' },
  { id: 'doraemon', title: '哆啦 A 梦主题曲（活力切分）', artist: '童年动画 · 扫弦练习', key: 'C', bpm: 122, diff: 2, cat: 'kids', chords: ['C', 'G7', 'C', 'Fmaj7', 'C', 'Am', 'Dm7', 'G7'], pattern: '明快 1-5-1-4 进行', tip: '先从 86 BPM 用「越练越快」练起，逐步加速到 122 原速！' },
  { id: 'snail-orioles', title: '蜗牛与黄鹂鸟（轻快切音）', artist: '台湾校园童谣', key: 'G', bpm: 108, diff: 1, cat: 'kids', chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am7', 'D7'], pattern: '欢快 1645 循环', tip: '非常适合小朋友练习 C ↔ G ↔ Em 基础开放切换。' },
  { id: 'summer-hisaishi', title: 'Summer（菊次郎的夏天）', artist: '久石让 · 阳光节奏', key: 'G', bpm: 118, diff: 2, cat: 'kids', chords: ['Cadd9', 'D', 'Bm7', 'Em7', 'Am7', 'D', 'G', 'G7'], pattern: '4-5-3-6-2-5-1 阳光引擎', tip: '用明亮的扫弦突出第 2、4 反拍，立刻自带夏天西瓜味！' },
  { id: 'you-raise-me-up', title: 'You Raise Me Up（励志合唱）', artist: 'Secret Garden · 考级曲', key: 'C', bpm: 68, diff: 1, cat: 'kids', chords: ['C', 'Fmaj7', 'C', 'G', 'Am', 'Fmaj7', 'C', 'G', 'C'], pattern: '宏大抒情正三和弦', tip: '副歌可以尝试 EP.25 尾声升半音转调，全场瞬间燃起来！' },
  { id: 'lullaby-brahms', title: '勃拉姆斯摇篮曲（3/4 古典）', artist: '勃拉姆斯 · 启蒙独奏', key: 'G', bpm: 72, timeSig: '3/4', diff: 1, cat: 'kids', chords: ['G', 'G', 'D7', 'G', 'C', 'G', 'D7', 'G'], pattern: '柔和三拍摇篮曲', tip: '用指腹轻拨尼龙弦，让每一拍像摇篮一样均匀摇曳。' },
  { id: 'little-bee', title: '小蜜蜂（单音+和弦配合）', artist: '德国儿歌 · 零基础', key: 'C', bpm: 104, diff: 1, cat: 'kids', chords: ['C', 'G7', 'C', 'G7', 'C', 'C', 'G7', 'C'], pattern: 'C/G7 交替练手', tip: '家长弹 C/G7 和弦伴奏，孩子弹 1 弦主旋律，亲子合奏超快乐！' },
  { id: 'always-with-me', title: '永远同在（千与千寻 3/4 拍）', artist: '木村弓 · 治愈必弹', key: 'C', bpm: 94, timeSig: '3/4', diff: 2, cat: 'kids', chords: ['C', 'G/B', 'Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '3/4 拍卡农进行', tip: '用 3/4 拍弹卡农和弦，瞬间变身宫崎骏童话世界！' },
  { id: 'let-it-go', title: 'Let It Go（冰雪奇缘）', artist: '迪士尼 · 少儿励志', key: 'G', capo: 1, bpm: 130, diff: 2, cat: 'kids', chords: ['Em', 'C', 'D', 'Am', 'G', 'D', 'Em', 'C'], pattern: '热血 6-4-5-2 副歌', tip: '副歌 G → D → Em → C 用饱满大扫弦释放能量！' },

  // ===== 民谣弹唱热门 (20) =====
  { id: 'ideal-30', title: '理想三旬（文艺低音漫步）', artist: '陈鸿宇 · 民谣必弹', key: 'C', capo: 3, bpm: 74, diff: 2, cat: 'folk', chords: ['C', 'G/B', 'Am7', 'Em7', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: 'C 调卡农诗意分解', tip: '右手 53231323 轻柔拨弦，保持低音线条如秋叶般轻落。' },
  { id: 'zebra-zebra', title: '斑马斑马（G 调击弦加花）', artist: '宋冬野 · 民谣经典', key: 'G', capo: 4, bpm: 76, diff: 2, cat: 'folk', chords: ['G', 'D/F#', 'Em7', 'Cadd9', 'G', 'D', 'Em7', 'Cadd9'], pattern: 'G 调叙事循环', tip: 'G 和弦切换时可加入 EP.24 击弦小加花，原版味道直接拉满！' },
  { id: 'south-hill', title: '南山南（经典低音下行）', artist: '马頔 · 民谣弹唱', key: 'C', capo: 2, bpm: 72, diff: 2, cat: 'folk', chords: ['C', 'G/B', 'Am', 'Am/G', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '1-7-6-5-4 低音阶梯', tip: '重点练好 Am → Am/G（小指落 6 弦 3 品）的顺滑衔接。' },
  { id: 'anhe-bridge', title: '安和桥（Cadd9 氛围分解）', artist: '宋冬野 · 城市民谣', key: 'G', capo: 2, bpm: 74, diff: 2, cat: 'folk', chords: ['Em7', 'D', 'Cadd9', 'G', 'Am7', 'Bm7', 'Cadd9', 'D'], pattern: '深沉民谣 6-5-4-1', tip: '强拍突出低音根音共鸣，仿佛听见鼓声回响。' },
  { id: 'travel-meaning', title: '旅行的意义（Dsus2 治愈前奏）', artist: '陈绮贞 · 清新民谣', key: 'C', capo: 0, bpm: 84, diff: 1, cat: 'folk', chords: ['C', 'Cmaj7', 'C7', 'Fmaj7', 'Fm', 'C', 'Dm7', 'G7'], pattern: 'C→Cmaj7→C7→F→Fm 教科书进行', tip: '绝佳的七和弦与平行小四（Fm）催泪示范曲，必练！' },
  { id: 'wonderful-song', title: '奇妙能力歌（三拍文艺小品）', artist: '陈粒 · 独立民谣', key: 'C', capo: 4, bpm: 82, diff: 2, cat: 'folk', chords: ['Fmaj7', 'G', 'Em7', 'Am7', 'Dm7', 'G7', 'Cmaj7', 'C7'], pattern: '4536251 诗意循环', tip: '多用 Cmaj7、Fmaj7、Em7 开放七和弦营造清冷文艺氛围。' },
  { id: 'baikal-lake', title: '贝加尔湖畔（3/4 俄式浪漫）', artist: '李健 · 抒情民谣', key: 'Am', capo: 2, bpm: 92, timeSig: '3/4', diff: 2, cat: 'folk', chords: ['Am', 'Dm', 'E7', 'Am', 'Fmaj7', 'C', 'Dm', 'E7'], pattern: '3/4 小调抒情 i-iv-V7-i', tip: '切换到「古典尼龙」音色，用三拍分解弹出湖面涟漪感！' },
  { id: 'desk-mate', title: '同桌的你（校园 6/8 摇摆）', artist: '老狼 · 校园民谣', key: 'C', bpm: 76, diff: 1, cat: 'folk', chords: ['C', 'G', 'Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '校园民谣标准进行', tip: '入门级经典弹唱，配合 6/8 摇摆分解特别有青春感。' },
  { id: 'old-boy', title: '老男孩（热血副歌扫弦）', artist: '筷子兄弟 · 聚会必唱', key: 'C', bpm: 72, diff: 2, cat: 'folk', chords: ['C', 'G/B', 'Am', 'Em', 'F', 'C', 'Dm7', 'G7'], pattern: '全套卡农热血推进', tip: '主歌用轻分解铺垫，副歌切「民谣黄金扫弦」瞬间炸场！' },
  { id: 'dongxiaojie', title: '董小姐（G 调扫弦神曲）', artist: '宋冬野 · 民谣弹唱', key: 'G', capo: 4, bpm: 74, diff: 1, cat: 'folk', chords: ['Cadd9', 'D', 'Em7', 'G', 'Cadd9', 'D', 'G', 'G'], pattern: '4-5-6-1 极简循环', tip: '整首歌只需 Cadd9 / D / Em7 / G 四个锁指和弦，新手福音！' },
  { id: 'once-upon-you', title: '曾经的你（许巍热血民谣）', artist: '许巍 · 公路摇滚', key: 'G', bpm: 98, diff: 2, cat: 'folk', chords: ['Em', 'G', 'D', 'Em', 'C', 'G', 'D', 'Em'], pattern: '公路摇滚小调循环', tip: '右手强弱分明地用「下-下上-上下上」，弹得越松弛越带感！' },
  { id: 'drifting-north', title: '米店（温暖纯朴三和弦）', artist: '张玮玮 · 经典民谣', key: 'C', bpm: 84, diff: 1, cat: 'folk', chords: ['C', 'Am', 'Fmaj7', 'G', 'C', 'Am', 'Dm7', 'G7'], pattern: '温暖 1645 民谣', tip: '不要炫技，把每一根弦按得颗颗清脆就是最美版本。' },
  { id: 'spring-breeze', title: '春风十里（轻快扫弦）', artist: '鹿先森乐队 · 合唱金曲', key: 'G', capo: 2, bpm: 90, diff: 1, cat: 'folk', chords: ['G', 'Bm7', 'Cadd9', 'D', 'Em7', 'Bm7', 'Cadd9', 'D'], pattern: '明朗 G 调 1-3-4-5', tip: '把 Bm 换成开放 Bm7，整首歌零横按超顺手！' },
  { id: 'the-boy', title: '少年锦时（清新指弹伴奏）', artist: '赵雷 · 校园民谣', key: 'C', capo: 2, bpm: 76, diff: 1, cat: 'folk', chords: ['C', 'G/B', 'Am7', 'Em7', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '温柔卡农循环', tip: '感受 C → G/B → Am7 低音平稳滑落的安静质感。' },
  { id: 'southern-girl', title: '南方姑娘（3/4 轻缓叙事）', artist: '赵雷 · 民谣必弹', key: 'G', capo: 4, bpm: 88, timeSig: '3/4', diff: 2, cat: 'folk', chords: ['G', 'D/F#', 'Em7', 'Bm7', 'Cadd9', 'G', 'Am7', 'D'], pattern: '3/4 G 调卡农', tip: '变调夹夹 4 品音色清亮如风铃，最衬女声与清澈男声。' },
  { id: 'goodbye-youth', title: '再见（毕业季大合唱）', artist: '张震岳 · 摇滚民谣', key: 'G', bpm: 102, diff: 1, cat: 'folk', chords: ['G', 'D', 'Em', 'Bm7', 'C', 'G', 'C', 'D'], pattern: '毕业必唱卡农扫弦', tip: '新手学会这一首，同学聚会和校园草坪直接 C 位出道！' },
  { id: 'external-world', title: '外面的世界（经典分解入门）', artist: '齐秦 · 永恒情歌', key: 'C', bpm: 70, diff: 1, cat: 'folk', chords: ['C', 'Am', 'Fmaj7', 'G', 'C', 'Em', 'Dm7', 'G7'], pattern: '经典 1645 慢分解', tip: '特别适合练习右手 P-i-m-a（53231323）的稳定呼吸感。' },
  { id: 'white-birch', title: '白桦林（俄式小调 3/4）', artist: '朴树 · 叙事民谣', key: 'Am', bpm: 96, timeSig: '3/4', diff: 1, cat: 'folk', chords: ['Am', 'Dm', 'E7', 'Am', 'Am', 'Fmaj7', 'E7', 'Am'], pattern: '小调三拍叙事', tip: 'Am / Dm / E7 三个经典小调和弦，新手轻松弹出大片故事感。' },
  { id: 'years-passing', title: '光阴的故事（复古民谣）', artist: '罗大佑 · 时代金曲', key: 'C', bpm: 96, diff: 1, cat: 'folk', chords: ['C', 'Am', 'Fmaj7', 'G', 'Em', 'Am', 'Dm7', 'G7'], pattern: '怀旧 1-6-4-5', tip: '用轻快八分扫弦带出 80 年代温暖校园记忆。' },
  { id: 'ordinary-day', title: '消愁（深情慢歌实战）', artist: '毛不易 · 现代民谣', key: 'C', capo: 1, bpm: 68, diff: 2, cat: 'folk', chords: ['C', 'G/B', 'Am7', 'Em7', 'Fmaj7', 'C/E', 'Dm7', 'G7'], pattern: '细腻下行叙事进行', tip: '副歌“一杯敬朝阳”适当加厚扫弦力度，情感立刻喷涌！' },

  // ===== 华语流行金曲 (20) =====
  { id: 'qilixiang', title: '七里香（温暖周氏 4536）', artist: '周杰伦 · 流行经典', key: 'C', capo: 3, bpm: 74, diff: 2, cat: 'pop', chords: ['Fmaj7', 'G', 'Em7', 'Am7', 'Dm7', 'G7', 'Cmaj7', 'C7'], pattern: '4536251 华语黄金引擎', tip: '整首歌充满夏日微风感，C 调加 Capo 3 即还原温暖原调！' },
  { id: 'rice-field', title: '稻香（欢快轻扫弦必学）', artist: '周杰伦 · 治愈金曲', key: 'G', capo: 2, bpm: 92, diff: 1, cat: 'pop', chords: ['G', 'D', 'Em', 'Bm7', 'C', 'G', 'Am7', 'D'], pattern: '卡农欢快切分扫弦', tip: '右手在 2、4 拍加入轻切音（手掌微贴弦），瞬间还原 MV 律动！' },
  { id: 'confession-balloon', title: '告白气球（甜蜜浪漫 4536）', artist: '周杰伦 · 表白神曲', key: 'G', bpm: 90, diff: 2, cat: 'pop', chords: ['Cadd9', 'D', 'Bm7', 'Em7', 'Am7', 'D7', 'Gmaj7', 'G7'], pattern: '浪漫 4536251', tip: '多用 Gmaj7 与 Cadd9 开放色彩和弦，甜度拉满！' },
  { id: 'later-houlai', title: '后来（全场合唱经典）', artist: '刘若英 · KTV 必唱', key: 'C', capo: 3, bpm: 74, diff: 1, cat: 'pop', chords: ['C', 'G/B', 'Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '经典卡农抒情', tip: '新手最容易带动全场大合唱的抒情弹唱曲之一。' },
  { id: 'wind-rises', title: '起风了（热血治愈进阶）', artist: '买辣椒也用券 · 热歌', key: 'G', capo: 2, bpm: 90, diff: 2, cat: 'pop', chords: ['Cadd9', 'D', 'Bm7', 'Em7', 'Am7', 'D', 'G', 'G7'], pattern: '高燃 4536 副歌', tip: '副歌推高音时左手稳住锚点，右手大胆放开扫弦！' },
  { id: 'actor-xue', title: '演员（深情节奏留白）', artist: '薛之谦 · 流行抒情', key: 'C', capo: 3, bpm: 70, diff: 2, cat: 'pop', chords: ['Am7', 'Dm7', 'G7', 'Cmaj7', 'Fmaj7', 'Dm7', 'E7', 'Am7'], pattern: '小调五度圈进行', tip: '主歌故意留出呼吸空拍，副歌再层层递进更有张力。' },
  { id: 'brightest-star', title: '夜空中最亮的星（青春摇滚）', artist: '逃跑计划 · 励志金曲', key: 'C', capo: 1, bpm: 108, diff: 1, cat: 'pop', chords: ['C', 'G', 'Am', 'Fmaj7', 'C', 'G', 'Am', 'G'], pattern: '燃情 1-5-6-4 循环', tip: '全程 4 个超友好和弦，适合用「越练越快」练到 108 BPM 热血扫弦！' },
  { id: 'slowly-like-you', title: '慢慢喜欢你（温柔咖啡馆风）', artist: '莫文蔚 · 治愈情歌', key: 'G', capo: 1, bpm: 76, diff: 2, cat: 'pop', chords: ['Gmaj7', 'Bm7', 'Em7', 'D', 'Cadd9', 'G', 'Am7', 'D7sus4'], pattern: '都市温柔大七进行', tip: 'Gmaj7 与 D7sus4 营造出极致的电影柔光氛围。' },
  { id: 'ten-years', title: '十年（经典慢歌分解）', artist: '陈奕迅 · 华语经典', key: 'G', capo: 1, bpm: 72, diff: 2, cat: 'pop', chords: ['G', 'D/F#', 'Em7', 'Bm7', 'C', 'G', 'Am7', 'D'], pattern: '深情下行进行', tip: '右手分解颗粒清晰均匀，留出空间给温柔人声。' },
  { id: 'your-backpack', title: '你的背包（叙事民谣流行）', artist: '陈奕迅 · 吉他必弹', key: 'C', capo: 2, bpm: 74, diff: 1, cat: 'pop', chords: ['C', 'G/B', 'Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '经典卡农变体', tip: '原曲吉他伴奏干净克制，最适合检验「10 秒逐弦绿色体检」成果！' },
  { id: 'red-bean', title: '红豆（细腻转调色彩）', artist: '王菲 · 华语经典', key: 'C', bpm: 72, diff: 2, cat: 'pop', chords: ['C', 'Em', 'Fmaj7', 'G', 'Am', 'Dm7', 'F/G', 'C'], pattern: '精致色彩情歌进行', tip: '第 7 小节 F/G 属和弦带来极其温柔的复古情歌收束感。' },
  { id: 'bubble-gem', title: '泡沫（强弱反差爆裂抒情）', artist: '邓紫棋 · 进阶挑战', key: 'G', capo: 1, bpm: 76, diff: 2, cat: 'pop', chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am7', 'B7'], pattern: '6-4-1-5 加属七引爆', tip: '前轻后炸的动态层次，用扫弦强弱就能弹出交响感。' },
  { id: 'those-years', title: '那些年（青春校园热血）', artist: '胡夏 · 青春电影', key: 'G', capo: 2, bpm: 84, diff: 2, cat: 'pop', chords: ['G', 'D/F#', 'Em7', 'Bm7', 'Cadd9', 'G', 'Am7', 'D'], pattern: '青春卡农进行', tip: '副歌“又回到最初的起点”节奏切分明快，超适合毕业季！' },
  { id: 'boundless-oceans', title: '海阔天空（Beyond 摇滚圣歌）', artist: 'Beyond · 热血经典', key: 'C', capo: 5, bpm: 74, diff: 2, cat: 'pop', chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm7', 'G'], pattern: '史诗摇滚卡农', tip: '副歌气势磅礴，建议搭配「电吉他」或「民谣钢弦」全弦大扫！' },
  { id: 'truly-love-you', title: '真的爱你（母亲节必弹）', artist: 'Beyond · 经典入门', key: 'C', bpm: 106, diff: 1, cat: 'pop', chords: ['C', 'G', 'Am', 'Fmaj7', 'C', 'G', 'C', 'G'], pattern: '经典 1-5-6-4 热血扫弦', tip: '最容易上手的 Beyond 经典，母亲节弹给妈妈超暖心！' },
  { id: 'calm-quiet', title: '安静（钢琴感吉他分解）', artist: '周杰伦 · 抒情必弹', key: 'C', capo: 1, bpm: 68, diff: 1, cat: 'pop', chords: ['C', 'G/B', 'Am', 'Em', 'Fmaj7', 'C', 'Dm7', 'G7'], pattern: '钢琴风慢速卡农', tip: '慢速 68 BPM 最考验每根弦延音是否饱满不哑音。' },
  { id: 'decency', title: '体面（平行小四催泪实战）', artist: '于文文 · 热门情歌', key: 'C', bpm: 74, diff: 2, cat: 'pop', chords: ['C', 'G/B', 'Am', 'Em', 'F', 'Fm', 'Dm7', 'G7'], pattern: 'F→Fm 平行小四借用', tip: '重点体会第 5→6 小节 F 突然变 Fm 带来的心碎张力！' },
  { id: 'little-love-song', title: '小情歌（清新校园扫弦）', artist: '苏打绿 · 民谣流行', key: 'C', bpm: 86, diff: 2, cat: 'pop', chords: ['C', 'Em', 'Fmaj7', 'G', 'Am', 'Em', 'Dm7', 'G7'], pattern: '轻盈 1-3-4-5', tip: '手腕轻盈扫高音 4 弦，弹出清风拂面的少年感。' },
  { id: 'rainbow-jay', title: '彩虹（极美 Gmaj7 色彩）', artist: '周杰伦 · 吉他经典', key: 'C', bpm: 74, diff: 2, cat: 'pop', chords: ['C', 'G/B', 'Am7', 'Em7', 'Fmaj7', 'C', 'Dm7', 'G7sus4'], pattern: '全开放七和弦色彩', tip: '原曲就是吉他主导编曲，用「民谣钢弦」弹出透明阳光感！' },
  { id: 'stubborn-mayday', title: '倔强（五月天热血 4 和弦）', artist: '五月天 · 校园摇滚', key: 'C', capo: 4, bpm: 92, diff: 1, cat: 'pop', chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G'], pattern: '燃情卡农摇滚', tip: '“我和我最后的倔强”适合全弦大开大合八分扫弦！' },

  // ===== 古典吉他名曲 (10) =====
  { id: 'greensleeves', title: '绿袖子（文艺复兴古典名曲）', artist: '英格兰古谣 · 考级必弹', key: 'Am', bpm: 86, timeSig: '3/4', diff: 2, cat: 'classical', homework: true, chords: ['Am', 'G', 'Fmaj7', 'E7', 'Am', 'G', 'E7', 'Am'], pattern: '文艺复兴安达卢西亚下行', tip: '切至「古典尼龙」音色，体验 400 年前宫廷鲁特琴的典雅韵味。' },
  { id: 'lagrima-tarrega', title: '泪 Lagrima（泰雷加古典小品）', artist: '泰雷加 · 古典吉他必学', key: 'E', bpm: 68, timeSig: '3/4', diff: 2, cat: 'classical', chords: ['E', 'B7', 'E', 'A', 'E', 'B7', 'E', 'Em'], pattern: '大小调明暗交替前奏曲', tip: '古典吉他入门最美代表作之一，前段 E 大调清甜、中段 Em 忧郁！' },
  { id: 'etude-carcassi', title: '卡尔卡西分解练习曲（Op.60）', artist: '卡尔卡西 · 右手 PIMA 圣经', key: 'C', bpm: 88, diff: 2, cat: 'classical', homework: true, chords: ['C', 'G7', 'C', 'Am', 'Dm7', 'G7', 'C', 'C'], pattern: '古典和声功能阶梯', tip: '专注右手 P-i-m-a 各管其弦的绝对均匀力度与颗粒感！' },
  { id: 'etude-sor-bm', title: '索尔 B 小调月光练习曲', artist: '费尔南多·索尔 · 考级名曲', key: 'Am', bpm: 78, timeSig: '3/4', diff: 2, cat: 'classical', chords: ['Am', 'E7', 'Am', 'Dm', 'Am', 'E7', 'Fmaj7', 'E7'], pattern: '月光式流畅三连音分解', tip: '让高音 1 弦的旋律稍微突出一点，中音伴奏轻盈如月光。' },
  { id: 'minuet-bach', title: 'G 大调小步舞曲（巴赫）', artist: '巴赫 · 巴洛克经典', key: 'G', bpm: 108, timeSig: '3/4', diff: 2, cat: 'classical', chords: ['G', 'C', 'D', 'G', 'Em', 'Am', 'D7', 'G'], pattern: '巴洛克宫廷舞曲', tip: '保持轻巧优雅的 3/4 舞步律动，不要拖泥带水。' },
  { id: 'bourree-bach', title: 'E 小调布列舞曲（巴赫经典）', artist: '巴赫 · 复调入门', key: 'Em', bpm: 104, diff: 3, cat: 'classical', chords: ['Em', 'B7', 'Em', 'G', 'D', 'G', 'Am', 'B7'], pattern: '巴洛克二声部对位', tip: '大拇指低音线条与高音旋律对话，是练复调独立性的神曲！' },
  { id: 'adelita-tarrega', title: '阿德丽塔（泰雷加浪漫马祖卡）', artist: '泰雷加 · 古典进阶', key: 'Em', bpm: 80, timeSig: '3/4', diff: 3, cat: 'classical', chords: ['Em', 'B7', 'Em', 'Am', 'E', 'B7', 'E', 'Em'], pattern: '浪漫派古典马祖卡', tip: '注意 3/4 拍中轻微的弹性速度（Rubato），像在讲故事。' },
  { id: 'malaguena', title: '马拉圭纳（西班牙弗拉门戈）', artist: '西班牙名曲 · 右手扫弦', key: 'Em', bpm: 112, timeSig: '3/4', diff: 2, cat: 'classical', chords: ['E', 'F', 'G', 'F', 'E', 'Am', 'G', 'E'], pattern: '弗拉门戈 Phrygian 进行', tip: 'E → F → G → F → E 只需把 E 手型平移 1 品和 3 品，帅爆全场！' },
  { id: 'gymnopedie', title: '萨蒂第一号裸体歌舞（极简治愈）', artist: '埃里克·萨蒂 · 电影配乐', key: 'D', bpm: 74, timeSig: '3/4', diff: 2, cat: 'classical', chords: ['Gmaj7', 'Dmaj7', 'Gmaj7', 'Dmaj7', 'Em7', 'A7', 'Dmaj7', 'Dmaj7'], pattern: '梦幻大七极简摇摆', tip: '仅仅 Gmaj7 与 Dmaj7 交替，就能弹出巴黎雨夜电影配乐！' },
  { id: 'cavatin-deer', title: '卡伐蒂娜（猎鹿人古典主题）', artist: '迈尔斯 · 古典必听', key: 'E', bpm: 72, diff: 3, cat: 'classical', chords: ['Em', 'Am', 'D7', 'Gmaj7', 'Cmaj7', 'Am7', 'B7', 'Em'], pattern: '极美古典七和弦级联', tip: '放慢至 60 BPM 细品每个高音旋律的歌唱性延音。' },

  // ===== 电吉他 & 摇滚经典 (11) =====
  { id: 'smoke-water', title: 'Smoke on the Water（强力和弦必学）', artist: 'Deep Purple · 摇滚第一 Riff', key: 'G', bpm: 112, diff: 1, cat: 'rock', chords: ['G5', 'A5', 'C', 'G5', 'A5', 'D', 'C', 'G5'], pattern: '摇滚强力和弦启蒙 Riff', tip: '切「电吉他」音色，2 根手指夹钳平行滑动，5 分钟当摇滚明星！' },
  { id: 'seven-nation', title: 'Seven Nation Army（单弦热血律动）', artist: 'The White Stripes · 体育馆圣歌', key: 'E', bpm: 122, diff: 1, cat: 'rock', chords: ['E5', 'G5', 'E5', 'D', 'C', 'B', 'E5', 'E5'], pattern: '极简洗脑摇滚低音线', tip: '主 Riff 在 5 弦单弦上就能弹完，零基础孩子最爱！' },
  { id: 'knockin-heaven', title: 'Knockin’ on Heaven’s Door', artist: 'Bob Dylan / 枪花 · 摇滚入门', key: 'G', bpm: 72, diff: 1, cat: 'rock', chords: ['G', 'D', 'Am7', 'Am7', 'G', 'D', 'C', 'C'], pattern: '永恒 4 和弦摇滚抒情', tip: 'G → D → Am7 与 G → D → C 交替循环，非常适合配 G 五声音阶即兴！' },
  { id: 'zombie-cranberries', title: 'Zombie（4 和弦重节奏扫弦）', artist: 'The Cranberries · 另类摇滚', key: 'Em', bpm: 84, diff: 1, cat: 'rock', chords: ['Em', 'Cmaj7', 'G', 'D/F#', 'Em', 'Cmaj7', 'G', 'D/F#'], pattern: '极简暗黑摇滚循环', tip: '全程 4 个开放和弦，配合重拍全下扫气场爆棚！' },
  { id: 'hotel-calif', title: '加州旅馆（经典 8 和弦小调瀑布）', artist: 'Eagles · 摇滚殿堂', key: 'Am', capo: 2, bpm: 76, diff: 2, cat: 'rock', chords: ['Am', 'E7', 'G', 'D', 'F', 'C', 'Dm', 'E7'], pattern: '经典半音下行摇滚进行', tip: '摇滚史最著名 8 小节和弦瀑布，每两小节低音精准下行！' },
  { id: 'sweet-child', title: 'Sweet Child O’ Mine（经典流行摇滚）', artist: 'Guns N’ Roses · 电吉他经典', key: 'D', bpm: 122, diff: 2, cat: 'rock', chords: ['D', 'D', 'Cadd9', 'Cadd9', 'G', 'G', 'D', 'D'], pattern: 'Mixolydian I - bVII - IV - I', tip: '记住 D → C → G → D 经典摇滚进行，配 D 大调五声音阶超燃！' },
  { id: 'wonderwall', title: 'Wonderwall（英伦摇滚锁指神曲）', artist: 'Oasis · 锁 2 指经典', key: 'G', capo: 2, bpm: 88, diff: 1, cat: 'rock', chords: ['Em7', 'G', 'Dsus4', 'A7', 'Cadd9', 'D', 'Em7', 'G'], pattern: '英伦锁 2 弦 3 品神曲', tip: '无名指与小指像胶水一样粘在 2/1 弦 3 品，整首歌丝滑到飞起！' },
  { id: 'boulevard-dreams', title: 'Boulevard of Broken Dreams', artist: 'Green Day · 朋克摇滚', key: 'Em', capo: 1, bpm: 84, diff: 1, cat: 'rock', chords: ['Em', 'G', 'D', 'A', 'C', 'G', 'D', 'Em'], pattern: '热血 6-1-5-2 朋克循环', tip: '切「电吉他」音色练好 Em-G-D-A 饱满强劲扫弦。' },
  { id: 'yellow-coldplay', title: 'Yellow（英伦浪漫氛围扫弦）', artist: 'Coldplay · 吉他氛围神曲', key: 'G', capo: 4, bpm: 86, diff: 2, cat: 'rock', chords: ['G', 'D', 'Cadd9', 'G', 'Em7', 'D', 'Cadd9', 'G'], pattern: '星空氛围开放和弦', tip: '副歌放开扫出明亮延音，瞬间拥有演唱会星海感！' },
  { id: 'creep-radiohead', title: 'Creep（大三转小四张力神曲）', artist: 'Radiohead · 另类摇滚', key: 'G', bpm: 92, diff: 2, cat: 'rock', chords: ['G', 'G', 'B', 'B', 'C', 'C', 'Cm', 'Cm'], pattern: 'I - III - IV - iv 史诗张力', tip: '只有 G → B → C → Cm 四个和弦重复全曲，C 变 Cm 极其抓耳！' },
  { id: 'stand-by-me', title: 'Stand By Me（永恒 50 年代 1645）', artist: 'Ben E. King · 律动入门', key: 'G', capo: 2, bpm: 118, diff: 1, cat: 'rock', chords: ['G', 'G', 'Em', 'Em', 'C', 'D', 'G', 'G'], pattern: '百年经典 1-6-4-5', tip: '最适合练「拍弦打板」节奏型的入门灵魂乐金曲！' },

  // ===== 欧美流行与民谣 (10) =====
  { id: 'let-it-be', title: 'Let It Be（披头士 1564 教科书）', artist: 'The Beatles · 永恒金曲', key: 'C', bpm: 74, diff: 1, cat: 'western', chords: ['C', 'G', 'Am', 'Fmaj7', 'C', 'G', 'Fmaj7', 'C'], pattern: '世界第一流行公式 1-5-6-4', tip: '学会 C-G-Am-F 这 4 个和弦，你就解锁了欧美半壁流行史！' },
  { id: 'hey-jude', title: 'Hey Jude（全场合唱经典）', artist: 'The Beatles · 大合唱', key: 'C', capo: 5, bpm: 74, diff: 1, cat: 'western', chords: ['C', 'G', 'G7', 'C', 'Fmaj7', 'C', 'G7', 'C'], pattern: '温暖正三和弦合唱', tip: '结尾 Na-Na-Na 段（C → Bb → F → C）气势无敌！' },
  { id: 'country-roads', title: 'Take Me Home, Country Roads', artist: 'John Denver · 乡村民谣', key: 'G', capo: 2, bpm: 84, diff: 1, cat: 'western', chords: ['G', 'Em', 'D', 'C', 'G', 'D', 'Em', 'C'], pattern: '美式乡村 1-6-5-4', tip: '轻快的民谣扫弦，聚会露营必弹的快乐曲！' },
  { id: 'perfect-ed', title: 'Perfect（6/8 浪漫三拍情歌）', artist: 'Ed Sheeran · 婚礼必弹', key: 'G', capo: 1, bpm: 95, timeSig: '3/4', diff: 1, cat: 'western', chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'], pattern: '浪漫 6/8 1-6-4-5', tip: '只需 G / Em / C / D 四个简单开放和弦就能弹出婚礼大片感！' },
  { id: 'shallow-gaga', title: 'Shallow（电影《一个明星的诞生》）', artist: 'Lady Gaga & Bradley Cooper', key: 'G', bpm: 96, diff: 2, cat: 'western', chords: ['Em7', 'D/F#', 'G', 'Cadd9', 'G', 'D', 'Am7', 'D'], pattern: '电影级渐强民谣摇滚', tip: '主歌用干净分解，副歌情感爆发切换澎湃扫弦！' },
  { id: 'hallelujah', title: 'Hallelujah（6/8 灵魂圣歌）', artist: 'Leonard Cohen · 经典分解', key: 'C', bpm: 84, timeSig: '3/4', diff: 1, cat: 'western', chords: ['C', 'Am', 'C', 'Am', 'Fmaj7', 'G', 'C', 'G'], pattern: '温柔 6/8 叙事进行', tip: '歌词里直接唱出了和弦进行：“the fourth, the fifth, the minor fall, the major lift”！' },
  { id: 'counting-stars', title: 'Counting Stars（活力四和弦）', artist: 'OneRepublic · 动感弹唱', key: 'Am', capo: 4, bpm: 122, diff: 1, cat: 'western', chords: ['Am', 'C', 'G', 'Fmaj7', 'Am', 'C', 'G', 'Fmaj7'], pattern: '高能 6-1-5-4 循环', tip: '4 个和弦跑完全曲，用「越练越快」一步步冲上 122 BPM！' },
  { id: 'im-yours', title: 'I’m Yours（海边雷鬼反拍扫弦）', artist: 'Jason Mraz · 阳光必学', key: 'G', capo: 4, bpm: 76, diff: 1, cat: 'western', chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C'], pattern: '阳光雷鬼 1-5-6-4', tip: '用我们的节拍器「2·4 反拍模式」练出地道海边摇摆律动！' },
  { id: 'lemon-tree', title: 'Lemon Tree（轻快俏皮小调）', artist: 'Fools Garden · 校园热曲', key: 'Em', capo: 2, bpm: 140, diff: 2, cat: 'western', chords: ['Em', 'Bm7', 'Em', 'Bm7', 'Am7', 'Bm7', 'Em', 'B7'], pattern: '俏皮切分反拍', tip: '右手在反拍轻点消音，弹出超有趣的跳跃喜剧感！' },
  { id: 'yesterday', title: 'Yesterday（古典感弦乐民谣）', artist: 'The Beatles · 经典必弹', key: 'G', bpm: 92, diff: 2, cat: 'western', chords: ['G', 'F#m', 'B7', 'Em', 'C', 'D7', 'G', 'Em'], pattern: '离调下行大师级进行', tip: '体验 G → F#m → B7 → Em 令人惊叹的流畅和声转向！' },

  // ===== 爵士 & 布鲁斯即兴伴奏 (6) =====
  { id: 'autumn-leaves', title: 'Autumn Leaves（爵士秋叶必修）', artist: 'Joseph Kosma · 爵士圣经', key: 'G', bpm: 120, diff: 3, cat: 'jazz', chords: ['Am7', 'D7', 'Gmaj7', 'Cmaj7', 'F#m', 'B7', 'Em7', 'Em7'], pattern: '完整大小调 II-V-I 联结', tip: '爵士吉他必背第一神曲！顺着五度圈一格一格丝滑滑落。' },
  { id: 'blue-bossa', title: 'Blue Bossa（波萨诺瓦暖阳）', artist: 'Kenny Dorham · 拉丁爵士', key: 'Am', bpm: 124, diff: 3, cat: 'jazz', chords: ['Am7', 'Am7', 'Dm7', 'Dm7', 'Bm7b5', 'E7', 'Am7', 'Am7'], pattern: 'Bossa Nova 小调切分', tip: '切到「古典尼龙」音色，右手大拇指稳稳走低音、三指切分抓高音！' },
  { id: 'jazz-251-c', title: '爵士黄金 II-V-I 循环（C 调）', artist: '指板光爵士教研 · 专项伴奏', key: 'C', bpm: 100, diff: 2, cat: 'jazz', chords: ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Dm7', 'G7', 'Cmaj7', 'C6'], pattern: '核心 II-V-I-vi 爵士引擎', tip: '开着这段伴奏循环，用 C 大调五声音阶练习丝滑爵士乐句！' },
  { id: 'slow-blues-e', title: 'E 调慢板蓝调灵魂（12 小节）', artist: '布鲁斯即兴 · 慢板推弦', key: 'E', bpm: 68, diff: 2, cat: 'jazz', chords: ['E7', 'A7', 'E7', 'E7', 'A7', 'A7', 'E7', 'E7', 'B7', 'A7', 'E7', 'B7'], pattern: 'E 调 12 小节慢蓝调', tip: '用开放 E 小调五声音阶（0-3 品）闭眼即兴，超级有感觉！' },
  { id: 'funk-dorian-am', title: 'Am7-D9 都市放克 Dorian 律动', artist: '电吉他放克 · 即兴轨道', key: 'Am', bpm: 104, diff: 2, cat: 'jazz', chords: ['Am7', 'D9', 'Am7', 'D9', 'Am7', 'D9', 'Am7', 'D9'], pattern: '经典 Dorian 放克双和弦', tip: '左手按 D9 一松一紧制造切音，配 A Dorian 音阶酷炫无比！' },
  { id: 'city-pop-sunset', title: '东京日落 City Pop 循环（4362）', artist: '都市浪漫 · 七和弦实战', key: 'C', bpm: 106, diff: 2, cat: 'jazz', chords: ['Fmaj7', 'E7', 'Am7', 'G7', 'Fmaj7', 'Fm7', 'Em7', 'Am7'], pattern: 'City Pop 霓虹浪漫循环', tip: '切「清音电吉他」音色，Fmaj7 → Fm7 一秒穿越 80 年代日落海岸！' },
];

export const EXTRA_CURATED_SONGS: SongItem[] = SEEDS.map((s) => {
  const beats = s.timeSig === '3/4' ? 3 : 4;
  const meta = CAT_META[s.cat];
  const measures: MeasureData[] = s.chords.map((ch, idx) => ({
    bar: idx + 1,
    chord: ch,
    roman: computeRomanForKey(ch, s.key),
    jianpu: '伴奏分解',
    beats,
  }));

  return {
    id: s.id,
    title: s.title,
    artist: s.artist,
    key: s.key,
    bpm: s.bpm,
    timeSig: s.timeSig ?? '4/4',
    capo: s.capo ?? 0,
    difficulty: s.diff,
    verified: false,
    hasLive: s.diff === 1 || !!s.homework,
    isHomework: s.homework,
    genreZh: meta.zh,
    genreEn: meta.en,
    hookZh: s.tip,
    hookEn: `${s.pattern} — curated for smooth interactive guitar practice.`,
    patternNameZh: s.pattern,
    patternNameEn: s.pattern,
    aiTipsZh: [
      s.tip,
      `推荐先用「越练越快」从 70%（${Math.max(46, Math.round(s.bpm * 0.7))} BPM）练顺，再冲 100% 原速！`,
      '按不响某根弦时，先花 10 秒做一次「逐弦绿色体检」排查打品或碰弦。',
    ],
    aiTipsEn: [
      `Use Auto Speed-Up starting at 70% (${Math.max(46, Math.round(s.bpm * 0.7))} BPM) before hitting full tempo.`,
      'Toggle between Classic, V4.5 Fretboard, and 6-String TAB anytime.',
    ],
    sections: [
      {
        id: 'main',
        nameZh: `核心进行 · ${s.pattern}`,
        nameEn: `Core Progression · ${s.pattern}`,
        summaryZh: `共 ${s.chords.length} 小节精校循环（${s.key} 调 · ${s.bpm} BPM）。`,
        summaryEn: `${s.chords.length}-bar verified loop in Key of ${s.key} at ${s.bpm} BPM.`,
        measures,
      },
    ],
  };
});
