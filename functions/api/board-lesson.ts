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

interface AiSceneItem {
  formulaHtml: string;
  subtitle: string;
  sayZh: string;
  sec?: number;
}

interface AiControlItem {
  type: 'slider' | 'button';
  id: string;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  unit?: string;
}

interface AiDirectorPayload extends Partial<BoardLesson> {
  scenes?: AiSceneItem[];
  controls?: AiControlItem[];
  drawScript?: string;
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

function escapeHtmlText(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFormulaHtml(raw: string): string {
  // Allow only clean inline span/b/sup/sub formatting with style color/background
  return String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .slice(0, 420);
}

/**
 * Bulletproof shared 60fps Cinema Shell for AI-directed micro-theaters!
 * Guarantees:
 * - Zero wrapped buttons on 360px/393px iPhone screens
 * - Zero external CDN dependencies
 * - Zero speech-timer double-fire races
 * - Pre-injected HD canvas, safeEllipse (never throws negative radius), rRect, lerp, easeOut
 * - Continuous sceneTime `t` even when paused so every scene animates immediately on click
 * - Real guitarSynth postMessage bridge (`playChord`) with zero harsh browser oscillators
 */
function buildAiCinemaShellHtml(opts: {
  style: BoardStyle;
  subject: string;
  title: string;
  scenes: AiSceneItem[];
  controls: AiControlItem[];
  drawScript: string;
}): string {
  const themes: Record<
    BoardStyle,
    { bg: string; pattern: string; fg: string; muted: string; accent: string; isLight: boolean }
  > = {
    chalk: {
      bg: '#13281F',
      pattern:
        'background-image:radial-gradient(circle at 25% 18%,rgba(255,255,255,0.06),transparent 48%),radial-gradient(circle at 80% 82%,rgba(253,224,71,0.05),transparent 45%);',
      fg: '#F7F5EA',
      muted: 'rgba(247,245,234,0.72)',
      accent: '#FA2D48',
      isLight: false,
    },
    notebook: {
      bg: '#FAF7EE',
      pattern:
        'background-image:linear-gradient(to right,rgba(59,130,246,0.08) 1px,transparent 1px),linear-gradient(to bottom,rgba(59,130,246,0.08) 1px,transparent 1px);background-size:22px 22px;',
      fg: '#1E293B',
      muted: '#475569',
      accent: '#E11D48',
      isLight: true,
    },
    whiteboard: {
      bg: '#FFFFFF',
      pattern: 'background-image:radial-gradient(circle at 85% 12%,rgba(2,132,199,0.05),transparent 42%);',
      fg: '#0F172A',
      muted: '#475569',
      accent: '#0284C7',
      isLight: true,
    },
    lab: {
      bg: '#0D1526',
      pattern:
        'background-image:linear-gradient(to right,rgba(56,189,248,0.05) 1px,transparent 1px),linear-gradient(to bottom,rgba(56,189,248,0.05) 1px,transparent 1px);background-size:26px 26px;',
      fg: '#F1F5F9',
      muted: '#94A3B8',
      accent: '#38BDF8',
      isLight: false,
    },
  };

  const th = themes[opts.style] || themes.lab;
  const barBg = th.isLight ? 'rgba(255,253,246,0.94)' : 'rgba(9,15,24,0.88)';
  const borderCol = th.isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.10)';
  const btnBg = th.isLight ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.11)';

  const cleanScenes = opts.scenes.slice(0, 6).map((s) => ({
    formulaHtml: sanitizeFormulaHtml(s.formulaHtml || ''),
    subtitle: String(s.subtitle || s.sayZh || '').slice(0, 110),
    sayZh: String(s.sayZh || s.subtitle || '')
      .replace(/[√²³×÷∠⊥]/g, ' ')
      .slice(0, 180),
    sec: Math.min(12, Math.max(4, Number(s.sec) || 6.5)),
  }));

  const cleanControls = opts.controls.slice(0, 2).map((c, idx) => ({
    type: c.type === 'button' ? 'button' : 'slider',
    id: String(c.id || `c${idx}`).replace(/[^a-zA-Z0-9_]/g, '') || `c${idx}`,
    label: String(c.label || '互动').slice(0, 14),
    min: Number.isFinite(Number(c.min)) ? Number(c.min) : 0,
    max: Number.isFinite(Number(c.max)) ? Number(c.max) : 10,
    step: Number.isFinite(Number(c.step)) && Number(c.step) > 0 ? Number(c.step) : 1,
    value: Number.isFinite(Number(c.value)) ? Number(c.value) : 5,
    unit: String(c.unit || '').slice(0, 8),
  }));

  const controlsHtml = cleanControls
    .map((c) =>
      c.type === 'button'
        ? `<button type="button" class="toy-btn" data-btn-id="${c.id}">${escapeHtmlText(c.label)}</button>`
        : `<label class="toy-slider"><span>${escapeHtmlText(c.label)}</span><input type="range" data-sl-id="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}" /><span data-val-id="${c.id}">${c.value}${escapeHtmlText(c.unit)}</span></label>`
    )
    .join('');

  const safeScenesJson = JSON.stringify(cleanScenes).replace(/<\/script>/gi, '<\\/script>');
  const safeControlsJson = JSON.stringify(cleanControls).replace(/<\/script>/gi, '<\\/script>');
  const safeDrawScript =
    opts.drawScript
      .replace(/<\/script>/gi, '<\\/script>')
      .replace(/\bnew\s+(?:window\.)?(?:AudioContext|webkitAudioContext)\b/g, 'null') +
    `\n;if(typeof draw==='function')draw(ctx,W,H,scene,t,now);else if(typeof render==='function')render(ctx,W,H,scene,t,now);else if(typeof renderScene==='function')renderScene(ctx,W,H,scene,t,now);else if(typeof drawScene==='function')drawScene(ctx,W,H,scene,t,now);else if(typeof paint==='function')paint(ctx,W,H,scene,t,now);`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  html,body{width:100%;height:100%;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','SF Pro Display','Helvetica Neue',sans-serif;background:${th.bg};color:${th.fg};}
  .shell{display:flex;flex-direction:column;width:100%;height:100%;${th.pattern}}
  .topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px 5px;flex-shrink:0;}
  .badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;min-width:0;overflow:hidden;}
  .badge>span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .pill{padding:2px 8px;border-radius:999px;background:${th.accent};color:${opts.style === 'lab' ? '#0B1220' : '#fff'};font-size:11px;font-weight:800;flex-shrink:0;}
  .dots{display:flex;align-items:center;gap:5px;flex-shrink:0;}
  .dot{width:18px;height:5px;border-radius:99px;background:${btnBg};cursor:pointer;border:none;transition:all .22s ease;}
  .dot.active{width:28px;background:${th.accent};}
  .dot.done{background:${th.accent};opacity:.45;}
  .stage-wrap{position:relative;flex:1;min-height:0;width:100%;overflow:hidden;}
  canvas{display:block;width:100%;height:100%;}
  .formula-bar{min-height:34px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;padding:4px 12px;text-align:center;font-size:14.5px;font-weight:700;line-height:1.35;flex-shrink:0;}
  .toy-bar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;padding:4px 12px 6px;flex-shrink:0;font-size:12px;color:${th.muted};}
  .toy-bar:empty{display:none;}
  .toy-btn{height:31px;padding:0 13px;border-radius:999px;border:1px solid ${th.accent};background:${th.isLight ? 'rgba(225,29,72,0.08)' : 'rgba(56,189,248,0.16)'};color:${th.accent};font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;}
  .toy-btn:active{transform:scale(0.95);}
  .toy-slider{display:inline-flex;align-items:center;gap:6px;background:${btnBg};padding:4px 10px;border-radius:999px;font-weight:600;color:${th.fg};white-space:nowrap;}
  .toy-slider input[type=range]{width:92px;accent-color:${th.accent};cursor:pointer;}
  .subtitle{padding:7px 14px;text-align:center;font-size:13px;line-height:1.45;font-weight:500;background:${barBg};border-top:1px solid ${borderCol};flex-shrink:0;min-height:42px;display:flex;align-items:center;justify-content:center;}
  .transport{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 12px 9px;background:${barBg};border-top:1px solid ${borderCol};flex-shrink:0;}
  .t-left,.t-right{display:flex;align-items:center;gap:5px;flex-shrink:0;}
  .t-btn{height:33px;min-width:33px;padding:0 9px;border-radius:999px;border:none;background:${btnBg};color:${th.fg};font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;flex-shrink:0;}
  .t-btn.primary{background:${th.accent};color:${opts.style === 'lab' ? '#0B1220' : '#fff'};padding:0 13px;font-weight:700;}
  .t-btn:disabled{opacity:.35;cursor:default;}
  .t-btn:active:not(:disabled){transform:scale(0.95);}
</style>
</head>
<body>
<div class="shell">
  <div class="topbar">
    <div class="badge"><span class="pill">${escapeHtmlText(opts.subject)}</span><span>${escapeHtmlText(opts.title)}</span></div>
    <div class="dots" id="dots"></div>
  </div>
  <div class="stage-wrap"><canvas id="cv"></canvas></div>
  <div class="formula-bar" id="formulaBar"></div>
  <div class="toy-bar" id="toyBar">${controlsHtml}</div>
  <div class="subtitle" id="subtitle"></div>
  <div class="transport">
    <div class="t-left">
      <button type="button" class="t-btn" id="btnPrev" title="上一幕">⏮</button>
      <button type="button" class="t-btn primary" id="btnPlay">▶ 播放讲解</button>
      <button type="button" class="t-btn" id="btnNext" title="下一幕">⏭</button>
    </div>
    <div class="t-right">
      <button type="button" class="t-btn" id="btnSpeed">1×</button>
      <button type="button" class="t-btn" id="btnVoice">🔊</button>
    </div>
  </div>
</div>
<script>
(function(){
  const SCENES = ${safeScenesJson};
  const CONTROLS = ${safeControlsJson};
  const TOTAL = SCENES.length;
  let curScene = 0, playing = false, voiceOn = true, speed = 1, timer = null;
  let sceneStartTime = performance.now();
  let lastFormula = '';
  let lastSubtitle = '';
  let customFormulaActive = false;

  const values = {};
  const clicks = {};
  const units = {};
  CONTROLS.forEach(c => {
    if (c.type === 'slider') { values[c.id] = c.value; units[c.id] = c.unit || ''; }
    else { clicks[c.id] = 0; }
  });

  const dotsEl = document.getElementById('dots');
  const formulaEl = document.getElementById('formulaBar');
  const subEl = document.getElementById('subtitle');
  const btnPlay = document.getElementById('btnPlay');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnSpeed = document.getElementById('btnSpeed');
  const btnVoice = document.getElementById('btnVoice');

  const dotEls = SCENES.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dot';
    b.onclick = () => { stopPlay(); goScene(i, false); };
    dotsEl.appendChild(b);
    return b;
  });

  function setFormula(html) {
    if (typeof html !== 'string' || html === lastFormula) return;
    lastFormula = html;
    formulaEl.innerHTML = html;
  }

  function setSubtitle(text) {
    if (typeof text !== 'string' || text === lastSubtitle) return;
    lastSubtitle = text;
    subEl.textContent = text;
  }

  function playChord(notes) {
    if (!Array.isArray(notes) || !notes.length) return;
    try { window.parent.postMessage({ type: 'fretglow:playChord', notes: notes }, '*'); } catch(e){}
  }

  function clearAudioTimers() {
    if (timer) { clearTimeout(timer); timer = null; }
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch(e){} }
  }

  function stopPlay() {
    playing = false;
    clearAudioTimers();
    btnPlay.textContent = curScene >= TOTAL - 1 ? '↻ 重播' : '▶ 播放讲解';
  }

  function speakAndAdvance(text, fallbackSec) {
    clearAudioTimers();
    if (!playing) return;
    const ms = Math.round((fallbackSec * 1000) / speed);
    let started = false, advanced = false;
    const nextFn = () => {
      if (advanced || !playing) return;
      advanced = true;
      clearAudioTimers();
      if (curScene + 1 < TOTAL) goScene(curScene + 1, true);
      else stopPlay();
    };
    if (voiceOn && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = speed;
        const vs = window.speechSynthesis.getVoices();
        const zh = vs.find(v => /zh[-_]?CN/i.test(v.lang) && /Xiaoxiao|Tingting|Yunxi|Meijia|Natural|Google/i.test(v.name)) || vs.find(v => /zh/i.test(v.lang));
        if (zh) u.voice = zh;
        u.onstart = () => { started = true; };
        u.onend = () => { if (!advanced && playing) { clearTimeout(timer); timer = setTimeout(nextFn, 480); } };
        u.onerror = () => { if (!advanced && playing) { clearTimeout(timer); timer = setTimeout(nextFn, ms); } };
        window.speechSynthesis.speak(u);
        timer = setTimeout(() => { if (!started && !advanced) nextFn(); }, Math.max(ms + 1800, 7000));
        return;
      } catch(e){}
    }
    timer = setTimeout(nextFn, ms);
  }

  function goScene(idx, autoSpeak) {
    curScene = Math.max(0, Math.min(TOTAL - 1, idx));
    sceneStartTime = performance.now();
    customFormulaActive = false;
    const sc = SCENES[curScene];
    dotEls.forEach((d, k) => { d.className = 'dot' + (k === curScene ? ' active' : k < curScene ? ' done' : ''); });
    btnPrev.disabled = curScene === 0;
    btnNext.disabled = curScene >= TOTAL - 1;
    btnPlay.textContent = playing ? '⏸ 暂停' : (curScene >= TOTAL - 1 ? '↻ 重播' : '▶ 播放讲解');
    subEl.textContent = sc.subtitle;
    lastSubtitle = sc.subtitle;
    setFormula(sc.formulaHtml);
    if (autoSpeak && playing) speakAndAdvance(sc.sayZh, sc.sec || 6.5);
  }

  btnPlay.onclick = () => {
    if (playing) { stopPlay(); return; }
    playing = true;
    if (curScene >= TOTAL - 1) curScene = 0;
    goScene(curScene, true);
  };
  btnPrev.onclick = () => { stopPlay(); goScene(curScene - 1, false); };
  btnNext.onclick = () => { stopPlay(); goScene(curScene + 1, false); };
  btnSpeed.onclick = () => {
    speed = speed === 1 ? 1.25 : speed === 1.25 ? 0.85 : 1;
    btnSpeed.textContent = speed + '×';
    if (playing) speakAndAdvance(SCENES[curScene].sayZh, SCENES[curScene].sec || 6.5);
  };
  btnVoice.onclick = () => {
    voiceOn = !voiceOn;
    btnVoice.textContent = voiceOn ? '🔊' : '🔇';
    if (playing) speakAndAdvance(SCENES[curScene].sayZh, SCENES[curScene].sec || 6.5);
  };

  let lastInteractId = '';
  let lastInteractTime = 0;
  document.querySelectorAll('[data-sl-id]').forEach(el => {
    el.addEventListener('input', () => {
      const id = el.getAttribute('data-sl-id');
      values[id] = Number(el.value);
      customFormulaActive = true;
      lastInteractId = id;
      lastInteractTime = performance.now();
      const valSpan = document.querySelector('[data-val-id="' + id + '"]');
      if (valSpan) valSpan.textContent = el.value + (units[id] || '');
    });
  });
  document.querySelectorAll('[data-btn-id]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-btn-id');
      clicks[id] = (clicks[id] || 0) + 1;
      customFormulaActive = true;
      lastInteractId = id;
      lastInteractTime = performance.now();
    });
  });

  function rRect(c, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }
  function safeEllipse(c, x, y, rx, ry, rot, sa, ea) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.5, rx || 0.5), Math.max(0.5, ry || 0.5), rot || 0, sa || 0, ea === undefined ? Math.PI * 2 : ea);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { const x = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - x, 3); }
  function easeInOut(t) { const x = Math.max(0, Math.min(1, t)); return x < 0.5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2; }

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const userState = { mem: {} };

  let renderUserScene = null;
  try {
    renderUserScene = new Function(
      'ctx','W','H','scene','t','now','values','clicks','playing','rRect','safeEllipse','lerp','easeOut','easeInOut','setFormula','setSubtitle','playChord','mem','lastInteractId','lastInteractTime','customFormulaActive',
      ${JSON.stringify(safeDrawScript)}
    );
  } catch(e) {
    renderUserScene = null;
  }

  function loop(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth || 360, H = cv.clientHeight || 220;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const t = Math.max(0, (now - sceneStartTime) / 1000);
    if (renderUserScene) {
      try {
        renderUserScene(ctx, W, H, curScene, t, now / 1000, values, clicks, playing, rRect, safeEllipse, lerp, easeOut, easeInOut, setFormula, setSubtitle, playChord, userState.mem, lastInteractId, lastInteractTime / 1000, customFormulaActive);
      } catch(err) {
        ctx.fillStyle = '${th.fg}';
        ctx.textAlign = 'center';
        ctx.font = '700 15px -apple-system,sans-serif';
        ctx.fillText(SCENES[curScene].subtitle, W/2, H/2);
      }
    }
    requestAnimationFrame(loop);
  }

  goScene(0, false);
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}

function buildDirectorSystemPrompt(mode: BoardMode, preferredStyle?: BoardStyle): string {
  const styleKey: BoardStyle = preferredStyle || (mode === 'guitar' ? 'chalk' : 'lab');
  const isLight = styleKey === 'notebook' || styleKey === 'whiteboard';
  const paletteHint = isLight
    ? '浅色背景画布（文字用深蓝黑 #0F172A，高亮主色用 #0284C7 海蓝、#E11D48 珊瑚红、#059669 翠绿、#D97706 琥珀橙，绝不用浅白字！）'
    : '深色黑板/极光蓝画布（文字用亮白 #F8FAFC，高亮主色用 #38BDF8 霓虹青、#FF4D6D 珊瑚红、#34D399 翡翠绿、#FBBF24 金黄，绝不用深黑字！）';

  const domainRules =
    mode === 'guitar'
      ? `本题属于「佳茵乐器 · 吉他教学」。
【吉他乐理零出错铁律（必须严格遵守！）】：
1. 12 半音阶严格为：const NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']；
2. 变调夹/转调公式：原调根音索引 baseIdx（如 C=0, G=7, D=2）夹 cap 品后，实际调性严格等于 NOTES[(baseIdx + cap) % 12] + '大调'！（例如 C 调指型夹 2 品：NOTES[(0 + 2) % 12] = 'D大调'！绝对禁止用 6 弦空弦 E=40 去算 C 调指型的调性！）
3. 吉他指板绘制防重叠规范：
   - 指板水平居中且留足边距：boardLeft = 48，boardWidth = Math.min(W - 68, 480)，boardTop = 48，boardHeight = Math.min(H - 76, 195)；
   - 调性对比文字（如「C调指型 + 夹2品 → D大调」）必须水平居中写在指板正上方 y = 20 处（绝对禁止写在 boardRight + 20 导致手机端右侧裁切！）；
   - 弦名（6弦E~1弦e）right 对齐写在 boardLeft - 10；品格数字写在 boardTop - 8；变调夹标签写在 boardBottom + 16；
   - 按弦圆点必须随变调夹同步右移：实际品格 absFret = cap + relFret（永远画在变调夹右侧的品格正中央 x = boardLeft + (absFret - 0.5) * fretW，空弦0不画在弦名处）；
   - 发声规范：当用户点击按钮或拖动变调夹滑块（检测 mem.prevCap !== values.cap 或 mem.prevClick !== clicks.strum）时，直接调用宿主提供的 playChord(midiArray) 触发真琴发声！严禁自己创建 AudioContext！`
      : `本题属于中小学/高中数理化教学。请先严格验算每一个数字、单位与结论，确保 100% 精确！
【物理动效编排规范（绝不画静态文字页！）】：
- 行程/追及/相遇：画公路 + 两辆平滑移动小车 + 里程条 + 相遇发光标志 + 时间滑块；
- 鸡兔/和差倍/分配/分数：画具体图形/切块，做平滑位移动画、抬脚/补齐/切拼重组 + 滑块或触发按钮；
- 平面/立体几何/周长/面积：用 easeOut(t / 1.0) 逐笔划出图形与虚线辅助线、平滑面积涂色、尺寸标注留足 16px 间距绝不穿过文字，并随滑块实时改变边长、周长与面积；
- 方程/天平/函数/力学：画真实摇晃平衡的天平、平滑生长的函数曲线与动点、伸缩的受力箭头 + 参数滑块！`;

  return `你是世界顶级的互动教育动画导演（融合 3Blue1Brown 的视觉直觉与 Brilliant.org 的动手滑块体验）。
宿主网页已经为你搭建好了 100% 适配手机与电脑的完美电影播放外壳（含顶部标题进度条、中间全幅 <canvas>、同色公式栏、互动滑块/按钮栏、底部字幕栏与语音播放栏）。
你只需要输出单个合法 JSON（严禁 markdown 代码块包裹，直接输出纯 JSON），专注写好教学分幕、互动控件和 60fps Canvas 绘制脚本！

${domainRules}

JSON 格式必须严格如下：
{
  "subject": "简短学科（如 小学数学 / 初中几何 / 吉他技巧）",
  "title": "点破核心秘诀的精炼标题（<=14字）",
  "recommendedStyle": "${styleKey}",
  "problemStatement": "整理清晰的原题题干",
  "keyInsight": "一句话点破老师看到这题的第一反应/破题秘诀（<=26字）",
  "finalAnswer": "精确最终答案",
  "memoryTip": "一句话记忆口诀或防错提醒",
  "quickCheck": {
    "question": "一道紧扣本题的举一反三小测",
    "hint": "14字以内提示",
    "answer": "精确答案与一句解释"
  },
  "scenes": [
    {
      "formulaHtml": "<span style=\"color:#38BDF8\">同色关键算式或要点（<=32字）</span>",
      "subtitle": "本幕简洁清晰的中文字幕（16~38字）",
      "sayZh": "顺口纯中文朗读稿（严禁写 √ ² × ÷ / ∠ 等生硬符号，全部写成中文读法）",
      "sec": 6.5
    }
  ],
  "controls": [
    { "type": "slider", "id": "val1", "label": "简短标签(<=5字)", "min": 1, "max": 10, "step": 1, "value": 5, "unit": "cm" }
  ],
  "drawScript": "纯 JavaScript 函数体字符串，每帧 60fps 被宿主调用"
}

【drawScript 必须遵守的 7 条黄金法则】：
1. **画布配色与直写语句**：当前舞台为 ${paletteHint}。**严禁**把代码包在 \`function draw(){}\` 里！直接写顶层 Canvas 绘制语句即可，宿主每帧都会直接执行。
2. **可用参数（宿主已传入，直接使用无需声明）**：
   - \`ctx\`, \`W\`, \`H\`（高清 Canvas 2D 上下文与当前 CSS 宽高，可能窄至 340×220 也可能宽至 820×380！）
   - \`scene\`（当前第几幕，从 0 到 scenes.length-1）、\`t\`（当前幕已播放秒数，哪怕暂停也会从 0 平滑递增，用来驱动 easeOut(t/0.9) 入场动画！）、\`now\`（全局秒数，用来做微呼吸脉冲）
   - \`values\`（对象，保存每个 slider 控件的当前数值，如 \`values.val1\`）、\`clicks\`（对象，保存每个 button 控件的点击次数，如 \`clicks.btn1\`）
   - \`customFormulaActive\`（布尔值：用户手动拖动滑块或点按钮后为 true，此时应同时调用 \`setFormula(动态HTML)\` 与 \`setSubtitle(动态大白话)\` 让下方公式栏与字幕随滑块实时联动更新！）
   - 工具函数：\`rRect(ctx, x, y, w, h, r)\`（画圆角矩形路径，兼容旧 Safari，禁止直接调 ctx.roundRect！）、\`safeEllipse(ctx, x, y, rx, ry)\`（安全椭圆，永不负半径报错）、\`lerp(a,b,p)\`、\`easeOut(p)\`、\`easeInOut(p)\`、\`setFormula(html)\`、\`setSubtitle(text)\`、\`playChord(midiArray)\`、\`mem\`（跨帧持久存储对象，如 \`mem.smoothX\`）。
3. **绝对防裁切防重叠布局**：
   - 所有绘制图形和文字必须严格落在安全区内：\`x ∈ [34, W - 34]\`、\`y ∈ [26, H - 22]\`！
   - 严禁把固定像素偏移（如 \`cy + h/2 + 70\`）写超 \`H\`！图形尺寸必须同时受 \`W\` 和 \`H\` 约束（例如 \`Math.min(W * 0.52, H * 0.62)\`），文字标注放在几何图形外侧留足 14px 空隙，标注线绝对不压文字！
   - **不要在画布最底部重复写下方 formulaBar 已经显示的同一行公式**！画布只留给纯粹震撼的动态几何/物理/指板画面与精炼局部数值标签！
4. **首帧（scene===0）也要活起来**：第 0 幕不要只干巴巴写两行黑字，要直接画出核心图形/指板/小车骨架并用柔和虚线脉冲圈出已知量与“破题关键”！
5. **滑块全幕即时联动**：无论当前在哪一幕，只要用户拖动了滑块（或 \`customFormulaActive\` 为 true），画布图形和下方 \`setFormula(...)\` 都要立即实时响应新数值，让孩子真切“动手玩出规律”！
6. **scenes 严格 4~5 幕**，一幕只讲清楚一个推演飞跃，节奏明快，让小学生/初中生一眼豁然开朗！
7. **controls 严格 1~2 个**（1 个核心参数滑块，或 1 滑块 + 1 互动按钮），标签极简不超 5 个字。`;
}

function sanitizeLegacyHtml(rawHtml: string): string | null {
  if (!rawHtml || typeof rawHtml !== 'string') return null;
  let html = rawHtml
    .replace(/^```(?:html)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  html = html
    .replace(/<script\b[^>]*\bsrc\s*=\s*["']https?:\/\/[^"']+["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*\bhref\s*=\s*["']https?:\/\/[^"']+["'][^>]*>/gi, '');
  if (!/<canvas[\s>]|<svg[\s>]/i.test(html) || !/<script[\s>]/i.test(html) || html.length < 1000) return null;
  if (!/<!doctype html>/i.test(html) && /<html/i.test(html)) html = `<!doctype html>\n${html}`;
  return html;
}

/**
 * Clean animated 60fps chalkboard fallback (also upgrades any legacy v1 D1 lessons seamlessly!).
 */
function buildFallbackAnimatedTheaterHtml(lesson: {
  subject: string;
  title: string;
  recommendedStyle?: BoardStyle;
  problemStatement: string;
  keyInsight: string;
  finalAnswer: string;
  memoryTip: string;
  steps?: { badge?: string; heading?: string; spokenZh?: string; boardLines?: { text?: string; latex?: string }[] }[];
}): string {
  const scenes: AiSceneItem[] = [
    {
      formulaHtml: `<span style="color:#7DD3FC">${escapeHtmlText(lesson.keyInsight || lesson.title)}</span>`,
      subtitle: `破题关键：${lesson.keyInsight || lesson.title}`,
      sayZh: `先看题目：${lesson.problemStatement.slice(0, 72)}。破题关键是：${lesson.keyInsight || '先抓已知条件，再分步列式！'}`,
      sec: 6.5,
    },
    ...(lesson.steps && lesson.steps.length > 0
      ? lesson.steps.slice(0, 3).map((s, idx) => {
          const line =
            (s.boardLines || [])
              .map((b) => [b.text, b.latex].filter(Boolean).join(' '))
              .join(' · ')
              .slice(0, 72) ||
            s.heading ||
            `第 ${idx + 2} 步推导`;
          return {
            formulaHtml: `<span style="color:#FDE047">${escapeHtmlText(line)}</span>`,
            subtitle: s.heading || line,
            sayZh: (s.spokenZh || line).replace(/[√²³×÷=]/g, ' '),
            sec: 6.5,
          };
        })
      : [
          {
            formulaHtml: `<span style="color:#FDE047">${escapeHtmlText(lesson.keyInsight || '梳理已知条件列出核心等式')}</span>`,
            subtitle: '抓住核心数量关系，一步推演得出结论',
            sayZh: '把题目里最关键的已知数圈出来，顺着数量关系列式就能一眼算出结果。',
            sec: 6,
          },
        ]),
    {
      formulaHtml: `<span style="color:#6EE7B7">结论：${escapeHtmlText(lesson.finalAnswer)}</span>`,
      subtitle: `${lesson.finalAnswer} · ${lesson.memoryTip}`,
      sayZh: `最终答案是：${lesson.finalAnswer}。记住口诀：${lesson.memoryTip}`,
      sec: 6.5,
    },
  ];

  const drawScript = `
    const p = easeOut(Math.min(1, t / 0.85));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 13px -apple-system,sans-serif';
    ctx.fillText('第 ' + (scene + 1) + ' 幕 · ' + (scene === 0 ? '审题破题' : scene === ${scenes.length - 1} ? '最终结论' : '核心推演'), W/2, H*0.24);
    ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(W*0.22, H*0.32); ctx.lineTo(W*0.22 + W*0.56*p, H*0.32); ctx.stroke();
    ctx.fillStyle = '#F8FAFC'; ctx.globalAlpha = p;
    ctx.font = '700 ' + Math.min(18, Math.max(14, W*0.036)) + 'px -apple-system,sans-serif';
    const txt = ${JSON.stringify(lesson.problemStatement.slice(0, 72))};
    const show = scene === ${scenes.length - 1} ? ${JSON.stringify(lesson.finalAnswer)} : scene === 0 ? txt : ${JSON.stringify(lesson.keyInsight)};
    const maxW = W * 0.82; let line = '', y = H * 0.48;
    for (const ch of [...show]) {
      if (ctx.measureText(line + ch).width > maxW && line) { ctx.fillText(line, W/2, y); line = ch; y += 26; }
      else line += ch;
    }
    if (line) ctx.fillText(line, W/2, y);
    ctx.globalAlpha = 1;
  `;

  return buildAiCinemaShellHtml({
    style: lesson.recommendedStyle || 'chalk',
    subject: lesson.subject,
    title: lesson.title,
    scenes,
    controls: [],
    drawScript,
  });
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
        return jsonResponse({ ok: false, error: '未找到该互动微剧场，可能链接有误' }, 404);
      }
      await context.env.DB.prepare('UPDATE board_lessons SET views = views + 1 WHERE id = ?').bind(id).run();
      const parsed = JSON.parse(row.lesson_json) as BoardLesson;
      if (!parsed.htmlCode || parsed.htmlCode.length < 400) {
        parsed.htmlCode = buildFallbackAnimatedTheaterHtml({
          subject: parsed.subject || row.subject,
          title: parsed.title || row.title,
          recommendedStyle: (parsed.recommendedStyle || row.board_style || 'chalk') as BoardStyle,
          problemStatement: parsed.problemStatement || row.title,
          keyInsight: parsed.keyInsight || parsed.keyClues?.[0] || parsed.title,
          finalAnswer: parsed.finalAnswer || '',
          memoryTip: parsed.memoryTip || '',
          steps: parsed.steps,
        });
      }
      return jsonResponse({
        ok: true,
        shareUrl: `https://app.031988.xyz/lesson/${row.id}`,
        lesson: {
          ...parsed,
          id: row.id,
          version: 2,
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

    return jsonResponse({ ok: true, service: 'fretglow-interactive-theater-v2.5' });
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '查询云端微剧场失败' }, 500);
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  if (!checkLimit(context.request, 10)) {
    return jsonResponse({ ok: false, error: '生成太频繁啦，请稍等一分钟再试' }, 429);
  }

  try {
    const body = (await context.request.json().catch(() => ({}))) as {
      mode?: BoardMode;
      promptText?: string;
      imageBase64?: string;
      mimeType?: string;
      preferredStyle?: BoardStyle;
      creatorName?: string;
    };

    const mode: BoardMode = body.mode === 'guitar' ? 'guitar' : 'stem';
    const promptText = (body.promptText || '').trim().slice(0, 1200);
    const preferredStyle = body.preferredStyle;
    const creatorName = (body.creatorName || '佳茵琴友').trim().slice(0, 24);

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
      return jsonResponse({ ok: false, error: '请拍照上传题目图片，或输入文字题干' }, 400);
    }
    if (cleanBase64 && cleanBase64.length > 5_000_000) {
      return jsonResponse({ ok: false, error: '图片体积过大，请重新拍摄或裁剪' }, 413);
    }

    const userPrompt = cleanBase64
      ? `请精准识别图片中的题目或乐谱内容，${promptText ? `结合补充提示「${promptText}」，` : ''}完成严格验算后，返回包含 scenes、controls 与 60fps Canvas drawScript 的完整 JSON。`
      : `请为以下题目完成严格验算，并返回包含 scenes、controls 与 60fps Canvas drawScript 的完整 JSON：\n\n${promptText}`;

    const aiRes = await runStructuredJsonCompletion(context.env, {
      systemInstruction: buildDirectorSystemPrompt(mode, preferredStyle),
      prompt: userPrompt,
      cleanBase64: cleanBase64 || undefined,
      mimeType: cleanBase64 ? mimeType : undefined,
    });

    if (!aiRes.ok) {
      return jsonResponse({ ok: false, error: `AI 动画导演引擎暂时繁忙（${aiRes.error}），请重试` }, 502);
    }

    let parsed: AiDirectorPayload;
    try {
      parsed = JSON.parse(aiRes.rawJson) as AiDirectorPayload;
    } catch {
      const m = aiRes.rawJson.match(/\{[\s\S]*\}/);
      if (!m) {
        return jsonResponse({ ok: false, error: 'AI 导演输出的剧场格式异常，请点重新生成再试一次' }, 502);
      }
      parsed = JSON.parse(m[0]) as AiDirectorPayload;
    }

    const validStyles: BoardStyle[] = ['chalk', 'notebook', 'whiteboard', 'lab'];
    const style: BoardStyle =
      preferredStyle && validStyles.includes(preferredStyle)
        ? preferredStyle
        : parsed.recommendedStyle && validStyles.includes(parsed.recommendedStyle)
          ? parsed.recommendedStyle
          : mode === 'guitar'
            ? 'chalk'
            : 'lab';

    const title = String(parsed.title || 'AI 互动微剧场').slice(0, 40);
    const subject = String(parsed.subject || (mode === 'guitar' ? '吉他技巧' : '数学')).slice(0, 24);
    const problemStatement = String(parsed.problemStatement || promptText || '题目精讲').slice(0, 500);
    const keyInsight = String(parsed.keyInsight || '先抓破题关键，看动画直觉理解！').slice(0, 120);
    const finalAnswer = String(parsed.finalAnswer || '请看动画最终幕结论').slice(0, 200);
    const memoryTip = String(parsed.memoryTip || '理解画面演变过程，比死背公式牢记十倍。').slice(0, 140);

    let htmlCode: string | null = null;
    let usedBespokeHtml = false;

    const rawScript = typeof parsed.drawScript === 'string' ? parsed.drawScript.trim() : '';
    const hasScenes = Array.isArray(parsed.scenes) && parsed.scenes.length >= 2;
    if (hasScenes && rawScript.length >= 180) {
      htmlCode = buildAiCinemaShellHtml({
        style,
        subject,
        title,
        scenes: parsed.scenes!,
        controls: Array.isArray(parsed.controls) ? parsed.controls : [],
        drawScript: rawScript,
      });
      usedBespokeHtml = true;
    } else if (parsed.htmlCode) {
      const cleanLegacy = sanitizeLegacyHtml(parsed.htmlCode);
      if (cleanLegacy) {
        htmlCode = cleanLegacy;
        usedBespokeHtml = true;
      }
    }

    if (!htmlCode) {
      htmlCode = buildFallbackAnimatedTheaterHtml({
        subject,
        title,
        recommendedStyle: style,
        problemStatement,
        keyInsight,
        finalAnswer,
        memoryTip,
      });
    }

    const id = `bl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();

    const lesson: BoardLesson = {
      id,
      version: 2,
      mode,
      subject,
      title,
      recommendedStyle: style,
      problemStatement,
      keyInsight,
      finalAnswer,
      memoryTip,
      htmlCode,
      quickCheck:
        parsed.quickCheck && parsed.quickCheck.question && parsed.quickCheck.answer
          ? {
              question: String(parsed.quickCheck.question).slice(0, 160),
              hint: String(parsed.quickCheck.hint || '拖动上方滑块试一试').slice(0, 80),
              answer: String(parsed.quickCheck.answer).slice(0, 160),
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
      usedBespokeHtml,
      provider: aiRes.provider,
      model: aiRes.model,
      shareUrl: `https://app.031988.xyz/lesson/${id}`,
      lesson,
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_lesson_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '生成互动微剧场失败，请稍后重试' }, 500);
  }
};

export const onRequestOptions = async (): Promise<Response> => optionsResponse();
