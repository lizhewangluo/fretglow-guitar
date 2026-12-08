import { runStructuredJsonCompletion, type AiEnv } from '../../server/aiClient';
import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import { getSessionUser } from '../../server/authHelpers';
import type {
  BoardLesson,
  BoardMode,
  BoardStyle,
  FollowUpPayload,
  MathGraphCurve,
  MathGraphKeyPoint,
  TutorGuide,
  TutorStepItem,
  VisualDiagramSpec,
} from '../../src/types/boardLesson';

type Env = AiEnv & CloudDbEnv;

interface BoardLessonRow {
  id: string;
  mode: string;
  subject: string;
  title: string;
  prompt_text: string;
  board_style: string;
  lesson_json: string;
  creator_name: string;
  views: number;
  created_at: string;
}

interface AiTutorPayload {
  subject?: string;
  title?: string;
  problemStatement?: string;
  keyInsight?: string;
  finalAnswer?: string;
  memoryTip?: string;
  givenItems?: { label?: string; value?: string }[];
  targetGoal?: string;
  metaphor?: string;
  steps?: {
    stepNo?: number;
    title?: string;
    formula?: string;
    plainExplain?: string;
    why?: string;
  }[];
  verifyCheck?: string;
  commonPitfall?: string;
  visual?: VisualDiagramSpec;
  quickCheck?: {
    question?: string;
    hint?: string;
    answer?: string;
  };
}

const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkLimit(request: Request, maxPerMin = 12): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

function buildTutorSystemPrompt(mode: BoardMode, simpler: boolean): string {
  const toneRule = simpler
    ? `【超级通俗模式（讲给小学低年级/完全零基础听）】：
- 把所有专业术语全部翻译成生活大白话（比如用苹果、操场跑圈、零花钱、搭积木来打比方）；
- 每句话不超过 22 个字，把每一步最细小的算术过程都写出来，绝不跳步！`
    : `【名师白板讲透标准】：
- 像真人金牌老师坐在桌旁拿白纸黑笔一对一辅导一样，让小学生、家长和零基础都能 **一遍看懂**；
- 严禁只甩一句抽象结论、严禁跳步！每一个数字从哪来、为什么加减乘除，都要说得明明白白。`;

  const domainRule =
    mode === 'guitar'
      ? `本题属于「佳茵乐器 · 吉他教学」。
- 12 半音阶顺序严格为：C → C# → D → D# → E → F → F# → G → G# → A → A# → B（到 B 之后循环回 C；注意 E-F、B-C 之间只隔 1 品，其余隔 2 品）；
- 变调夹口算铁律（内部验算必须 100% 精准）：吉他每高夹 1 品 = 升高 1 个半音。例如：C 调夹 2 品 = C → C# → D 大调；C 调夹 5 品 = F 大调；G 调夹 2 品 = A 大调；
- 讲解风格铁律：严禁出现“索引”“取余”“% 12”“数组”等程序员术语！要用吉他老师面对面数品格的大白话来讲；
- 常用开放和弦标准指法铁律（严禁编造错品、错弦！）：
  * C：食指2弦1品、中指4弦2品、无名指5弦3品（6弦不弹）
  * Am：食指2弦1品、中指4弦2品、无名指3弦2品（与C共用食指+中指）
  * G（接C最顺手版）：无名指6弦3品、中指5弦2品、小指1弦3品（传统版：中指6弦3品、食指5弦2品、无名指1弦3品）
  * Em：中指5弦2品、无名指4弦2品
  * Dm：食指1弦1品、中指3弦2品、无名指2弦3品
  * F（新手小横按）：食指横按1-2弦1品、中指3弦2品、无名指4弦3品
  * D：食指3弦2品、中指1弦2品、无名指2弦3品
  * A：食指4弦2品、中指3弦2品、无名指2弦2品
  * E：食指3弦1品、中指5弦2品、无名指4弦2品
- 换和弦教学铁律：绝不硬造不存在的“保留指”！只有两和弦真正有同一弦同一品（如 C↔Am 共用2弦1品+4弦2品）才讲保留指；没有共同按点（如 C↔G）必须讲“中指+无名指保持斜角手型整体上移一根弦，先落低音指（6弦3品与5弦2品）”！
- visual 优先使用 kind: "guitar_chords"（列出涉及的常见和弦名，如 C, Am, F, G, Dm, Em, D, A, E），系统会自动渲染标准可发声指板和弦图！`
      : `本题属于中国中小学/高中全学科作业辅导（数学 / 物理 / 化学 / 英语 / 语文均可）。
- 先在草稿里把每一步算术、物理单位换算、化学原子配平和相对分子质量严格验算 2 遍，确保结果 100% 精准无误！
- 物理题规范：严格用人教版课本符号与国际单位（I = U ÷ R、P = U × I = I² × R、G = m × g、p = F ÷ S、F浮 = ρ液 × g × V排）；若题干未说明 g，注明按 10 N/kg（或题干给定 9.8 N/kg）计算。
- 化学题规范（严守国内初中/高中课本标准）：
  * 化学方程式必须用等号（=）连接，绝不乱用英文箭头 -> 或 →；
  * 必须标明反应条件（如 △ 加热 / 点燃 / 高温 / 通电 / MnO₂ 催化剂）以及生成物状态符号 ↑（气体）或 ↓（沉淀）；
  * 化学式下标统一用 Unicode 下标（如 H₂O、CO₂、O₂、KMnO₄、K₂MnO₄、MnO₂、H₂SO₄、CaCO₃），并在步骤和验算中核对左右两边每种原子的个数完全相等！
- 按题型优先选择最直观的 1 种 visual 图解：
  - 物理受力分析 / 二力平衡 / 摩擦力 / 斜面 / 浮力 → kind: "physics_forces"
  - 物理欧姆定律 / 串联电路 / 并联电路 / 电功率 → kind: "physics_circuit"
  - 化学方程式配平 / 制气 / 酸碱盐反应 / 化学质量计算 → kind: "chem_equation"
  - 数学和差倍 / 行程 / 分数 / 比例 / 分配 → kind: "bar_model"（bars 放 2~4 条，每条给出真实正数 value 和带单位 display）
  - 数学方程 / 等量代换 / 天平 → kind: "balance"
  - 初高中函数图像（一次函数、二次函数抛物线、反比例函数、三角/指数函数、顶点/交点/最值）→ kind: "math_graph"（给出合理 xRange/yRange、参数化 curves 与 keyPoints 标出顶点/交点，二次函数标 axisOfSymmetryX）
  - 数学长方形 / 正方形 / 直角三角形求周长面积斜边高 → kind: "geometry"（shape 为 "rect" 或 "right_triangle"）
  - 其他题目（英语语法 / 语文阅读 / 复杂综合题）→ kind: "flow_cards"（3~4 个清晰逻辑卡片）`;

  return `你是中国最会讲题的「一对一名师白板教练」。你必须直接输出单个合法 JSON（严禁 markdown 代码块包裹），绝不输出多余闲聊！

${toneRule}

${domainRule}

严格按以下 JSON 结构输出：
{
  "subject": "简短学科（如 小学数学 / 初中几何 / 小学英语 / 吉他技巧）",
  "title": "一眼看懂主题的短标题（<=14字）",
  "problemStatement": "整理清晰的原题题干（保留全部数字和条件）",
  "givenItems": [
    { "label": "条件名(<=6字)", "value": "带单位数值或关键信息" }
  ],
  "targetGoal": "一句话说清最终要算/要解决什么",
  "metaphor": "一句让孩子秒懂的生活比喻或核心直觉（18~45字）",
  "keyInsight": "一句话核心破题秘诀（<=26字）",
  "steps": [
    {
      "stepNo": 1,
      "title": "第 1 步干什么（<=14字，如：先算半圈：1条长+1条宽）",
      "formula": "清晰算式或按弦动作（如：24 ÷ 2 = 12（厘米），严禁写 LaTeX 源码如 \\\\frac！）",
      "plainExplain": "大白话解释这一步是怎么算出来的、算出的数字代表什么（20~55字）",
      "why": "为什么这一步要这么做？（<=32字，点破因果）"
    }
  ],
  "verifyCheck": "把算出的结果代回原题做一次验算，证明完全正确（吉他题则写：如何听音确认按响不打品）",
  "commonPitfall": "孩子做这类题最容易踩的 1 个坑与避坑提醒（<=42字）",
  "finalAnswer": "清晰完整的最终答案（带单位）",
  "memoryTip": "一句朗朗上口的 8~22 字秒记口诀",
  "visual": {
    "kind": "bar_model | balance | geometry | math_graph | physics_forces | physics_circuit | chem_equation | guitar_chords | flow_cards（选最直观的 1 种）",
    "caption": "图解标题（<=16字）"
  },
  "quickCheck": {
    "question": "出一道同类型但换了简单数字的小练手题，检验是否真懂了",
    "hint": "14 字以内小提示",
    "answer": "直接给出分步短算式和答案"
  }
}

各 visual 类型的精确字段要求（只选 1 种返回）：
1. bar_model: { "kind":"bar_model", "caption":"...", "bars":[{"label":"长","value":7,"display":"7 厘米","color":"blue","note":"比宽多2"},{"label":"宽","value":5,"display":"5 厘米","color":"orange"}], "footerNote":"合计 12 厘米" }
2. balance: { "kind":"balance", "caption":"...", "leftText":"2个苹果 + 3元", "rightText":"11元", "actionHint":"两边同时减掉 3 元", "resultText":"2个苹果 = 8元 → 1个 = 4元" }
3. geometry: { "kind":"geometry", "caption":"...", "shape":"rect 或 right_triangle", "aLabel":"长 = 7cm", "bLabel":"宽 = 5cm", "cLabel":"斜边(三角形必填)", "hLabel":"高(选填)", "highlightFormula":"面积 = 7 × 5 = 35 cm²" }
4. physics_forces: { "kind":"physics_forces", "caption":"木块受力分析图", "scene":"flat 或 incline 或 buoyancy", "objectLabel":"木块 m=2kg", "forces":[{"dir":"up","label":"支持力 N=20N","color":"green"},{"dir":"down","label":"重力 G=20N","color":"red"},{"dir":"right","label":"拉力 F=10N","color":"blue"},{"dir":"left","label":"摩擦力 f=4N","color":"orange"}], "summaryFormula":"水平合力 F合 = 10 − 4 = 6 N（向右）" }（dir 仅可取 up/down/left/right/up_right/down_left）
5. physics_circuit: { "kind":"physics_circuit", "caption":"串联电路示意图", "topology":"single 或 series 或 parallel", "voltageLabel":"电源 U=6V", "components":[{"name":"R₁","value":"10Ω","extra":"U₁=4V"},{"name":"R₂","value":"5Ω","extra":"U₂=2V"}], "summaryFormula":"串联 R总 = 10 + 5 = 15Ω，电流 I = 6 ÷ 15 = 0.4A" }
6. chem_equation: { "kind":"chem_equation", "caption":"人教版规范化学方程式", "reactants":[{"coef":"2","formula":"KMnO₄","name":"高锰酸钾"}], "condition":"△（加热）", "products":[{"coef":"","formula":"K₂MnO₄","name":"锰酸钾"},{"coef":"","formula":"MnO₂","name":"二氧化锰"},{"coef":"","formula":"O₂","name":"氧气","mark":"↑"}], "atomCheck":"原子守恒核对：左右各 2K、2Mn、8O ✅", "massRatioNote":"质量比：2×158(316) : 32 → 31.6g 对应 3.2g O₂" }
7. guitar_chords: { "kind":"guitar_chords", "caption":"...", "chords":[{"name":"C","tip":"食指2弦1品不动"},{"name":"Am","tip":"无名指移到3弦2品"}], "practiceTip":"慢速四拍一换，先保证每根弦都清晰响" }
8. math_graph: { "kind":"math_graph", "caption":"二次函数抛物线图解", "xRange":[-3,5], "yRange":[-5,5], "curves":[{"kind":"quadratic","label":"y = x² − 2x − 3","a":1,"b":-2,"c":-3,"color":"blue"}], "axisOfSymmetryX":1, "keyPoints":[{"x":1,"y":-4,"label":"顶点(1,-4)","color":"red"},{"x":-1,"y":0,"label":"(-1,0)","color":"green"},{"x":3,"y":0,"label":"(3,0)","color":"green"}], "highlightFormula":"y = (x − 1)² − 4，顶点(1,-4)，对称轴 x = 1" }（curves[].kind 仅可取 linear: y=ax+b / quadratic: y=ax²+bx+c / inverse: y=a/(x-b)+c / sin: y=a·sin(bx+c)+d / cos: y=a·cos(bx+c)+d / exp: y=a·b^(x-c)+d）
9. flow_cards: { "kind":"flow_cards", "caption":"...", "nodes":[{"badge":"已知","text":"...","tone":"blue"},{"badge":"关键","text":"...","tone":"orange"},{"badge":"结论","text":"...","tone":"green"}] }

铁律：
- steps 必须严格为 3~5 步，每一步都必须有具体算式/动作和通俗大白话解释，绝不敷衍；
- 算式里统一用人类易读符号（+、−、×、÷、=、²、Ω、△、↑、↓、H₂O），严禁输出 raw LaTeX（如 \frac、\times、$...$）！`;
}

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function formatChemFormula(input: unknown): string {
  return String(input ?? '')
    .trim()
    .replace(/([A-Za-z)])(\d+)/g, (_, prefix: string, digits: string) => {
      const sub = digits
        .split('')
        .map((d) => SUBSCRIPT_MAP[d] || d)
        .join('');
      return `${prefix}${sub}`;
    })
    .slice(0, 24);
}

function cleanMathText(input: unknown, maxLen: number): string {
  return String(input ?? '')
    .replace(/\\times/g, ' × ')
    .replace(/\\div/g, ' ÷ ')
    .replace(/\\cdot/g, ' × ')
    .replace(/\\pm/g, '±')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeVisual(raw: unknown): VisualDiagramSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const v = raw as Record<string, unknown>;
  const kind = String(v.kind || '');
  const caption = String(v.caption || '一眼看懂图解').slice(0, 32);

  if (kind === 'bar_model' && Array.isArray(v.bars) && v.bars.length >= 2) {
    const validColors = new Set(['blue', 'orange', 'green', 'purple', 'red']);
    const bars = v.bars
      .slice(0, 4)
      .map((item) => {
        const rec = (item || {}) as Record<string, unknown>;
        const num = Number(rec.value);
        return {
          label: String(rec.label || '数量').slice(0, 14),
          value: Number.isFinite(num) && num > 0 ? num : 1,
          display: String(rec.display || rec.value || '').slice(0, 22),
          color: (validColors.has(String(rec.color)) ? String(rec.color) : 'blue') as
            | 'blue'
            | 'orange'
            | 'green'
            | 'purple'
            | 'red',
          note: rec.note ? String(rec.note).slice(0, 24) : undefined,
        };
      });
    return {
      kind: 'bar_model',
      caption,
      bars,
      footerNote: v.footerNote ? String(v.footerNote).slice(0, 48) : undefined,
    };
  }

  if (kind === 'balance' && v.leftText && v.rightText) {
    return {
      kind: 'balance',
      caption,
      leftText: String(v.leftText).slice(0, 40),
      rightText: String(v.rightText).slice(0, 40),
      actionHint: String(v.actionHint || '两边做同样的操作，天平依然平衡').slice(0, 48),
      resultText: String(v.resultText || '').slice(0, 56),
    };
  }

  if (kind === 'geometry' && (v.shape === 'rect' || v.shape === 'right_triangle')) {
    return {
      kind: 'geometry',
      caption,
      shape: v.shape,
      aLabel: String(v.aLabel || 'a').slice(0, 24),
      bLabel: String(v.bLabel || 'b').slice(0, 24),
      cLabel: v.cLabel ? String(v.cLabel).slice(0, 24) : undefined,
      hLabel: v.hLabel ? String(v.hLabel).slice(0, 24) : undefined,
      highlightFormula: String(v.highlightFormula || '').slice(0, 48),
    };
  }

  if (kind === 'physics_forces' && Array.isArray(v.forces) && v.forces.length >= 1) {
    const validScenes = new Set(['flat', 'incline', 'buoyancy']);
    const validDirs = new Set(['up', 'down', 'left', 'right', 'up_right', 'down_left']);
    const validColors = new Set(['red', 'blue', 'green', 'orange', 'purple']);
    return {
      kind: 'physics_forces',
      caption,
      scene: (validScenes.has(String(v.scene)) ? String(v.scene) : 'flat') as 'flat' | 'incline' | 'buoyancy',
      objectLabel: String(v.objectLabel || '研究物体').slice(0, 18),
      forces: v.forces.slice(0, 5).map((f) => {
        const rec = (f || {}) as Record<string, unknown>;
        return {
          dir: (validDirs.has(String(rec.dir)) ? String(rec.dir) : 'down') as
            | 'up'
            | 'down'
            | 'left'
            | 'right'
            | 'up_right'
            | 'down_left',
          label: cleanMathText(rec.label || '力 F', 26),
          color: (validColors.has(String(rec.color)) ? String(rec.color) : 'blue') as
            | 'red'
            | 'blue'
            | 'green'
            | 'orange'
            | 'purple',
        };
      }),
      summaryFormula: cleanMathText(v.summaryFormula || '', 64),
    };
  }

  if (kind === 'physics_circuit' && Array.isArray(v.components) && v.components.length >= 1) {
    const validTopo = new Set(['single', 'series', 'parallel']);
    const topo = validTopo.has(String(v.topology))
      ? (String(v.topology) as 'single' | 'series' | 'parallel')
      : v.components.length === 1
        ? 'single'
        : 'series';
    return {
      kind: 'physics_circuit',
      caption,
      topology: topo,
      voltageLabel: cleanMathText(v.voltageLabel || '电源 U', 22),
      components: v.components.slice(0, 3).map((c, idx) => {
        const rec = (c || {}) as Record<string, unknown>;
        return {
          name: cleanMathText(rec.name || `R${idx + 1}`, 12),
          value: cleanMathText(rec.value || '', 16),
          extra: rec.extra ? cleanMathText(rec.extra, 18) : undefined,
        };
      }),
      summaryFormula: cleanMathText(v.summaryFormula || '', 68),
    };
  }

  if (
    kind === 'chem_equation' &&
    Array.isArray(v.reactants) &&
    v.reactants.length >= 1 &&
    Array.isArray(v.products) &&
    v.products.length >= 1
  ) {
    const mapTerm = (item: unknown) => {
      const rec = (item || {}) as Record<string, unknown>;
      const rawCoef = String(rec.coef ?? '').trim();
      const rawMark = String(rec.mark ?? '').trim();
      return {
        coef: rawCoef && rawCoef !== '1' ? rawCoef.slice(0, 4) : '',
        formula: formatChemFormula(rec.formula || ''),
        name: rec.name ? String(rec.name).trim().slice(0, 12) : undefined,
        mark: (rawMark === '↑' || rawMark === '↓' ? rawMark : '') as '↑' | '↓' | '',
      };
    };
    return {
      kind: 'chem_equation',
      caption,
      reactants: v.reactants.slice(0, 4).map((r) => {
        const t = mapTerm(r);
        return { coef: t.coef, formula: t.formula, name: t.name };
      }),
      condition: v.condition ? String(v.condition).trim().slice(0, 28) : '',
      products: v.products.slice(0, 4).map(mapTerm),
      atomCheck: cleanMathText(v.atomCheck || '左右两边原子种类与个数完全相等 ✅', 88),
      massRatioNote: v.massRatioNote ? cleanMathText(v.massRatioNote, 120) : undefined,
    };
  }

  if (kind === 'math_graph' && Array.isArray(v.curves) && v.curves.length >= 1) {
    const validKinds = new Set(['linear', 'quadratic', 'inverse', 'sin', 'cos', 'exp']);
    const validCurveColors = new Set(['blue', 'orange', 'green', 'purple', 'red']);
    const validPtColors = new Set(['red', 'blue', 'green', 'orange']);

    const parseRange = (rawRange: unknown, fallback: [number, number]): [number, number] => {
      if (!Array.isArray(rawRange) || rawRange.length < 2) return fallback;
      const lo = Number(rawRange[0]);
      const hi = Number(rawRange[1]);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) return fallback;
      const clampedLo = Math.max(-200, Math.min(200, lo));
      const clampedHi = Math.max(-200, Math.min(200, hi));
      if (clampedHi - clampedLo < 0.5) return fallback;
      return [clampedLo, clampedHi];
    };

    const xRange = parseRange(v.xRange, [-6, 6]);
    const yRange = parseRange(v.yRange, [-6, 6]);

    const curves: MathGraphCurve[] = v.curves
      .slice(0, 3)
      .map((item) => {
        const rec = (item || {}) as Record<string, unknown>;
        const cKind = validKinds.has(String(rec.kind))
          ? (String(rec.kind) as MathGraphCurve['kind'])
          : 'linear';
        const a = Number(rec.a);
        const b = rec.b !== undefined && rec.b !== null ? Number(rec.b) : undefined;
        const c = rec.c !== undefined && rec.c !== null ? Number(rec.c) : undefined;
        const d = rec.d !== undefined && rec.d !== null ? Number(rec.d) : undefined;
        return {
          kind: cKind,
          label: cleanMathText(rec.label || 'y = f(x)', 34),
          a: Number.isFinite(a) ? a : 1,
          b: b !== undefined && Number.isFinite(b) ? b : undefined,
          c: c !== undefined && Number.isFinite(c) ? c : undefined,
          d: d !== undefined && Number.isFinite(d) ? d : undefined,
          color: (validCurveColors.has(String(rec.color)) ? String(rec.color) : 'blue') as MathGraphCurve['color'],
        };
      });

    const keyPoints: MathGraphKeyPoint[] = Array.isArray(v.keyPoints)
      ? v.keyPoints
          .slice(0, 6)
          .map((pt) => {
            const rec = (pt || {}) as Record<string, unknown>;
            const px = Number(rec.x);
            const py = Number(rec.y);
            if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
            return {
              x: px,
              y: py,
              label: cleanMathText(rec.label || `(${px},${py})`, 22),
              color: (validPtColors.has(String(rec.color)) ? String(rec.color) : 'red') as MathGraphKeyPoint['color'],
            };
          })
          .filter((item): item is MathGraphKeyPoint => item !== null)
      : [];

    const symRaw = v.axisOfSymmetryX !== undefined && v.axisOfSymmetryX !== null ? Number(v.axisOfSymmetryX) : NaN;
    const axisOfSymmetryX =
      Number.isFinite(symRaw) && symRaw >= xRange[0] && symRaw <= xRange[1] ? symRaw : undefined;

    return {
      kind: 'math_graph',
      caption,
      xRange,
      yRange,
      curves,
      keyPoints: keyPoints.length > 0 ? keyPoints : undefined,
      axisOfSymmetryX,
      highlightFormula: cleanMathText(v.highlightFormula || curves[0]?.label || '', 72),
    };
  }

  if (kind === 'guitar_chords' && Array.isArray(v.chords) && v.chords.length >= 1) {
    return {
      kind: 'guitar_chords',
      caption,
      chords: v.chords.slice(0, 4).map((c) => {
        const rec = (c || {}) as Record<string, unknown>;
        return {
          name: String(rec.name || 'C').trim().slice(0, 12),
          tip: rec.tip ? String(rec.tip).slice(0, 32) : undefined,
        };
      }),
      practiceTip: v.practiceTip ? String(v.practiceTip).slice(0, 64) : undefined,
    };
  }

  if (kind === 'flow_cards' && Array.isArray(v.nodes) && v.nodes.length >= 2) {
    const validTones = new Set(['blue', 'orange', 'green', 'purple']);
    return {
      kind: 'flow_cards',
      caption,
      nodes: v.nodes.slice(0, 4).map((n, idx) => {
        const rec = (n || {}) as Record<string, unknown>;
        return {
          badge: String(rec.badge || `第${idx + 1}环`).slice(0, 10),
          text: String(rec.text || '').slice(0, 54),
          tone: (validTones.has(String(rec.tone)) ? String(rec.tone) : 'blue') as
            | 'blue'
            | 'orange'
            | 'green'
            | 'purple',
        };
      }),
    };
  }

  return undefined;
}

function buildFallbackTutorGuide(parsed: {
  problemStatement: string;
  keyInsight: string;
  finalAnswer: string;
  memoryTip: string;
}): TutorGuide {
  return {
    givenItems: [{ label: '题目', value: parsed.problemStatement.slice(0, 48) }],
    targetGoal: '根据已知条件分步算出最终结果',
    metaphor: parsed.keyInsight || '把复杂问题拆成一步步小算术，每一步都只算一个量。',
    steps: [
      {
        stepNo: 1,
        title: '抓住核心思路',
        formula: parsed.keyInsight || '先找已知条件之间的关系',
        plainExplain: '先把题目里告诉我们的数字和要求找出来，别急着乱算。',
      },
      {
        stepNo: 2,
        title: '得出最终结果',
        formula: parsed.finalAnswer,
        plainExplain: parsed.memoryTip || '顺着关键关系算完后，记得带单位并再检查一遍。',
      },
    ],
    verifyCheck: `请把结果「${parsed.finalAnswer}」代回原题再核对一遍，确认完全吻合。`,
    commonPitfall: '做题时别漏看单位和题目里隐藏的倍数/一半关系。',
  };
}

export const onRequestGet = async (context: { request: Request; env: Env }): Promise<Response> => {
  const url = new URL(context.request.url);
  const id = url.searchParams.get('id')?.trim();
  const recent = url.searchParams.get('recent');

  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 database binding unavailable' }, 503);
  }

  try {
    if (id) {
      const row = await context.env.DB.prepare(
        'SELECT id, mode, subject, title, board_style, lesson_json, creator_name, views, created_at FROM board_lessons WHERE id = ?'
      )
        .bind(id)
        .first<BoardLessonRow>();
      if (!row) {
        return jsonResponse({ ok: false, error: '未找到该讲题记录，可能链接有误' }, 404);
      }
      await context.env.DB.prepare('UPDATE board_lessons SET views = views + 1 WHERE id = ?').bind(id).run();
      const parsed = JSON.parse(row.lesson_json) as BoardLesson;

      return jsonResponse({
        ok: true,
        shareUrl: `https://app.031988.xyz/lesson/${row.id}`,
        lesson: {
          ...parsed,
          id: row.id,
          views: (row.views || 0) + 1,
          createdAt: row.created_at,
        },
      });
    }

    if (recent) {
      const res = await context.env.DB.prepare(
        'SELECT id, mode, subject, title, board_style, creator_name, views, created_at FROM board_lessons ORDER BY created_at DESC LIMIT 12'
      ).all<BoardLessonRow>();
      return jsonResponse({ ok: true, items: res.results || [] });
    }

    return jsonResponse({ ok: true, service: 'fretglow-clear-tutor-v3.2' });
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '查询云端讲题失败' }, 500);
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  if (context.env.DB) {
    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号后再生成 AI 白板讲题' }, 401, context.request);
    }
  }
  if (!checkLimit(context.request, 12)) {
    return jsonResponse({ ok: false, error: '提问太频繁啦，请稍等一分钟再试' }, 429, context.request);
  }

  try {
    const body = (await context.request.json().catch(() => ({}))) as {
      mode?: BoardMode;
      promptText?: string;
      imageBase64?: string;
      mimeType?: string;
      preferredStyle?: BoardStyle;
      creatorName?: string;
      simpler?: boolean;
      followUp?: FollowUpPayload;
    };

    const mode: BoardMode = body.mode === 'guitar' ? 'guitar' : 'stem';
    const promptText = (body.promptText || '').trim().slice(0, 1200);
    const simpler = Boolean(body.simpler);
    const creatorName = (body.creatorName || '佳茵琴友').trim().slice(0, 24);
    const followUpQuestion = (body.followUp?.question || '').trim().slice(0, 240);

    let cleanBase64 = '';
    let mimeType = body.mimeType || 'image/jpeg';
    if (typeof body.imageBase64 === 'string' && body.imageBase64.length > 0) {
      const m = body.imageBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (m) {
        mimeType = m[1];
        cleanBase64 = m[2];
      } else {
        cleanBase64 = body.imageBase64;
      }
    }

    if (!promptText && !cleanBase64) {
      return jsonResponse({ ok: false, error: '请拍照上传题目，或直接输入问题' }, 400);
    }
    if (cleanBase64 && cleanBase64.length > 5_000_000) {
      return jsonResponse({ ok: false, error: '图片体积过大，请重新拍摄或裁剪' }, 413);
    }

    let userPrompt: string;
    if (followUpQuestion) {
      const prevProblem = String(body.followUp?.previousProblem || promptText || '').slice(0, 600);
      const prevAnswer = String(body.followUp?.previousAnswer || '').slice(0, 200);
      const prevStepsText = Array.isArray(body.followUp?.previousSteps)
        ? body.followUp!.previousSteps
            .slice(0, 6)
            .map((s, idx) => `第${s.stepNo || idx + 1}步【${s.title}】：${s.formula}（${s.plainExplain}）`)
            .join('\n')
        : '';
      userPrompt = `【定向追问与复核修订模式】
原题题干：${prevProblem}
上一版最终答案：${prevAnswer}
上一版分步板书：
${prevStepsText || '（无）'}

学生/家长当前的追问或修改要求：「${followUpQuestion}」

请严格按以下要求重新编写完整 v3 分步白板 JSON：
1. 先独立复核上一版有没有计算错误、符号漏写、概念不准或跳步；如果发现有误，请在 metaphor 或对应步骤里坦诚点出并彻底纠正！
2. 直接针对用户的追问「${followUpQuestion}」重讲：若用户要求细讲某一步，就把该步拆成更细的过渡小步骤；若要求换方程法或纯小学算术法，就彻底改用该方法重新讲透；若要求复核答案，就给出严谨的交叉验算！
3. 依然保留完整原题题干、直观图解（函数题优先用 math_graph）与 3~5 步大白话板书，严禁输出 raw LaTeX！`;
    } else {
      userPrompt = cleanBase64
        ? `请仔细看清图片里的题目或吉他问题，${promptText ? `结合补充说明「${promptText}」，` : ''}严格验算每一步后，输出让小学生和家长一眼看懂的完整分步白板 JSON。`
        : `请严格验算以下问题，并输出让小学生和家长一眼看懂的完整分步白板 JSON：\n\n${promptText}`;
    }

    const aiRes = await runStructuredJsonCompletion(context.env, {
      systemInstruction: buildTutorSystemPrompt(mode, simpler),
      prompt: userPrompt,
      cleanBase64: cleanBase64 || undefined,
      mimeType: cleanBase64 ? mimeType : undefined,
    });

    if (!aiRes.ok) {
      return jsonResponse({ ok: false, error: `AI 名师引擎暂时繁忙（${aiRes.error}），请重试` }, 502);
    }

    let parsed: AiTutorPayload;
    try {
      parsed = JSON.parse(aiRes.rawJson) as AiTutorPayload;
    } catch {
      const m = aiRes.rawJson.match(/\{[\s\S]*\}/);
      if (!m) {
        return jsonResponse({ ok: false, error: 'AI 返回的讲解格式异常，请点重试' }, 502);
      }
      parsed = JSON.parse(m[0]) as AiTutorPayload;
    }

    const title = String(parsed.title || '名师分步精讲').slice(0, 36);
    const subject = String(parsed.subject || (mode === 'guitar' ? '吉他技巧' : '数学')).slice(0, 20);
    const problemStatement = String(parsed.problemStatement || promptText || '题目精讲').slice(0, 500);
    const keyInsight = String(parsed.keyInsight || '先抓已知条件，再一步步拆解计算。').slice(0, 120);
    const finalAnswer = String(parsed.finalAnswer || '详见上方分步推导结论').slice(0, 200);
    const memoryTip = String(parsed.memoryTip || '先理清条件再列式，算完代回验算最稳！').slice(0, 120);

    const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
    const cleanSteps: TutorStepItem[] = rawSteps
      .slice(0, 6)
      .map((s, idx) => ({
        stepNo: idx + 1,
        title: cleanMathText(s?.title || `第 ${idx + 1} 步`, 36),
        formula: cleanMathText(s?.formula || '', 120),
        plainExplain: cleanMathText(s?.plainExplain || '', 180),
        why: s?.why ? cleanMathText(s.why, 100) : undefined,
      }))
      .filter((s) => s.formula || s.plainExplain);

    const givenItems = Array.isArray(parsed.givenItems)
      ? parsed.givenItems
          .slice(0, 6)
          .map((g) => ({
            label: String(g?.label || '已知').slice(0, 14),
            value: String(g?.value || '').slice(0, 40),
          }))
          .filter((g) => g.value)
      : [];

    const tutorGuide: TutorGuide =
      cleanSteps.length >= 2
        ? {
            givenItems:
              givenItems.length > 0 ? givenItems : [{ label: '题目条件', value: problemStatement.slice(0, 48) }],
            targetGoal: String(parsed.targetGoal || '求出题目要求的最终结果').slice(0, 80),
            metaphor: String(parsed.metaphor || keyInsight).slice(0, 140),
            steps: cleanSteps,
            verifyCheck: String(parsed.verifyCheck || `将「${finalAnswer}」代回原题核对，完全吻合！`).slice(0, 160),
            commonPitfall: String(parsed.commonPitfall || '审题时注意单位统一，不要漏掉隐藏倍数或条件。').slice(0, 140),
            visual: sanitizeVisual(parsed.visual),
          }
        : buildFallbackTutorGuide({ problemStatement, keyInsight, finalAnswer, memoryTip });

    const id = `bl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();

    const lesson: BoardLesson = {
      id,
      version: 3,
      mode,
      subject,
      title,
      recommendedStyle: 'whiteboard',
      problemStatement,
      keyInsight,
      finalAnswer,
      memoryTip,
      tutorGuide,
      simplerVersion: simpler,
      followUpNote: followUpQuestion || undefined,
      quickCheck:
        parsed.quickCheck && parsed.quickCheck.question && parsed.quickCheck.answer
          ? {
              question: String(parsed.quickCheck.question).slice(0, 180),
              hint: String(parsed.quickCheck.hint || '照着上面第 1 步的方法试试').slice(0, 80),
              answer: String(parsed.quickCheck.answer).slice(0, 180),
            }
          : undefined,
      createdAt,
      views: 1,
    };

    if (context.env.DB) {
      await context.env.DB.prepare(
        `INSERT INTO board_lessons (id, mode, subject, title, prompt_text, board_style, lesson_json, creator_name, views, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
        .bind(
          id,
          lesson.mode,
          lesson.subject,
          lesson.title,
          promptText || problemStatement.slice(0, 200),
          lesson.recommendedStyle,
          JSON.stringify(lesson),
          creatorName,
          createdAt
        )
        .run();
    }

    return jsonResponse({
      ok: true,
      id,
      usedBespokeHtml: false,
      provider: aiRes.provider,
      model: aiRes.model,
      shareUrl: `https://app.031988.xyz/lesson/${id}`,
      lesson,
    }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: 'AI 讲题暂时繁忙，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
