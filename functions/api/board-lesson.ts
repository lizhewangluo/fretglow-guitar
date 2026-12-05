import { runStructuredJsonCompletion, type AiEnv } from '../../server/aiClient';
import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import type { BoardLesson, BoardMode, BoardStyle } from '../../src/types/boardLesson';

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

const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkLimit(request: Request, maxPerMin = 10): boolean {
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

function buildSystemPrompt(mode: BoardMode, preferredStyle?: BoardStyle): string {
  const modeFocus =
    mode === 'guitar'
      ? `你是「佳茵乐器 · 指板光」金牌吉他教研导师。擅长用清晰板书讲解吉他六线谱、和弦按法与转换、变调夹转调、节奏扫弦、分解和弦、CAGED 与乐理考级题。
diagram.kind 优先选择 "guitar-fretboard"（讲和弦/指板音阶/按法）或 "guitar-rhythm"（讲扫弦/分解节奏型/拍子）。`
      : `你是中小学与高中金牌数理化名师，风格参考 edulab 互动板书微课：审题先圈画条件，再逐步写出严谨推导，严禁算错数！
先在脑中完成全部验算，确保答案、方程根、单位、化学配平 100% 精确，再输出 JSON。
diagram.kind 选择规则：
- 小学应用题/行程问题/和差倍/分数比例 -> 优先 "math-bar"（线段图/条形图）
- 几何/三角形/勾股/圆/立体投影/受力分析 -> 优先 "math-geometry"（2D 坐标点 0..100 与连线，支持虚线辅助线 dashed:true）
- 化学方程式/氧化还原/离子反应 -> 优先 "chem-equation"（失电子蓝、得电子红）`;

  return `${modeFocus}

你必须严格返回单个合法 JSON 对象（不要 markdown 代码块、不要多余说明文字），数据结构如下：
{
  "mode": "${mode}",
  "subject": "科目短名（如 小学数学 / 初中几何 / 高中物理 / 化学 / 吉他和弦 / 吉他节奏）",
  "title": "精炼标题（<=18字）",
  "recommendedStyle": "${preferredStyle || (mode === 'guitar' ? 'chalk' : 'notebook')}", // 可选 chalk | notebook | whiteboard | lab
  "problemStatement": "整理后的完整原题题干",
  "keyClues": ["关键条件1", "关键条件2", "关键条件3"],
  "diagram": { ... }, // 根据 kind 按下方格式严格填写
  "steps": [
    {
      "id": "s1",
      "badge": "第 1 步 · 审题圈画",
      "heading": "步骤小标题（<=12字）",
      "boardLines": [
        { "text": "中文说明", "latex": "可选标准LaTeX如 \\\\frac{1}{2}x = 6", "tone": "default|accent|cyan|amber|green" }
      ],
      "spokenZh": "纯口语中文旁白（35-65字）。铁律：严禁出现任何数学符号如 √ ² × ÷ = / ∠，必须全部写成能直接念出来的中文，例如：根号三、x 的平方、乘以、等于、角 A B C！",
      "durationSec": 7,
      "revealLevel": 1, // 从 0 递增到 4，用于逐步揭示画板图形
      "callout": "可选简短红字/亮色批注（<=14字）"
    }
  ],
  "finalAnswer": "最终标准答案（简明清晰）",
  "memoryTip": "一句话记忆口诀或防错提醒",
  "quickCheck": {
    "question": "一道紧扣本题的举一反三小提问（先猜再掀纸片）",
    "hint": "15字以内提示",
    "answer": "准确答案与一句话解释"
  }
}

diagram 各种 kind 的精确字段：
1) "guitar-fretboard": { "kind": "guitar-fretboard", "title": "图题", "baseFret": 1, "dots": [{ "stringIdx": 2, "fret": 1, "finger": "1", "note": "C", "tone": "accent", "revealAt": 1 }], "caption": "说明" }
   (stringIdx: 1=最细1弦高音E .. 6=最粗6弦低音E; fret: 0=空弦, 1..5=品位)
2) "guitar-rhythm": { "kind": "guitar-rhythm", "title": "节奏型", "timeSig": "4/4", "chords": ["C","G","Am","Em"], "beats": [{ "label": "1", "action": "D", "detail": "全扫", "accent": true, "revealAt": 1 }], "caption": "说明" }
   (action: "D"=下扫, "U"=上扫, "P"=拨弦, "X"=切音, "-"=延音)
3) "math-geometry": { "kind": "math-geometry", "title": "几何示意图", "points": [{ "id": "A", "x": 20, "y": 80, "label": "A", "revealAt": 0 }], "segments": [{ "from": "A", "to": "B", "dashed": false, "tone": "default", "label": "6cm", "revealAt": 0 }], "rightAngleAt": "B", "caption": "说明" }
   (坐标 x,y 均在 12..88 内，注意 y 向下增大，确保图形舒展不重叠！辅助线设 dashed:true, tone:"amber", revealAt:2)
4) "math-bar": { "kind": "math-bar", "title": "线段图/数量关系", "totalLabel": "总路程 240 km", "rows": [{ "rowLabel": "甲车", "bars": [{ "label": "3小时", "valueLabel": "60×3", "units": 6, "tone": "cyan", "revealAt": 1 }] }], "caption": "说明" }
5) "chem-equation": { "kind": "chem-equation", "title": "电子转移双线桥", "bridge": { "reactantText": "Cu + 2H₂SO₄(浓)", "productText": "CuSO₄ + SO₂↑ + 2H₂O", "equationLatex": "Cu + 2H_2SO_4(\\\\text{浓}) \\\\xrightarrow{\\\\Delta} CuSO_4 + SO_2\\\\uparrow + 2H_2O", "lossLabel": "失 2e⁻，化合价升高 0 → +2（被氧化）", "gainLabel": "得 2e⁻，化合价降低 +6 → +4（被还原）", "note": "电子得失守恒" }, "caption": "说明" }

steps 数量控制在 4 到 5 步，第 1 步必须是审题/拆解条件（revealLevel:0 或 1），最后一步写出结论与检验（revealLevel:4）。`;
}

function sanitizeLesson(raw: Partial<BoardLesson>, mode: BoardMode, fallbackPrompt: string, preferredStyle?: BoardStyle): BoardLesson {
  const validStyles: BoardStyle[] = ['chalk', 'notebook', 'whiteboard', 'lab'];
  const style: BoardStyle =
    preferredStyle && validStyles.includes(preferredStyle)
      ? preferredStyle
      : raw.recommendedStyle && validStyles.includes(raw.recommendedStyle)
        ? raw.recommendedStyle
        : mode === 'guitar'
          ? 'chalk'
          : 'notebook';

  const steps = Array.isArray(raw.steps) && raw.steps.length > 0
    ? raw.steps.slice(0, 7).map((st, idx) => ({
        id: st.id || `s${idx + 1}`,
        badge: (st.badge || `第 ${idx + 1} 步`).slice(0, 32),
        heading: (st.heading || `步骤 ${idx + 1}`).slice(0, 40),
        boardLines: Array.isArray(st.boardLines) && st.boardLines.length > 0
          ? st.boardLines.slice(0, 5).map((ln) => ({
              text: String(ln?.text || '').slice(0, 140),
              latex: typeof ln?.latex === 'string' && ln.latex.trim() ? ln.latex.trim().slice(0, 180) : undefined,
              tone: ln?.tone || 'default',
            }))
          : [{ text: String(st.spokenZh || '跟着板书一步步看推导。').slice(0, 120), tone: 'default' as const }],
        spokenZh: String(st.spokenZh || st.heading || '下面看这一步推导。').slice(0, 220),
        durationSec: Math.max(4, Math.min(18, Math.round(Number(st.durationSec) || 7))),
        revealLevel: Math.max(0, Math.min(4, Math.round(Number(st.revealLevel ?? idx)))),
        callout: typeof st.callout === 'string' && st.callout.trim() ? st.callout.trim().slice(0, 40) : undefined,
      }))
    : [
        {
          id: 's1',
          badge: '第 1 步 · 核心思路',
          heading: '拆解题干条件',
          boardLines: [{ text: fallbackPrompt.slice(0, 100) || '观察题目条件并建立关系。', tone: 'accent' as const }],
          spokenZh: '我们先仔细读题，把题目里给出的关键条件一一标出来。',
          durationSec: 6,
          revealLevel: 1,
        },
      ];

  const defaultDiagram: BoardLesson['diagram'] =
    mode === 'guitar'
      ? {
          kind: 'guitar-fretboard',
          title: '标准指板参考',
          baseFret: 1,
          dots: [
            { stringIdx: 2, fret: 1, finger: '1', note: 'C', tone: 'accent', revealAt: 0 },
            { stringIdx: 4, fret: 2, finger: '2', note: 'E', tone: 'cyan', revealAt: 1 },
            { stringIdx: 5, fret: 3, finger: '3', note: 'C', tone: 'amber', revealAt: 2 },
          ],
          caption: 'C 大三和弦核心指型',
        }
      : {
          kind: 'math-bar',
          title: '条件关系示意图',
          rows: [
            {
              rowLabel: '已知量',
              bars: [
                { label: '条件 A', valueLabel: '已知', units: 5, tone: 'cyan', revealAt: 0 },
                { label: '待求量', valueLabel: '?', units: 4, tone: 'amber', revealAt: 2 },
              ],
            },
          ],
          caption: '按步骤对比已知与未知关系',
        };

  return {
    mode,
    subject: String(raw.subject || (mode === 'guitar' ? '吉他乐理' : '数学')).slice(0, 24),
    title: String(raw.title || 'AI 动态板书精讲').slice(0, 40),
    recommendedStyle: style,
    problemStatement: String(raw.problemStatement || fallbackPrompt || '题目精讲').slice(0, 500),
    keyClues: Array.isArray(raw.keyClues) ? raw.keyClues.slice(0, 5).map((x) => String(x).slice(0, 60)) : [],
    diagram: raw.diagram && typeof raw.diagram === 'object' && 'kind' in raw.diagram ? raw.diagram : defaultDiagram,
    steps,
    finalAnswer: String(raw.finalAnswer || '请按板书最后一步核对结论').slice(0, 200),
    memoryTip: String(raw.memoryTip || '先抓关键条件，再分步落笔，准确率最高。').slice(0, 140),
    quickCheck:
      raw.quickCheck && raw.quickCheck.question && raw.quickCheck.answer
        ? {
            question: String(raw.quickCheck.question).slice(0, 160),
            hint: String(raw.quickCheck.hint || '回顾第 2 步关系').slice(0, 80),
            answer: String(raw.quickCheck.answer).slice(0, 160),
          }
        : undefined,
  };
}

export const onRequestGet = async (context: { request: Request; env: Env }): Promise<Response> => {
  const url = new URL(context.request.url);
  const id = (url.searchParams.get('id') || '').trim();
  const recent = url.searchParams.get('recent');

  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503);
  }

  try {
    if (id) {
      const row = await context.env.DB.prepare('SELECT * FROM board_lessons WHERE id = ?')
        .bind(id)
        .first<BoardLessonRow>();
      if (!row) return jsonResponse({ ok: false, error: '未找到该条讲解微课' }, 404);
      await context.env.DB.prepare('UPDATE board_lessons SET views = views + 1 WHERE id = ?').bind(id).run();
      let lesson: BoardLesson | null = null;
      try {
        lesson = JSON.parse(row.lesson_json) as BoardLesson;
      } catch {
        return jsonResponse({ ok: false, error: '微课数据损坏' }, 500);
      }
      return jsonResponse({
        ok: true,
        id: row.id,
        lesson: { ...lesson, id: row.id, createdAt: row.created_at, views: (row.views || 0) + 1 },
        shareUrl: `https://app.031988.xyz/lesson/${row.id}`,
      });
    }

    if (recent === '1') {
      const res = await context.env.DB.prepare(
        'SELECT id, mode, subject, title, board_style, creator_name, views, created_at FROM board_lessons ORDER BY created_at DESC LIMIT 12'
      ).all<Omit<BoardLessonRow, 'prompt_text' | 'lesson_json'>>();
      return jsonResponse({ ok: true, items: res.results || [] });
    }

    return jsonResponse({ ok: false, error: '请提供 id 或 recent=1 参数' }, 400);
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '读取板书微课失败' }, 500);
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  if (!checkLimit(context.request, 10)) {
    return jsonResponse({ ok: false, error: '生成过于频繁，请 1 分钟后再试' }, 429);
  }

  try {
    const body = (await context.request.json()) as {
      mode?: BoardMode;
      promptText?: string;
      imageBase64?: string;
      mimeType?: string;
      preferredStyle?: BoardStyle;
      creatorName?: string;
    };

    const mode: BoardMode = body.mode === 'guitar' ? 'guitar' : 'stem';
    const promptText = (body.promptText || '').trim().slice(0, 1200);
    const rawImg = (body.imageBase64 || '').trim();
    const cleanBase64 = rawImg.includes(',') ? rawImg.split(',')[1] : rawImg;
    const mimeType = body.mimeType || 'image/jpeg';
    const preferredStyle = body.preferredStyle;
    const creatorName = (body.creatorName || '佳茵琴友').trim().slice(0, 40);

    if (!promptText && !cleanBase64) {
      return jsonResponse({ ok: false, error: '请拍照上传题目图片，或输入文字题干' }, 400);
    }
    if (cleanBase64 && cleanBase64.length > 5_000_000) {
      return jsonResponse({ ok: false, error: '图片体积过大，请重新拍摄或裁剪' }, 413);
    }

    const userPrompt = cleanBase64
      ? `请先精准识别图片中的题目或乐谱内容，${promptText ? `结合用户补充说明：「${promptText}」，` : ''}完成严谨验算后，输出一份适合动态板书动画视频播放的 BoardLesson JSON。`
      : `请为以下题目生成一份严谨验算、声画同步的动态板书讲解 BoardLesson JSON：\n\n${promptText}`;

    const aiRes = await runStructuredJsonCompletion(context.env, {
      systemInstruction: buildSystemPrompt(mode, preferredStyle),
      prompt: userPrompt,
      cleanBase64: cleanBase64 || undefined,
      mimeType: cleanBase64 ? mimeType : undefined,
    });

    if (!aiRes.ok) {
      return jsonResponse({ ok: false, error: `AI 讲题引擎暂时繁忙（${aiRes.error}），请重试` }, 502);
    }

    let parsed: Partial<BoardLesson>;
    try {
      parsed = JSON.parse(aiRes.rawJson) as Partial<BoardLesson>;
    } catch {
      const m = aiRes.rawJson.match(/\{[\s\S]*\}/);
      if (!m) {
        return jsonResponse({ ok: false, error: 'AI 返回的板书结构解析失败，请再试一次' }, 502);
      }
      parsed = JSON.parse(m[0]) as Partial<BoardLesson>;
    }

    const lesson = sanitizeLesson(parsed, mode, promptText, preferredStyle);
    const id = `bl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();
    lesson.id = id;
    lesson.createdAt = createdAt;
    lesson.views = 1;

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
          promptText || lesson.problemStatement.slice(0, 200),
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
      provider: aiRes.provider,
      model: aiRes.model,
      shareUrl: `https://app.031988.xyz/lesson/${id}`,
      lesson,
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '生成板书微课失败，请稍后重试' }, 500);
  }
};

export const onRequestOptions = async (): Promise<Response> => optionsResponse();
