/**
 * Bar-Aligned Lyrics & Sing-Along Guide Repository + User Custom Lyrics Storage
 *
 * - Provides 100% authentic public-domain lyrics for classic folk, traditional, kids, and ancient-poetry songs.
 * - Provides singable melody solfège / vocal phrasing guides for instrumental pieces and curated arrangements.
 * - Supports user-editable ChordPro / plain multi-line lyrics persisted cleanly in localStorage so any player
 *   or Jiayin teacher can paste custom lyrics (with `[C]` or `[1]` inline chord/degree anchors) for any song!
 */

import type { SongItem, SongSection } from './songs';

export interface SongLyricOverride {
  /** Keyed by section.id -> array of lyric strings aligned 1:1 with section.measures */
  bySection: Record<string, string[]>;
  updatedAt: string;
}

const CUSTOM_LYRICS_STORAGE_KEY = 'fretglow_custom_lyrics_v1';

/**
 * Curated authentic public-domain lyrics & singable melodic solfège guides.
 * Indexed by song.id -> section.id (or 'verse1' / 'chorus1' / 'verse' / 'chorus' / 'main' etc.) -> bar lines.
 */
const CURATED_LYRICS: Record<string, Record<string, string[]>> = {
  // ===== 李叔同《送别》（1914 公共领域经典）=====
  'farewell-songbie': {
    intro: ['（前奏轻分解 5-3-2-1）', '（呼吸放缓 · 准备入唱）', '（指腹轻拨暖音色）', '（进入主歌第一句）'],
    verse: [
      '长亭外，古道边，',
      '芳草碧连天，',
      '晚风拂柳笛声残，',
      '夕阳山外山。',
      '天之涯，地之角，',
      '知交半零落，',
      '一壶浊酒尽余欢，',
      '今宵别梦寒。',
    ],
    verse1: [
      '长亭外，古道边，',
      '芳草碧连天，',
      '晚风拂柳笛声残，',
      '夕阳山外山。',
      '天之涯，地之角，',
      '知交半零落，',
      '一壶浊酒尽余欢，',
      '今宵别梦寒。',
    ],
    chorus: [
      '情千缕，酒一杯，',
      '声声离笛催，',
      '问君此去几时还，',
      '来时莫徘徊。',
      '草碧色，水绿波，',
      '南浦伤如何，',
      '人生难得是欢聚，',
      '唯有别离多。',
    ],
    chorus1: [
      '情千缕，酒一杯，',
      '声声离笛催，',
      '问君此去几时还，',
      '来时莫徘徊。',
      '草碧色，水绿波，',
      '南浦伤如何，',
      '人生难得是欢聚，',
      '唯有别离多。',
    ],
    outro: [
      '长亭外，古道边，',
      '芳草碧连天，',
      '一壶浊酒尽余欢，',
      '今宵别梦寒。',
      '（渐弱分解收束）',
      '（温柔回落主和弦）',
      '（属七轻轻悬停）',
      '（主和弦延音落幕）',
    ],
  },

  // ===== 莫扎特变奏《小星星》（公共领域）=====
  'twinkle-kids': {
    intro: ['（前奏：1 1 5 5）', '（6 6 5 — 微笑数拍）', '（轻快进入主歌）', '（准备开口唱！）'],
    verse1: [
      '一闪一闪亮晶晶，',
      '满天都是小星星，',
      '挂在天上放光明，',
      '好像许多小眼睛。',
      '一闪一闪亮晶晶，',
      '满天都是小星星，',
      '一闪一闪亮晶晶，',
      '满天都是小星星。',
    ],
    chorus1: [
      'Twinkle, twinkle, little star,',
      'How I wonder what you are,',
      'Up above the world so high,',
      'Like a diamond in the sky.',
      'Twinkle, twinkle, little star,',
      'How I wonder what you are,',
      '一闪一闪亮晶晶，',
      '满天都是小星星。',
    ],
    outro: [
      '一闪一闪亮晶晶，',
      '满天都是小星星，',
      '挂在天上放光明，',
      '好像许多小眼睛。',
      '（放慢速度轻扫）',
      '（微笑准备收尾）',
      '（最后一个小停顿）',
      '（干净落地！鼓掌！）',
    ],
  },

  // ===== 经典《卡农》（器乐唱名哼唱词）=====
  'canon-c': {
    p1: [
      'Mi —— Sol ——（低音 1 起）',
      'Re —— Sol ——（低音 7 下行）',
      'Do —— Mi ——（低音 6 温柔）',
      'Si —— Mi ——（低音 3 静谧）',
      'Do —— Fa ——（低音 4 抬升）',
      'Sol —— Mi ——（低音 1 停靠）',
      'Do —— La ——（低音 4 蓄力）',
      'Re —— Si ——（低音 5 终止）',
    ],
    p2: [
      'Mi Do Sol Mi（53231323）',
      'Re Si Sol Re（锚点换 G/B）',
      'Do La Mi Do（流动小调）',
      'Si Sol Mi Si（丝滑衔接）',
      'La Fa Do La（F 温暖抬起）',
      'Sol Mi Do Sol（低音上行）',
      'La Fa Re Do（Dm7 色彩）',
      'Si Re Sol Fa（G7 强力牵引）',
    ],
    p3: [
      'Sol Mi Fa Sol（扫弦打开）',
      'Re Sol Si Re（饱满推进）',
      'Do Mi Sol Mi（青春旋律）',
      'Si Sol Mi Sol（呼吸起伏）',
      'Fa Mi Re Do（级进下行）',
      'Mi Re Do Sol（准备收束）',
      'La Sol Fa Re（华彩悬停）',
      'Do ——————（圆满落地）',
    ],
    outro: [
      'Fa Mi Re Do（尾奏渐弱）',
      'Mi Re Do Sol（放慢呼吸）',
      'Re Sol Fa Re（最后悬停）',
      'Do ——————（纯净落幕）',
    ],
  },

  // ===== 生日快乐歌（公共领域）=====
  'happy-birthday': {
    intro: ['（3/4 拍前奏：强-弱-弱）', '（拍手准备）', '（一起微笑倒数）', '（祝你生日快乐！）'],
    verse1: [
      '祝你生日快',
      '乐 — —，',
      '祝你生日快',
      '乐 — —，',
      '祝你生日快',
      '乐 — —，',
      '祝你生日',
      '快 乐 —！',
    ],
    chorus1: [
      'Happy Birthday to',
      'you — —,',
      'Happy Birthday to',
      'you — —,',
      'Happy Birthday dear',
      'friend — —,',
      'Happy Birthday to',
      'you — —!',
    ],
    outro: [
      '祝你生日快',
      '乐 — —，',
      '祝你天天快',
      '乐 — —！',
      '（放慢轻琶音）',
      '（许个愿吧）',
      '（属七轻轻停顿）',
      '（C 和弦收尾！）',
    ],
  },

  // ===== 两只老虎（公共领域童谣）=====
  'two-tigers': {
    intro: ['（节奏热身 1 2 3 4）', '（两只老虎准备）', '（C 和弦稳住拍子）', '（一起唱！）'],
    verse1: [
      '两只老虎，两只老虎，',
      '跑得快，跑得快，',
      '一只没有耳朵，',
      '一只没有尾巴，',
      '真奇怪，',
      '真奇怪！',
      '两只老虎跑得快，',
      '真奇怪！',
    ],
    chorus1: [
      '1 2 3 1 · 1 2 3 1',
      '3 4 5 — · 3 4 5 —',
      '5 6 5 4 · 3 1',
      '5 6 5 4 · 3 1',
      '1 5̣ 1 —',
      '1 5̣ 1 —',
      '两只老虎跑得快，',
      '真奇怪！',
    ],
    outro: [
      '两只老虎，两只老虎，',
      '跑得快，跑得快，',
      '一只没有耳朵，',
      '真奇怪！',
      '（慢慢减速）',
      '（最后两下）',
      '（G7 准备回家）',
      '（C 干净收尾！）',
    ],
  },

  // ===== 铃儿响叮当（公共领域）=====
  'jingle-bells': {
    intro: ['（欢快扫弦前奏）', '（叮叮当 叮叮当）', '（脚步打拍）', '（准备开唱！）'],
    verse1: [
      '叮叮当，叮叮当，',
      '铃儿响叮当，',
      '今晚滑雪多快乐，',
      '我们坐在雪橇上！',
      '叮叮当，叮叮当，',
      '铃儿响叮当，',
      '今晚滑雪多快乐，',
      '我们坐在雪橇上！',
    ],
    chorus1: [
      'Jingle bells, jingle bells,',
      'Jingle all the way!',
      'Oh what fun it is to ride,',
      'In a one-horse open sleigh!',
      'Jingle bells, jingle bells,',
      'Jingle all the way!',
      'Oh what fun it is to ride,',
      'In a one-horse open sleigh!',
    ],
    outro: [
      '冲破大风雪，',
      '我们坐在雪橇上，',
      '奔驰过田野，',
      '欢笑又歌唱！',
      '（轻快收束）',
      '（叮叮当）',
      '（铃儿响叮当）',
      '（G 大和弦收尾！）',
    ],
  },

  // ===== 茉莉花（中国传统民歌公共领域）=====
  'jasmine-flower': {
    intro: ['（尼龙弦清雅前奏）', '（五声水墨韵味）', '（轻缓呼吸）', '（入唱）'],
    verse1: [
      '好一朵美丽的茉莉花，',
      '好一朵美丽的茉莉花，',
      '芬芳美丽满枝桠，',
      '又香又白人人夸。',
      '让我来将你摘下，',
      '送给别人家，',
      '茉莉花呀，',
      '茉莉花。',
    ],
    chorus1: [
      '好一朵美丽的茉莉花，',
      '好一朵美丽的茉莉花，',
      '满园花开香也香不过它，',
      '我有心采一朵戴，',
      '又怕看花的人儿骂，',
      '芬芳美丽满枝桠，',
      '茉莉花呀，',
      '茉莉花。',
    ],
    outro: [
      '好一朵美丽的茉莉花，',
      '芬芳美丽满枝桠，',
      '又香又白人人夸，',
      '茉莉花呀茉莉花。',
      '（轻柔泛音感分解）',
      '（余韵渐远）',
      '（温柔停顿）',
      '（清澈落幕）',
    ],
  },

  // ===== 欢乐颂（贝多芬 / 席勒公共领域）=====
  'ode-to-joy': {
    intro: ['（古典庄严前奏）', '（稳住四拍脉动）', '（准备主旋律）', '（入唱）'],
    verse1: [
      '3 3 4 5 · 欢乐女神圣洁美丽，',
      '5 4 3 2 · 灿烂光芒照大地，',
      '1 1 2 3 · 我们心中充满热情，',
      '3 · 2 2 — 来到你的圣殿里。',
      '3 3 4 5 · 你的力量能使人们，',
      '5 4 3 2 · 消除一切分歧，',
      '1 1 2 3 · 在你光辉照耀下面，',
      '2 · 1 1 — 四海之内皆兄弟。',
    ],
    chorus1: [
      '2 2 3 1 · 谁能做个忠实朋友，',
      '2 3 4 3 1 · 献出高尚友谊，',
      '2 3 4 3 2 · 谁能获得幸福爱情，',
      '1 2 5̣ — · 请他一同来欢聚！',
      '3 3 4 5 · 欢乐女神圣洁美丽，',
      '5 4 3 2 · 灿烂光芒照大地，',
      '1 1 2 3 · 在你光辉照耀下面，',
      '2 · 1 1 — 四海之内皆兄弟！',
    ],
    outro: [
      '3 3 4 5 · 欢乐颂再现',
      '5 4 3 2 · 坚定清晰',
      '1 1 2 3 · 放慢收束',
      '2 · 1 1 — 庄严落地',
      '（分解回落）',
      '（平稳呼吸）',
      '（G 属和弦推回）',
      '（C 圆满结束）',
    ],
  },

  // ===== 小蜜蜂（德国传统儿歌）=====
  'little-bee': {
    intro: ['（嗡嗡嗡前奏）', '（C 与 G7 轻快交替）', '（准备起唱）', '（1 2 3 走！）'],
    verse1: [
      '嗡嗡嗡，嗡嗡嗡，',
      '大家一起勤做工，',
      '来匆匆，去匆匆，',
      '做工兴味浓。',
      '天暖花好不做工，',
      '将来哪里好过冬，',
      '嗡嗡嗡，嗡嗡嗡，',
      '别学懒惰虫！',
    ],
    chorus1: [
      '5 3 3 — · 4 2 2 —',
      '1 2 3 4 · 5 5 5 —',
      '5 3 3 — · 4 2 2 —',
      '1 3 5 5 · 1 — — —',
      '2 2 2 2 · 2 3 4 —',
      '3 3 3 3 · 3 4 5 —',
      '5 3 3 — · 4 2 2 —',
      '1 3 5 5 · 1 — — —',
    ],
    outro: [
      '嗡嗡嗡，嗡嗡嗡，',
      '大家一起勤做工，',
      '嗡嗡嗡，嗡嗡嗡，',
      '别学懒惰虫！',
      '（放慢速度）',
      '（准备收尾）',
      '（G7 轻轻收）',
      '（C 圆满落地！）',
    ],
  },

  // ===== 绿袖子（16 世纪英格兰公共领域民谣）=====
  greensleeves: {
    intro: ['（3/4 拍文艺复兴前奏）', '（古典尼龙温润分解）', '（宫廷舞步呼吸）', '（入唱）'],
    verse1: [
      'Alas, my love, you do me wrong,',
      'To cast me off discourteously,',
      'For I have loved you well and long,',
      'Delighting in your company.',
      'Greensleeves was all my joy,',
      'Greensleeves was my delight,',
      'Greensleeves was my heart of gold,',
      'And who but my lady Greensleeves.',
    ],
    chorus1: [
      '我思念你呀绿袖子，',
      '你是我心中全部欢喜，',
      '我爱你如此深且长，',
      '盼望能常伴你身旁。',
      '绿袖子是我心中光，',
      '绿袖子是我梦里芳华，',
      '我把真心都献给你，',
      '唯独我的绿袖姑娘。',
    ],
    outro: [
      'Greensleeves was all my joy,',
      'Greensleeves was my delight,',
      'Greensleeves was my heart of gold,',
      'My lady Greensleeves.',
      '（渐弱分解）',
      '（E7 古典张力）',
      '（放慢延音）',
      '（Am 优雅落幕）',
    ],
  },

  // ===== 兰花草（胡适 1921 原诗公共领域）=====
  'jy-song-427052aa': {
    intro: ['（校园民谣轻分解）', '（Am 清澈起手）', '（稳住四拍）', '（入唱）'],
    verse1: [
      '我从山中来，带着兰花草，',
      '种在小园中，希望花开早。',
      '一日看三回，看得花时过，',
      '兰花却依然，苞也无一个。',
      '转眼秋天到，移兰入暖房，',
      '朝朝频顾惜，夜夜不相忘。',
      '期待春花开，能将夙愿偿，',
      '满庭花簇簇，添得许多香。',
    ],
    chorus1: [
      '我从山中来，带着兰花草，',
      '种在小园中，希望花开早。',
      '朝朝频顾惜，夜夜不相忘，',
      '期待春花开，能将夙愿偿。',
      '一日看三回，看得花时过，',
      '移兰入暖房，夜夜不相忘。',
      '满庭花簇簇，',
      '添得许多香。',
    ],
  },

  // ===== 但愿人长久（苏轼《水调歌头》1076 公共领域）=====
  'jy-song-a8903ee0': {
    intro: ['（明月舒缓前奏）', '（清澈分解铺垫）', '（气息绵长）', '（入唱）'],
    verse1: [
      '明月几时有，把酒问青天，',
      '不知天上宫阙，今夕是何年。',
      '我欲乘风归去，唯恐琼楼玉宇，',
      '高处不胜寒。',
      '起舞弄清影，何似在人间，',
      '转朱阁，低绮户，照无眠。',
      '不应有恨，何事长向别时圆，',
      '月有阴晴圆缺。',
    ],
    chorus1: [
      '人有悲欢离合，',
      '月有阴晴圆缺，',
      '此事古难全。',
      '但愿人长久，',
      '千里共婵娟。',
      '但愿人长久，',
      '千里共婵娟，',
      '共婵娟。',
    ],
  },

  // ===== 爱的罗曼史（器乐旋律哼唱）=====
  'romanza-classical': {
    intro: ['（3/4 拍尼龙弦起手）', '（a 指 1 弦突出旋律）', '（柔和圆舞曲呼吸）', '（A 段主题进）'],
    verse1: [
      'Mi — Mi — Mi（1 弦 7 品歌唱）',
      'Mi — Re — Do（优雅下行）',
      'Do — Si — La（深情回落）',
      'La — Si — Re（B7 西班牙张力）',
      'La — La — La（Am 高潮抬升）',
      'Sol — Fa — Mi（温柔舒展）',
      'Re — Mi — Re（B7 强烈回归）',
      'Mi — — —（Em 余韵落定）',
    ],
  },
};

/** Read all user custom lyric overrides from localStorage safely */
function readAllCustomLyrics(): Record<string, SongLyricOverride> {
  try {
    const raw = localStorage.getItem(CUSTOM_LYRICS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SongLyricOverride>) : {};
  } catch {
    return {};
  }
}

export function getCustomLyricsForSong(songId: string): SongLyricOverride | null {
  const all = readAllCustomLyrics();
  return all[songId] ?? null;
}

export function saveCustomLyricsForSong(songId: string, bySection: Record<string, string[]>): void {
  try {
    const all = readAllCustomLyrics();
    all[songId] = { bySection, updatedAt: new Date().toISOString() };
    localStorage.setItem(CUSTOM_LYRICS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore quota issues
  }
}

export function clearCustomLyricsForSong(songId: string): void {
  try {
    const all = readAllCustomLyrics();
    delete all[songId];
    localStorage.setItem(CUSTOM_LYRICS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

/** Whether a song has authentic curated lyrics OR user-saved custom lyrics */
export function hasRichLyrics(songId: string): boolean {
  if (CURATED_LYRICS[songId]) return true;
  if (getCustomLyricsForSong(songId)) return true;
  return false;
}

/** Generate clean, rhythmic sing-along phrasing guide when a song has no curated/user lyrics yet */
function buildFallbackLyricForBar(section: SongSection, barIndexInSection: number, jianpu: string): string {
  const secId = section.id.toLowerCase();
  const secName = section.nameZh.split(/[·•]/)[0].trim();
  const isInstrumental =
    secId.includes('intro') ||
    secId.includes('interlude') ||
    secId.includes('outro') ||
    secName.includes('前奏') ||
    secName.includes('间奏') ||
    secName.includes('尾奏');

  if (isInstrumental) {
    if (barIndexInSection === 0) return `（${secName}起手 · ${jianpu}）`;
    if (barIndexInSection === section.measures.length - 1) return `（${secName}收束 · 准备进下一段）`;
    return `（${secName}旋律 · ${jianpu}）`;
  }

  const lineNo = barIndexInSection + 1;
  if (secId.includes('pre') || secName.includes('预副歌')) {
    return `预副歌第 ${lineNo} 拍句 · 蓄力推进（唱名 ${jianpu}）`;
  }
  if (secId.includes('chorus') || secName.includes('副歌') || secName.includes('高潮')) {
    return `副歌第 ${lineNo} 句 · 饱满合唱（唱名 ${jianpu}）`;
  }
  return `${secName}第 ${lineNo} 句 · 跟着拍点入唱（${jianpu}）`;
}

/**
 * Resolve bar-aligned lyrics for an entire SongItem:
 * Priority: 1) User custom saved lyrics -> 2) Measure's own `lyric` field -> 3) Curated lyrics -> 4) Guided phrasing cues.
 */
export function resolveSongSectionLyrics(song: SongItem): Record<string, string[]> {
  const custom = getCustomLyricsForSong(song.id);
  const curated = CURATED_LYRICS[song.id];
  const result: Record<string, string[]> = {};

  song.sections.forEach((sec) => {
    const customSec = custom?.bySection?.[sec.id];
    const curatedSec = curated?.[sec.id];
    result[sec.id] = sec.measures.map((m, idx) => {
      const fromCustom = customSec?.[idx]?.trim();
      if (fromCustom) return fromCustom;
      if (m.lyric && m.lyric.trim()) return m.lyric.trim();
      const fromCurated = curatedSec?.[idx]?.trim();
      if (fromCurated) return fromCurated;
      return buildFallbackLyricForBar(sec, idx, m.jianpu);
    });
  });

  return result;
}

/**
 * Parse pasted plain multi-line lyrics or ChordPro text (`[C]长亭外 [F]古道边`) into bar-aligned lines
 * mapped cleanly across the song's vocal (or all) sections.
 */
export function parsePastedLyricsIntoSections(
  song: SongItem,
  rawText: string
): Record<string, string[]> {
  // Strip optional inline [chord] or [1] tokens for clean lyric text while preserving line breaks
  const rawLines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\[[^\]]+\]/g, '').trim())
    .filter((line) => line.length > 0 && !/^(前奏|间奏|尾奏|intro|outro|verse|chorus)[:：]?$/i.test(line));

  const bySection: Record<string, string[]> = {};
  const vocalSections = song.sections.filter((sec) => {
    const id = sec.id.toLowerCase();
    return !id.includes('intro') && !id.includes('interlude') && !id.includes('outro');
  });
  const targets = vocalSections.length > 0 ? vocalSections : song.sections;

  let cursor = 0;
  targets.forEach((sec) => {
    const arr: string[] = [];
    for (let i = 0; i < sec.measures.length; i++) {
      if (cursor < rawLines.length) {
        arr.push(rawLines[cursor++]);
      } else {
        arr.push('');
      }
    }
    bySection[sec.id] = arr;
  });

  return bySection;
}
