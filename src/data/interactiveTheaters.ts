import type { BoardLesson } from '../types/boardLesson';

/**
 * Shared cinema-stage HTML wrapper for handcrafted 60fps interactive teaching micro-theaters.
 * Zero external dependencies — runs instantaneously offline and on mainland China mobile networks.
 */
function buildTheaterHtml(opts: {
  bg: string;
  bgPattern?: string;
  fg: string;
  muted: string;
  accent: string;
  isLight?: boolean;
  subject: string;
  title: string;
  sceneCount: number;
  stageHtml: string;
  controlsHtml: string;
  scriptBody: string;
}): string {
  const barBg = opts.isLight ? 'rgba(255,253,246,0.92)' : 'rgba(10,16,24,0.86)';
  const borderCol = opts.isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.10)';
  const btnBg = opts.isLight ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.11)';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  html,body{width:100%;height:100%;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','SF Pro Display','Helvetica Neue',sans-serif;background:${opts.bg};color:${opts.fg};}
  .shell{display:flex;flex-direction:column;width:100%;height:100%;${opts.bgPattern || ''}}
  .topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px 6px;flex-shrink:0;}
  .badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;letter-spacing:0.2px;min-width:0;overflow:hidden;}
  .badge>span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .pill{padding:2px 8px;border-radius:999px;background:${opts.accent};color:#fff;font-size:11px;font-weight:700;flex-shrink:0;}
  .dots{display:flex;align-items:center;gap:5px;flex-shrink:0;}
  .dot{width:18px;height:5px;border-radius:99px;background:${btnBg};cursor:pointer;border:none;transition:all .25s ease;}
  .dot.active{width:28px;background:${opts.accent};}
  .dot.done{background:${opts.accent};opacity:.45;}
  .stage-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 12px 6px;overflow:hidden;}
  .formula-bar{min-height:36px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;padding:4px 12px;text-align:center;font-size:15px;font-weight:700;letter-spacing:0.2px;flex-shrink:0;}
  .toy-bar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;padding:6px 14px;flex-shrink:0;font-size:12px;color:${opts.muted};}
  .toy-btn{height:32px;padding:0 14px;border-radius:999px;border:1px solid ${opts.accent};background:${opts.isLight ? 'rgba(250,45,72,0.08)' : 'rgba(250,45,72,0.18)'};color:${opts.accent};font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:transform .12s;}
  .toy-btn:active{transform:scale(0.95);}
  .toy-slider{display:inline-flex;align-items:center;gap:6px;background:${btnBg};padding:4px 10px;border-radius:999px;font-weight:600;color:${opts.fg};}
  .toy-slider input[type=range]{width:92px;accent-color:${opts.accent};cursor:pointer;}
  .subtitle{padding:8px 16px;text-align:center;font-size:13.5px;line-height:1.5;font-weight:500;background:${barBg};border-top:1px solid ${borderCol};flex-shrink:0;min-height:46px;display:flex;align-items:center;justify-content:center;}
  .transport{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 12px 10px;background:${barBg};border-top:1px solid ${borderCol};flex-shrink:0;}
  .t-left,.t-right{display:flex;align-items:center;gap:5px;flex-shrink:0;}
  .t-btn{height:34px;min-width:34px;padding:0 10px;border-radius:999px;border:none;background:${btnBg};color:${opts.fg};font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;flex-shrink:0;}
  .t-btn.primary{background:${opts.accent};color:#fff;padding:0 14px;}
  .t-btn:disabled{opacity:.35;cursor:default;}
  .t-btn:active:not(:disabled){transform:scale(0.95);}
  .sym{cursor:pointer;padding:1px 6px;border-radius:6px;transition:all .18s;}
  .sym:hover,.sym.hot{transform:scale(1.08);box-shadow:0 0 0 2px currentColor;}
  canvas{display:block;width:100%;height:100%;}
</style>
</head>
<body>
<div class="shell">
  <div class="topbar">
    <div class="badge"><span class="pill">${opts.subject}</span><span>${opts.title}</span></div>
    <div class="dots" id="dots"></div>
  </div>
  <div class="stage-wrap">${opts.stageHtml}</div>
  <div class="formula-bar" id="formulaBar"></div>
  <div class="toy-bar" id="toyBar">${opts.controlsHtml}</div>
  <div class="subtitle" id="subtitle"></div>
  <div class="transport">
    <div class="t-left">
      <button class="t-btn" id="btnPrev" title="上一幕">⏮</button>
      <button class="t-btn primary" id="btnPlay">▶ 播放动画讲解</button>
      <button class="t-btn" id="btnNext" title="下一幕">⏭</button>
    </div>
    <div class="t-right">
      <button class="t-btn" id="btnSpeed">1× 语速</button>
      <button class="t-btn" id="btnVoice">🔊</button>
    </div>
  </div>
</div>
<script>
(function(){
  const TOTAL_SCENES = ${opts.sceneCount};
  let curScene = 0;
  let playing = false;
  let voiceOn = true;
  let speed = 1;
  let timer = null;
  let sceneStartTime = performance.now();

  const dotsEl = document.getElementById('dots');
  const btnPlay = document.getElementById('btnPlay');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnSpeed = document.getElementById('btnSpeed');
  const btnVoice = document.getElementById('btnVoice');
  const subEl = document.getElementById('subtitle');
  const formulaEl = document.getElementById('formulaBar');

  const dotEls = [];
  for (let i = 0; i < TOTAL_SCENES; i++) {
    const d = document.createElement('button');
    d.className = 'dot';
    d.onclick = () => { stopPlay(); goScene(i); };
    dotsEl.appendChild(d);
    dotEls.push(d);
  }

  function clearAudioTimers() {
    if (timer) { clearTimeout(timer); timer = null; }
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch(e){} }
  }

  function stopPlay() {
    playing = false;
    clearAudioTimers();
    btnPlay.textContent = curScene === TOTAL_SCENES - 1 ? '↻ 重播动画' : '▶ 播放动画讲解';
  }

  function speakAndAdvance(text, fallbackSec) {
    clearAudioTimers();
    if (!playing) return;
    const ms = Math.round((fallbackSec * 1000) / speed);
    let started = false;
    let advanced = false;
    const nextFn = () => {
      if (advanced || !playing) return;
      advanced = true;
      clearAudioTimers();
      if (curScene + 1 < TOTAL_SCENES) {
        goScene(curScene + 1, true);
      } else {
        stopPlay();
      }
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
        u.onend = () => { if (!advanced && playing) { clearTimeout(timer); timer = setTimeout(nextFn, 520); } };
        u.onerror = () => { if (!advanced && playing) { clearTimeout(timer); timer = setTimeout(nextFn, ms); } };
        window.speechSynthesis.speak(u);
        timer = setTimeout(() => { if (!started && !advanced) nextFn(); }, Math.max(ms + 1800, 7000));
        return;
      } catch(e){}
    }
    timer = setTimeout(nextFn, ms);
  }

  function rRect(c, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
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

  function updateChrome(sc) {
    dotEls.forEach((d, idx) => {
      d.className = 'dot' + (idx === curScene ? ' active' : idx < curScene ? ' done' : '');
    });
    btnPrev.disabled = curScene === 0;
    btnNext.disabled = curScene >= TOTAL_SCENES - 1;
    btnPlay.textContent = playing ? '⏸ 暂停' : (curScene === TOTAL_SCENES - 1 ? '↻ 重播动画' : '▶ 播放动画讲解');
    subEl.textContent = sc.say;
    formulaEl.innerHTML = sc.formulaHtml || '';
  }

  function goScene(idx, autoSpeak) {
    curScene = Math.max(0, Math.min(TOTAL_SCENES - 1, idx));
    sceneStartTime = performance.now();
    const sc = SCENES[curScene];
    updateChrome(sc);
    if (typeof onSceneEnter === 'function') onSceneEnter(curScene);
    if (autoSpeak && playing) speakAndAdvance(sc.say, sc.sec || 6.5);
  }

  btnPlay.onclick = () => {
    if (playing) { stopPlay(); return; }
    playing = true;
    if (curScene >= TOTAL_SCENES - 1) curScene = 0;
    goScene(curScene, true);
  };
  btnPrev.onclick = () => { stopPlay(); goScene(curScene - 1); };
  btnNext.onclick = () => { stopPlay(); goScene(curScene + 1); };
  btnSpeed.onclick = () => {
    speed = speed === 1 ? 1.25 : speed === 1.25 ? 0.85 : 1;
    btnSpeed.textContent = speed + '× 语速';
    if (playing) speakAndAdvance(SCENES[curScene].say, SCENES[curScene].sec || 6.5);
  };
  btnVoice.onclick = () => {
    voiceOn = !voiceOn;
    btnVoice.textContent = voiceOn ? '🔊' : '🔇';
    if (playing) speakAndAdvance(SCENES[curScene].say, SCENES[curScene].sec || 6.5);
  };

  function postParent(msg) {
    try { window.parent.postMessage(msg, '*'); } catch(e){}
  }

  ${opts.scriptBody}

  goScene(0, false);
})();
</script>
</body>
</html>`;
}

/** 1. 🐔🐰 鸡兔同笼「吹哨抬脚魔法剧场」(60fps Canvas Physics + Interactive Whistle & Sliders) */
const CHICKEN_RABBIT_HTML = buildTheaterHtml({
  bg: '#13281F',
  bgPattern: 'background-image:radial-gradient(circle at 25% 18%,rgba(255,255,255,0.06),transparent 48%),radial-gradient(circle at 80% 82%,rgba(253,224,71,0.05),transparent 45%);',
  fg: '#F7F5EA',
  muted: 'rgba(247,245,234,0.72)',
  accent: '#FA2D48',
  subject: '小学数学',
  title: '鸡兔同笼 · 吹哨抬脚魔法',
  sceneCount: 5,
  stageHtml: '<canvas id="cv"></canvas>',
  controlsHtml: `
    <button class="toy-btn" id="btnWhistle">📢 亲手吹哨抬脚！</button>
    <label class="toy-slider">头数 <input type="range" id="slH" min="10" max="40" value="35" /> <span id="valH">35</span></label>
    <label class="toy-slider">兔数 <input type="range" id="slR" min="2" max="20" value="12" /> <span id="valR">12</span></label>
  `,
  scriptBody: `
    let heads = 35, rabbits = 12;
    let liftProg = 0, targetLift = 0;
    let morphProg = 0, targetMorph = 0;
    let whistleWave = 0;

    const getFeet = () => heads * 2 + rabbits * 2;
    const getChicks = () => heads - rabbits;

    const SCENES = [
      {
        sec: 6,
        say: '先看题目：笼子里一共有 35 个头、94 只脚，鸡有 2 只脚，兔子有 4 只脚，怎么一眼揪出几只兔、几只鸡？',
        formulaHtml: '<span style="color:#7DD3FC">总头数 = 35</span> · <span style="color:#FDE047">总脚数 = 94</span> · <span style="color:#FF8598">破题秘诀：吹哨抬脚法！</span>'
      },
      {
        sec: 6.5,
        say: '第一步，把 35 只小动物排成整齐的方阵！现在它们全都站着，地面上一共踩着 94 只脚。',
        formulaHtml: '<span style="color:#7DD3FC">35 只动物整齐列队</span> · <span style="color:#FDE047">地上共有 94 只脚</span>'
      },
      {
        sec: 7.5,
        say: '吹响魔法哨子！所有动物同时抬起 2 只脚！35 乘 2 等于 70 只脚离地了，这时小鸡全一屁股坐地上了！',
        formulaHtml: '<span style="color:#94A3B8">抬起 35 × 2 = 70 只脚</span> → <span style="color:#FDE047">地上还剩 94 − 70 = 24 只脚！</span>'
      },
      {
        sec: 7.5,
        say: '看地上发光的 24 只脚！它们全是兔子多出来的后脚，每只兔子留 2 只脚，24 除以 2 等于 12 只大兔子！',
        formulaHtml: '<span style="color:#FF8598">兔子 = 24 ÷ 2 = 12 只</span> · <span style="color:#6EE7B7">小鸡 = 35 − 12 = 23 只</span>'
      },
      {
        sec: 6.5,
        say: '现在你也可以亲手点「吹哨抬脚」或拖动滑块自己出题，看看是不是每一次都秒算出来！',
        formulaHtml: '<span style="color:#6EE7B7">万能口诀：兔 = (总脚数 − 2×总头数) ÷ 2</span>'
      }
    ];

    function refreshDynamicLabels() {
      const f = getFeet(), c = getChicks(), rem = f - heads * 2;
      document.getElementById('valH').textContent = heads;
      document.getElementById('valR').textContent = rabbits;
      if (curScene === 2) {
        formulaEl.innerHTML = '<span style="color:#94A3B8">抬起 ' + heads + '×2=' + (heads*2) + ' 只脚</span> → <span style="color:#FDE047">余 ' + f + '−' + (heads*2) + '=' + rem + ' 只脚！</span>';
      } else if (curScene >= 3) {
        formulaEl.innerHTML = '<span style="color:#FF8598">🐰 兔 = ' + rem + '÷2 = ' + rabbits + ' 只</span> · <span style="color:#6EE7B7">🐤 鸡 = ' + heads + '−' + rabbits + ' = ' + c + ' 只</span>';
      } else if (curScene === 0 || curScene === 1) {
        formulaEl.innerHTML = '<span style="color:#7DD3FC">总头数 = ' + heads + '</span> · <span style="color:#FDE047">总脚数 = ' + f + '</span>';
      }
    }

    function onSceneEnter(s) {
      targetLift = s >= 2 ? 1 : 0;
      targetMorph = s >= 3 ? 1 : 0;
      if (s === 2) whistleWave = 1;
      refreshDynamicLabels();
    }

    document.getElementById('btnWhistle').onclick = () => {
      whistleWave = 1;
      if (targetLift < 0.5) { targetLift = 1; targetMorph = 1; if (curScene < 3) goScene(3); }
      else { targetLift = 0; targetMorph = 0; }
      refreshDynamicLabels();
    };
    document.getElementById('slH').oninput = (e) => {
      heads = Number(e.target.value);
      if (rabbits >= heads) rabbits = Math.max(1, heads - 1);
      document.getElementById('slR').max = String(heads - 1);
      document.getElementById('slR').value = String(rabbits);
      refreshDynamicLabels();
    };
    document.getElementById('slR').oninput = (e) => {
      rabbits = Math.min(heads - 1, Number(e.target.value));
      refreshDynamicLabels();
    };

    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    function draw(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 360, h = cv.clientHeight || 220;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      liftProg += (targetLift - liftProg) * 0.08;
      morphProg += (targetMorph - morphProg) * 0.08;
      if (whistleWave > 0.01) whistleWave *= 0.94; else whistleWave = 0;

      // Scene 0: Clean big chalk problem card with animated highlight rings
      if (curScene === 0) {
        const t = Math.max(0.02, Math.min(1, (now - sceneStartTime) / 900));
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(247,245,234,0.92)';
        ctx.font = '700 ' + Math.min(20, Math.max(14.5, w * 0.038)) + 'px -apple-system,sans-serif';
        ctx.fillText('今有鸡兔同笼，上有 ' + heads + ' 头，下有 ' + getFeet() + ' 足', w/2, h*0.35);
        ctx.font = '600 ' + Math.min(16, Math.max(13, w * 0.03)) + 'px -apple-system,sans-serif';
        ctx.fillStyle = '#FDE047';
        ctx.fillText('问：鸡、兔各几何？', w/2, h*0.50);

        // Animated chalk ellipse around key idea (strictly positive radii!)
        ctx.save();
        ctx.strokeStyle = '#FF8598';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        const rx = Math.max(2, Math.min(156, w * 0.44) * t);
        ctx.ellipse(w/2, h*0.72, rx, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FF8598';
        ctx.font = '700 ' + Math.min(13.5, Math.max(11.5, w * 0.033)) + 'px -apple-system,sans-serif';
        ctx.globalAlpha = t;
        ctx.fillText('💡 破题：全员「吹哨抬 2 脚」露出兔子！', w/2, h*0.72 + 4.5);
        ctx.restore();
        requestAnimationFrame(draw);
        return;
      }

      // Whistle shockwave
      if (whistleWave > 0.02) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253,224,71,' + (whistleWave * 0.7) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w/2, 24, (1 - whistleWave) * Math.max(w, h) * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const cols = w > 520 ? 7 : 7;
      const rows = Math.ceil(heads / cols);
      const padX = Math.max(18, w * 0.06);
      const padY = 18;
      const cellW = (w - padX * 2) / cols;
      const cellH = Math.min(54, (h - padY * 2) / Math.max(1, rows));
      const startY = (h - cellH * rows) / 2 + cellH * 0.45;
      const r = Math.min(cellW, cellH) * 0.27;
      const bob = Math.sin(now * 0.004) * 1.6;

      for (let i = 0; i < heads; i++) {
        const isRab = i < rabbits;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = padX + col * cellW + cellW / 2;
        const cy = startY + row * cellH + (isRab ? 0 : liftProg * 3) + bob * (i % 2 === 0 ? 1 : -0.6);

        // Rabbit ears sprout smoothly during morphProg!
        if (isRab && morphProg > 0.05) {
          const earH = Math.max(2, r * 1.25 * morphProg);
          const earRx = Math.max(1, r * 0.24);
          const earRy = Math.max(1, earH * 0.55);
          ctx.fillStyle = '#FF8598';
          ctx.beginPath(); ctx.ellipse(cx - r*0.42, cy - r - earH*0.35, earRx, earRy, -0.18, 0, Math.PI*2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + r*0.42, cy - r - earH*0.35, earRx, earRy, 0.18, 0, Math.PI*2); ctx.fill();
        }
        // Chick comb sprouts smoothly!
        if (!isRab && morphProg > 0.05) {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath(); ctx.arc(cx, cy - r - 2 * morphProg, r * 0.3 * morphProg, 0, Math.PI * 2); ctx.fill();
        }

        // Body circle
        ctx.fillStyle = morphProg > 0.2
          ? (isRab ? '#FF8598' : '#6EE7B7')
          : '#7DD3FC';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

        // Cute eyes
        ctx.fillStyle = '#13281F';
        ctx.beginPath(); ctx.arc(cx - r*0.3, cy - r*0.1, 1.5, 0, Math.PI*2); ctx.arc(cx + r*0.3, cy - r*0.1, 1.5, 0, Math.PI*2); ctx.fill();

        // Feet! Front 2 feet lift up when whistle blows
        const footY = cy + r + 2;
        const liftedY = footY - liftProg * (r * 0.55);
        ctx.strokeStyle = liftProg > 0.4 ? 'rgba(247,245,234,0.28)' : 'rgba(247,245,234,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r*0.55, footY); ctx.lineTo(cx - r*0.55, liftedY + 6 * (1 - liftProg*0.6));
        ctx.moveTo(cx - r*0.15, footY); ctx.lineTo(cx - r*0.15, liftedY + 6 * (1 - liftProg*0.6));
        ctx.stroke();

        // Extra 2 legs for rabbits — STAY ON GROUND AND GLOW GOLDEN!
        if (isRab) {
          ctx.strokeStyle = liftProg > 0.3 ? '#FDE047' : 'rgba(247,245,234,0.85)';
          ctx.lineWidth = liftProg > 0.3 ? 3 : 2;
          if (liftProg > 0.3) {
            ctx.shadowColor = '#FDE047';
            ctx.shadowBlur = 8;
          }
          ctx.beginPath();
          ctx.moveTo(cx + r*0.22, footY); ctx.lineTo(cx + r*0.22, footY + 7);
          ctx.moveTo(cx + r*0.6, footY); ctx.lineTo(cx + r*0.6, footY + 7);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  `
});

/** 2. 🚗🚙 相遇问题「双车公路互动沙盒」(60fps Moving Cars + Draggable Time Slider) */
const MEETING_CARS_HTML = buildTheaterHtml({
  bg: '#FAF7EE',
  bgPattern: 'background-image:linear-gradient(to right,rgba(59,130,246,0.08) 1px,transparent 1px),linear-gradient(to bottom,rgba(59,130,246,0.08) 1px,transparent 1px);background-size:22px 22px;',
  fg: '#1E293B',
  muted: '#475569',
  accent: '#E11D48',
  isLight: true,
  subject: '小学/初中行程',
  title: '双车相遇 · 公路动态沙盒',
  sceneCount: 5,
  stageHtml: '<canvas id="cv"></canvas>',
  controlsHtml: `
    <label class="toy-slider">⏱ 拖动时间 <input type="range" id="slT" min="0" max="300" value="0" /> <span id="valT">0.0 小时</span></label>
    <button class="toy-btn" id="btnRunCars">🚗 发车看相遇！</button>
  `,
  scriptBody: `
    let simT = 0, targetT = 0;
    const totalD = 360, vA = 55, vB = 65;

    const SCENES = [
      {
        sec: 6,
        say: '甲乙两车从相距 360 千米的 A、B 两地同时相向出发，甲每小时 55 千米，乙每小时 65 千米，几小时相遇？',
        formulaHtml: '<span style="color:#0284C7">甲 55 km/h</span> · <span style="color:#E11D48">乙 65 km/h</span> · <span style="color:#D97706">总距 360 km</span>'
      },
      {
        sec: 6.5,
        say: '先发车 1 小时看看！甲车向右开出 55 千米，乙车向左开出 65 千米，两车一小时合力吃掉 120 千米！',
        formulaHtml: '<span style="color:#0284C7">55</span> + <span style="color:#E11D48">65</span> = <span style="color:#D97706">120 km/小时（速度和）</span>'
      },
      {
        sec: 6.5,
        say: '开到第 2 小时！两车合力又吃掉 120 千米，一共拉近 240 千米，中间只剩下最后 120 千米啦！',
        formulaHtml: '<span style="color:#0284C7">2小时甲 110km</span> + <span style="color:#E11D48">乙 130km</span> = <span style="color:#D97706">已近 240km</span>'
      },
      {
        sec: 7,
        say: '第 3 小时整，砰！两车稳稳相遇！用总路程 360 除以速度和 120，正好等于 3 小时！',
        formulaHtml: '<span style="color:#059669">相遇时间 t = 360 ÷ (55 + 65) = 3 小时 ✓</span>'
      },
      {
        sec: 6,
        say: '试着用手指来回拖动下面的时间滑块，观察两车每一刻的位置和剩余距离吧！',
        formulaHtml: '<span style="color:#059669">口诀：相向相遇速度和，总路程 ÷ 速度和 = 时间！</span>'
      }
    ];

    function syncSlider() {
      document.getElementById('slT').value = String(Math.round(simT * 100));
      document.getElementById('valT').textContent = simT.toFixed(1) + ' 小时';
    }

    function onSceneEnter(s) {
      targetT = s === 0 ? 0 : s === 1 ? 1 : s === 2 ? 2 : 3;
    }

    document.getElementById('slT').oninput = (e) => {
      stopPlay();
      targetT = Number(e.target.value) / 100;
      simT = targetT;
      syncSlider();
      const dA = (vA * simT).toFixed(0), dB = (vB * simT).toFixed(0), rem = Math.max(0, totalD - (vA + vB) * simT).toFixed(0);
      formulaEl.innerHTML = '<span style="color:#0284C7">甲行 ' + dA + 'km</span> + <span style="color:#E11D48">乙行 ' + dB + 'km</span> · <span style="color:#D97706">相距 ' + rem + 'km</span>';
    };
    document.getElementById('btnRunCars').onclick = () => {
      simT = 0; targetT = 3;
      if (curScene < 3) goScene(3);
    };

    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    function drawCar(x, y, color, dir, label, labelShiftX) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color;
      rRect(ctx, -22, -14, 44, 16, 6); ctx.fill();
      rRect(ctx, -13, -24, 26, 12, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(dir > 0 ? 2 : -10, -21, 8, 6);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-12, 3, 5, 0, Math.PI*2); ctx.arc(12, 3, 5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = color;
      ctx.font = '700 12px -apple-system,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, labelShiftX || 0, -30);
      ctx.restore();
    }

    function draw(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 360, h = cv.clientHeight || 220;
      if (cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)) {
        cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (Math.abs(targetT - simT) > 0.005) {
        simT += (targetT - simT) * 0.045;
        syncSlider();
      }

      const left = 40, right = w - 40, roadW = right - left, roadY = h * 0.60;

      // Highway surface
      ctx.fillStyle = '#334155';
      rRect(ctx, left - 8, roadY - 12, roadW + 16, 28, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(left, roadY + 2); ctx.lineTo(right, roadY + 2); ctx.stroke();
      ctx.setLineDash([]);

      // Distance traveled bars
      const xA = left + (vA * simT / totalD) * roadW;
      const xB = right - (vB * simT / totalD) * roadW;

      ctx.fillStyle = 'rgba(2,132,199,0.22)';
      ctx.fillRect(left, roadY + 22, Math.max(0, xA - left), 11);
      ctx.fillStyle = 'rgba(225,29,72,0.22)';
      ctx.fillRect(xB, roadY + 22, Math.max(0, right - xB), 11);

      // Hourly milestone ticks
      for (let hr = 1; hr <= 3; hr++) {
        if (simT >= hr - 0.05) {
          const mxA = left + (vA * hr / totalD) * roadW;
          const mxB = right - (vB * hr / totalD) * roadW;
          ctx.fillStyle = '#0284C7';
          ctx.fillRect(mxA - 1, roadY + 18, 2, 17);
          ctx.font = '700 10px -apple-system,sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(hr + 'h', mxA, roadY + 46);
          if (hr < 3) {
            ctx.fillStyle = '#E11D48';
            ctx.fillRect(mxB - 1, roadY + 18, 2, 17);
            ctx.fillText(hr + 'h', mxB, roadY + 46);
          }
        }
      }

      // Cities A & B placed cleanly below the highway endpoints so they NEVER overlap car labels!
      ctx.fillStyle = '#0F172A'; ctx.font = '800 12px -apple-system,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('A 地', left, roadY + 62);
      ctx.fillText('B 地', right, roadY + 62);

      // Remaining gap arrow / Meet banner placed high above car labels
      const remKm = Math.max(0, totalD - (vA + vB) * simT);
      if (remKm > 6) {
        ctx.strokeStyle = '#D97706'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(xA + 20, roadY - 56); ctx.lineTo(xB - 20, roadY - 56); ctx.stroke();
        ctx.fillStyle = '#D97706'; ctx.font = '700 12.5px -apple-system,sans-serif';
        ctx.fillText('还相距 ' + Math.round(remKm) + ' km', (xA + xB)/2, roadY - 64);
      } else {
        const pulse = 1 + Math.sin(now * 0.01) * 0.10;
        ctx.save();
        ctx.translate((xA + xB)/2, roadY - 64);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#059669';
        rRect(ctx, -64, -15, 128, 28, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '800 12.5px -apple-system,sans-serif';
        ctx.fillText('★ 第 3 小时相遇！', 0, 4);
        ctx.restore();
      }

      // Cars with smart anti-collision label separation when approaching meeting point!
      const carAX = Math.min(xA, (xA+xB)/2 - 22);
      const carBX = Math.max(xB, (xA+xB)/2 + 22);
      const sep = Math.max(0, 96 - (carBX - carAX)) * 0.52;
      drawCar(carAX, roadY - 2, '#0284C7', 1, '甲 ' + Math.round(vA * simT) + 'km', -sep);
      drawCar(carBX, roadY - 2, '#E11D48', -1, '乙 ' + Math.round(vB * simT) + 'km', sep);

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  `
});

/** 3. 📐 直角三角形斜边高「等面积法 + 同色公式联动 + 边长滑块」(3Blue1Brown Style) */
const GEOMETRY_ALTITUDE_HTML = buildTheaterHtml({
  bg: '#0D1526',
  bgPattern: 'background-image:linear-gradient(to right,rgba(56,189,248,0.05) 1px,transparent 1px),linear-gradient(to bottom,rgba(56,189,248,0.05) 1px,transparent 1px);background-size:26px 26px;',
  fg: '#F1F5F9',
  muted: '#94A3B8',
  accent: '#FF4D6D',
  subject: '初中几何',
  title: '直角三角形斜边高 · 等面积法',
  sceneCount: 5,
  stageHtml: '<canvas id="cv"></canvas>',
  controlsHtml: `
    <label class="toy-slider"><span style="color:#38BDF8">直角边 a</span> <input type="range" id="slA" min="3" max="12" value="6" /> <span id="valA">6</span></label>
    <label class="toy-slider"><span style="color:#34D399">直角边 b</span> <input type="range" id="slB" min="4" max="12" value="8" /> <span id="valB">8</span></label>
  `,
  scriptBody: `
    let sideA = 6, sideB = 8;
    let drawProg = 0, auxProg = 0, areaAlpha = 0, targetAux = 0, targetArea = 0;
    let hotKey = null;

    const getC = () => Math.hypot(sideA, sideB);
    const getH = () => (sideA * sideB) / getC();

    function makeSym(key, color, text) {
      return '<span class="sym" data-k="' + key + '" style="color:' + color + ';background:' + color + '22">' + text + '</span>';
    }

    const SCENES = [
      {
        sec: 6,
        say: '直角三角形两条直角边分别是 6 和 8，要求斜边上的高 CD。别去死算相似三角形，一招等面积法 5 秒秒杀！',
        formulaHtml: ''
      },
      {
        sec: 6.5,
        say: '第一步，用勾股定理先算出金色的斜边 AB：6 的平方加 8 的平方等于 100，开根号得斜边等于 10。',
        formulaHtml: ''
      },
      {
        sec: 7,
        say: '第二步，从直角顶点 C 向斜边画出红色虚线高 CD。点击下面彩色符号，看看图上哪条边在发光！',
        formulaHtml: ''
      },
      {
        sec: 7.5,
        say: '第三步，看这同一块发光面积：用两直角边相乘除以 2 是 24，用斜边 10 乘以高 CD 除以 2 也一定是 24！',
        formulaHtml: ''
      },
      {
        sec: 6.5,
        say: '立刻解出斜边高 CD 等于 4.8！拖动下方滑块改变两条直角边，亲自验证万能公式 a 乘 b 除以 c！',
        formulaHtml: ''
      }
    ];

    function updateFormulas() {
      const c = getC(), h = getH(), area = (sideA * sideB) / 2;
      const cStr = Number.isInteger(c) ? String(c) : c.toFixed(2);
      const hStr = h.toFixed(2).replace(/\\.00$/, '').replace(/(\\.\\d)0$/, '$1');
      if (curScene === 0) {
        formulaEl.innerHTML = makeSym('a','#38BDF8','AC = '+sideA) + ' · ' + makeSym('b','#34D399','BC = '+sideB) + ' · ' + makeSym('h','#FF4D6D','求斜边高 CD');
      } else if (curScene === 1) {
        formulaEl.innerHTML = makeSym('c','#FBBF24','斜边 AB = √('+sideA+'² + '+sideB+'²) = '+cStr);
      } else if (curScene === 2) {
        formulaEl.innerHTML = '作辅助高 ' + makeSym('h','#FF4D6D','CD ⊥ AB') + ' · <span style="color:#94A3B8;font-size:12.5px">(点彩色字联动发光)</span>';
      } else if (curScene === 3) {
        formulaEl.innerHTML = '½ × ' + makeSym('a','#38BDF8',String(sideA)) + ' × ' + makeSym('b','#34D399',String(sideB)) + ' = ½ × ' + makeSym('c','#FBBF24',cStr) + ' × ' + makeSym('h','#FF4D6D','CD') + ' = ' + area;
      } else {
        formulaEl.innerHTML = makeSym('h','#FF4D6D','CD = ('+sideA+'×'+sideB+') ÷ '+cStr+' = '+hStr) + ' ✓';
      }
      formulaEl.querySelectorAll('.sym').forEach(el => {
        el.onmouseenter = () => { hotKey = el.dataset.k; el.classList.add('hot'); };
        el.onmouseleave = () => { hotKey = null; el.classList.remove('hot'); };
        el.onclick = () => { hotKey = hotKey === el.dataset.k ? null : el.dataset.k; };
      });
    }

    function onSceneEnter(s) {
      if (s === 0) drawProg = 0;
      targetAux = s >= 2 ? 1 : 0;
      targetArea = s >= 3 ? 1 : 0;
      updateFormulas();
    }

    document.getElementById('slA').oninput = (e) => { sideA = Number(e.target.value); document.getElementById('valA').textContent = sideA; updateFormulas(); };
    document.getElementById('slB').oninput = (e) => { sideB = Number(e.target.value); document.getElementById('valB').textContent = sideB; updateFormulas(); };

    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    function drawSeg(x1, y1, x2, y2, prog, color, width, dashed, label, labelOffX, labelOffY, isHot) {
      if (prog <= 0.01) return;
      const ex = x1 + (x2 - x1) * prog, ey = y1 + (y2 - y1) * prog;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = isHot ? width + 3 : width;
      ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([7, 5]);
      if (isHot) { ctx.shadowColor = color; ctx.shadowBlur = 14; }
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.setLineDash([]); ctx.shadowBlur = 0;
      if (prog > 0.75 && label) {
        ctx.fillStyle = color;
        ctx.font = (isHot ? '800 14.5px' : '700 13px') + ' -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, (x1+x2)/2 + labelOffX, (y1+y2)/2 + labelOffY);
      }
      ctx.restore();
    }

    function draw(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 360, h = cv.clientHeight || 220;
      if (cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)) {
        cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      drawProg = Math.min(1, drawProg + 0.03);
      auxProg += (targetAux - auxProg) * 0.08;
      areaAlpha += (targetArea - areaAlpha) * 0.07;

      const scale = Math.min((w - 110) / Math.max(sideB, 6), (h - 68) / Math.max(sideA, 6), 22);
      const cx = (w - sideB * scale) / 2;
      const cy = (h + sideA * scale) / 2;
      const ax = cx, ay = cy - sideA * scale;
      const bx = cx + sideB * scale, by = cy;

      // Foot of altitude D from C onto AB
      const dx = bx - ax, dy = by - ay;
      const tProj = ((cx - ax)*dx + (cy - ay)*dy) / (dx*dx + dy*dy);
      const fx = ax + tProj * dx, fy = ay + tProj * dy;

      // Glowing shared area fill (label placed cleanly in lower-right inner pocket away from altitude CD!)
      if (areaAlpha > 0.02) {
        ctx.fillStyle = 'rgba(56,189,248,' + (0.14 * areaAlpha + Math.sin(now*0.004)*0.03*areaAlpha) + ')';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#E2E8F0'; ctx.globalAlpha = areaAlpha;
        ctx.font = '700 12.5px -apple-system,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('面积 S = ' + ((sideA*sideB)/2), cx + sideB * scale * 0.56, cy - 12);
        ctx.globalAlpha = 1;
      }

      // Right-angle square at C
      ctx.strokeStyle = 'rgba(241,245,249,0.5)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(cx, cy - 12, 12, 12);

      const cStr = Number.isInteger(getC()) ? String(getC()) : getC().toFixed(2);
      const hStr = getH().toFixed(2).replace(/\\.00$/, '').replace(/(\\.\\d)0$/, '$1');

      drawSeg(cx, cy, ax, ay, Math.min(1, drawProg * 2), '#38BDF8', 3, false, 'AC = ' + sideA, -34, 4, hotKey === 'a');
      drawSeg(cx, cy, bx, by, Math.min(1, Math.max(0, drawProg * 2 - 0.3)), '#34D399', 3, false, 'BC = ' + sideB, 0, 22, hotKey === 'b');
      drawSeg(ax, ay, bx, by, Math.min(1, Math.max(0, drawProg * 2 - 0.6)), '#FBBF24', 3, false, 'AB = ' + cStr, 30, -12, hotKey === 'c');
      drawSeg(cx, cy, fx, fy, auxProg, '#FF4D6D', 2.8, true, 'CD = ' + hStr, 26, -10, hotKey === 'h');

      // Vertices
      [['A',ax,ay,-12,-8],['B',bx,by,14,4],['C',cx,cy,-14,14]].forEach(([lbl,px,py,ox,oy]) => {
        ctx.fillStyle = '#F1F5F9'; ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI*2); ctx.fill();
        ctx.font = '800 13px -apple-system,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(lbl, px + ox, py + oy);
      });
      if (auxProg > 0.6) {
        ctx.fillStyle = '#FF4D6D'; ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI*2); ctx.fill();
        ctx.font = '800 13px -apple-system,sans-serif'; ctx.fillText('D', fx + 12, fy - 10);
      }

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  `
});

/** 4. 🎸 吉他 C → Am 保留指物理滑移 + 琴弦振动 + 真实原声发声剧场 */
const GUITAR_ANCHOR_HTML = buildTheaterHtml({
  bg: '#12131A',
  bgPattern: 'background-image:radial-gradient(circle at 50% 20%,rgba(250,45,72,0.10),transparent 52%);',
  fg: '#F8FAFC',
  muted: '#94A3B8',
  accent: '#FA2D48',
  subject: '吉他技巧',
  title: 'C → Am 保留指物理滑移演示',
  sceneCount: 4,
  stageHtml: '<canvas id="cv"></canvas>',
  controlsHtml: `
    <button class="toy-btn" id="btnToggleChord">🎸 亲手切换 C ↔ Am（带真琴原声）</button>
  `,
  scriptBody: `
    let chordTarget = 0; // 0 = C, 1 = Am
    let glide = 0;
    let strumEnergy = 0;

    const C_MIDI = [48, 52, 55, 60, 64]; // C3 E3 G3 C4 E4
    const AM_MIDI = [45, 52, 57, 60, 64]; // A2 E3 A3 C4 E4

    function triggerStrum(toAm) {
      strumEnergy = 1;
      postParent({ type: 'fretglow:playChord', notes: toAm ? AM_MIDI : C_MIDI });
    }

    const SCENES = [
      {
        sec: 6.5,
        say: '从 C 和弦换到 A 小调和弦，千万别把三根手指全部抬起来！看指板上绿色食指和蓝色中指，它们是共用保留指。',
        formulaHtml: '<span style="color:#34D399">🔒 食指(2弦1品)</span> + <span style="color:#38BDF8">🔒 中指(4弦2品)</span> 全程钉死不动！'
      },
      {
        sec: 7,
        say: '仔细看橙色无名指的运动轨迹！它从 5 弦 3 品轻轻一收，沿着弧线钻进中指正下方的 3 弦 2 品！',
        formulaHtml: '<span style="color:#FBBF24">仅移动 3 指：5弦3品 ↷ 3弦2品（提速 3 倍！）</span>'
      },
      {
        sec: 6.5,
        say: '听一下这两个和弦无缝衔接的原声对比：一二指纹丝不动，三指一落，A 小调瞬间丝滑发声不断拍！',
        formulaHtml: '<span style="color:#FA2D48">C 大三和弦</span> ⇄ <span style="color:#34D399">Am 小三和弦（零断拍）</span>'
      },
      {
        sec: 6,
        say: '点下面按钮亲手来回切换 C 和 Am，边看无名指的滑移轨迹，边听真实吉他原声！',
        formulaHtml: '<span style="color:#34D399">练琴口诀：一二指像钉子钉死，只动三指钻中指肚皮下！</span>'
      }
    ];

    function onSceneEnter(s) {
      if (s === 0) { chordTarget = 0; triggerStrum(false); }
      else if (s === 1) { chordTarget = 1; setTimeout(() => triggerStrum(true), 450); }
      else if (s === 2) { chordTarget = 0; triggerStrum(false); setTimeout(() => { chordTarget = 1; triggerStrum(true); }, 1800); }
    }

    document.getElementById('btnToggleChord').onclick = () => {
      chordTarget = chordTarget === 0 ? 1 : 0;
      triggerStrum(chordTarget === 1);
      document.getElementById('btnToggleChord').textContent = chordTarget === 1 ? '🎸 当前 Am · 点切回 C 和弦' : '🎸 当前 C · 点切到 Am 和弦';
    };

    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    function draw(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 360, h = cv.clientHeight || 220;
      if (cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)) {
        cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      glide += (chordTarget - glide) * 0.075;
      if (strumEnergy > 0.01) strumEnergy *= 0.94; else strumEnergy = 0;

      const padL = 46, padR = 24;
      const boardH = Math.min(220, Math.max(145, h - 62));
      const top = Math.max(22, (h - boardH - 20) / 2);
      const boardW = Math.min(500, w - padL - padR);
      const startX = (w - boardW) / 2 + 8;
      const frets = 4;
      const fretW = boardW / frets;

      // Rosewood fretboard
      ctx.fillStyle = '#241B18';
      rRect(ctx, startX, top, boardW, boardH, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();

      // Nut
      ctx.fillStyle = '#F1E8D6';
      ctx.fillRect(startX - 3, top, 6, boardH);

      // Frets
      for (let f = 1; f <= frets; f++) {
        const fx = startX + f * fretW;
        ctx.strokeStyle = 'rgba(226,232,240,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(fx, top); ctx.lineTo(fx, top + boardH); ctx.stroke();
        ctx.fillStyle = '#94A3B8'; ctx.font = '600 11px -apple-system,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(f + '品', fx - fretW/2, top + boardH + 16);
      }

      const strY = (sIdx) => top + 16 + (sIdx - 1) * ((boardH - 32) / 5);
      const fretX = (fNum) => startX + (fNum - 0.5) * fretW;

      // 6 vibrating strings (1=top high E .. 6=bottom low E)
      for (let s = 1; s <= 6; s++) {
        const y = strY(s);
        ctx.fillStyle = '#94A3B8'; ctx.font = '600 11px -apple-system,sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(s + '弦', startX - 10, y + 4);
        ctx.strokeStyle = s === 6 ? 'rgba(255,255,255,0.22)' : 'rgba(248,250,252,0.75)';
        ctx.lineWidth = 1 + s * 0.25;
        ctx.beginPath();
        const amp = s === 6 ? 0 : strumEnergy * (4.5 - s * 0.4) * Math.sin(now * 0.09 + s);
        ctx.moveTo(startX, y);
        ctx.quadraticCurveTo(startX + boardW/2, y + amp, startX + boardW, y);
        ctx.stroke();
      }

      // Dashed Bezier path for Finger 3
      const p0x = fretX(3), p0y = strY(5);
      const p1x = fretX(2), p1y = strY(3);
      const cpx = fretX(2.85), cpy = strY(3.6);
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.quadraticCurveTo(cpx, cpy, p1x, p1y); ctx.stroke();
      ctx.restore();

      // Anchor Finger 1 (label ABOVE) & Finger 2 (label BELOW so it NEVER touches gliding Finger 3 on string 3!)
      const pulse = 1 + Math.sin(now * 0.005) * 0.08;
      [
        [fretX(1), strY(2), '#34D399', '1指', '🔒', -17],
        [fretX(2), strY(4), '#38BDF8', '2指', '🔒', 23],
      ].forEach(([x, y, col, lbl, lock, lblOffY]) => {
        ctx.fillStyle = col + '28';
        ctx.beginPath(); ctx.arc(x, y, 18 * pulse, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, 12.5, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#0B1220'; ctx.font = '800 10.5px -apple-system,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(lbl, x, y + 3.5);
        ctx.fillStyle = col; ctx.font = '700 10px -apple-system,sans-serif';
        ctx.fillText(lock + '不动', x, y + lblOffY);
      });

      // Gliding Finger 3 along quadratic Bezier!
      const t = glide;
      const f3x = (1-t)*(1-t)*p0x + 2*(1-t)*t*cpx + t*t*p1x;
      const f3y = (1-t)*(1-t)*p0y + 2*(1-t)*t*cpy + t*t*p1y;
      ctx.save();
      ctx.shadowColor = '#FBBF24'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath(); ctx.arc(f3x, f3y, 13.5, 0, Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0B1220'; ctx.font = '800 11px -apple-system,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('3指', f3x, f3y + 3.5);
      ctx.restore();

      // Active chord watermark
      ctx.fillStyle = 'rgba(248,250,252,0.16)';
      ctx.font = '900 32px -apple-system,sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(glide > 0.5 ? 'Am' : 'C', startX + boardW - 12, top + 38);

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  `
});

export const INTERACTIVE_SHOWCASE_THEATERS: BoardLesson[] = [
  {
    id: 'theater-chicken-rabbit',
    version: 2,
    mode: 'stem',
    subject: '小学数学',
    title: '鸡兔同笼 · 吹哨抬脚魔法剧场',
    recommendedStyle: 'chalk',
    problemStatement: '今有鸡兔同笼，上有 35 头，下有 94 足，问鸡、兔各几何？',
    keyInsight: '让全部动物「吹哨抬起 2 只脚」，剩下的脚全是兔子的！',
    finalAnswer: '兔 12 只，鸡 23 只。',
    memoryTip: '口诀：兔 = (总脚数 − 2 × 总头数) ÷ 2',
    tutorGuide: {
      givenItems: [
        { label: '总头数', value: '35 个（鸡+兔总数）' },
        { label: '总脚数', value: '94 只' },
        { label: '常识', value: '1只鸡 2只脚，1只兔 4只脚' },
      ],
      targetGoal: '算出笼子里鸡和兔各有多少只',
      metaphor: '想象吹一声哨子，让笼子里所有鸡和兔都「抬起 2 只脚」！鸡没脚站了全坐地上，每只兔子地上还剩 2 只脚！',
      steps: [
        {
          stepNo: 1,
          title: '吹哨抬脚：一共抬起了多少只脚？',
          formula: '35 × 2 = 70（只脚）',
          plainExplain: '不管鸡还是兔，35 个小动物每人抬起 2 只脚，一共抬起了 70 只脚。',
          why: '先把鸡和兔的脚数拉平，就能一眼看出“多出来的脚”全是兔子的！',
        },
        {
          stepNo: 2,
          title: '地上还剩多少只脚？',
          formula: '94 − 70 = 24（只脚）',
          plainExplain: '原来一共有 94 只脚，抬起 70 只后，地上还稳稳站着 24 只脚。',
          why: '鸡只有 2 只脚全抬起来了，所以地上剩下的 24 只脚全都是兔子留下的！',
        },
        {
          stepNo: 3,
          title: '算出兔子的只数',
          formula: '24 ÷ (4 − 2) = 12（只兔）',
          plainExplain: '每只兔子地上还剩 2 只脚，24 只脚里每 2 只算 1 只兔子，刚好 12 只兔。',
          why: '一只兔比一只鸡多 2 只脚，剩下的脚数除以 2 就是兔子数量。',
        },
        {
          stepNo: 4,
          title: '算出鸡的只数',
          formula: '35 − 12 = 23（只鸡）',
          plainExplain: '总头数是 35，减掉 12 只兔子，剩下的 23 只就全是鸡啦！',
        },
      ],
      verifyCheck: '23 只鸡 × 2 = 46 只脚，12 只兔 × 4 = 48 只脚，46 + 48 = 94 只脚 ✓ 完全对上了！',
      commonPitfall: '记住：用「假设全是鸡」算出来的答案，第一步得到的是【兔子】数量，不是鸡的数量！',
      visual: {
        kind: 'bar_model',
        caption: '总脚数 94 只的拆分图',
        bars: [
          { label: '抬起的脚 (35×2)', value: 70, display: '70 只脚', color: 'blue', note: '每只动物抬2只' },
          { label: '地上剩下的脚', value: 24, display: '24 只脚', color: 'orange', note: '全归兔子 → 24÷2=12只兔' },
        ],
        footerNote: '70 + 24 = 94 只脚 → 12 只兔、23 只鸡',
      },
    },
    htmlCode: CHICKEN_RABBIT_HTML,
    quickCheck: {
      question: '如果笼子里有 20 个头、54 只脚，吹哨抬脚后地上还剩几只脚？有几只兔？',
      hint: '先算 20 × 2 = 40 只脚抬起',
      answer: '还剩 54 − 40 = 14 只脚，14 ÷ 2 = 7 只兔，13 只鸡！',
    },
  },
  {
    id: 'theater-meeting-cars',
    version: 2,
    mode: 'stem',
    subject: '小学/初中行程',
    title: '双车相遇 · 公路互动时间滑块',
    recommendedStyle: 'notebook',
    problemStatement: '甲乙两车从相距 360 千米的 A、B 两地同时相向出发，甲 55 km/h，乙 65 km/h，几小时相遇？',
    keyInsight: '相向而行时，两车每小时合力把距离缩短一个「速度和」！',
    finalAnswer: '3 小时相遇（甲行 165 km，乙行 195 km）。',
    memoryTip: '口诀：相向相遇速度和，总路程 ÷ 速度和 = 相遇时间！',
    tutorGuide: {
      givenItems: [
        { label: '两地距离', value: '360 千米' },
        { label: '甲车速度', value: '55 千米/时' },
        { label: '乙车速度', value: '65 千米/时' },
      ],
      targetGoal: '算出两车同时面对面出发，几小时后相遇',
      metaphor: '两辆车面对面开，就像两个人合吃一块 360 克的大蛋糕：甲每小时吃 55 克，乙每小时吃 65 克，两人合起来每小时吃 120 克！',
      steps: [
        {
          stepNo: 1,
          title: '先算两车每小时一共靠近多少（速度和）',
          formula: '55 + 65 = 120（千米/时）',
          plainExplain: '甲车向前跑 55 千米，乙车同时迎面跑 65 千米，它们每过 1 小时距离就缩短 120 千米。',
          why: '面对面开是双方合力缩短距离，所以速度要相加！',
        },
        {
          stepNo: 2,
          title: '总路程 ÷ 速度和 = 相遇时间',
          formula: '360 ÷ 120 = 3（小时）',
          plainExplain: '总距离 360 千米，每小时合力跑完 120 千米，360 里刚好有 3 个 120，所以 3 小时相遇。',
        },
        {
          stepNo: 3,
          title: '顺手算出各自走了多远',
          formula: '甲：55 × 3 = 165 km ｜ 乙：65 × 3 = 195 km',
          plainExplain: '两车出发时间相同，都是开了 3 小时，分别乘以各自速度就能算出各走的路程。',
        },
      ],
      verifyCheck: '甲走的 165 km + 乙走的 195 km = 360 km ✓ 刚好在路上碰头！',
      commonPitfall: '面对面「相遇」用速度【加】；同方向「追及」才用速度【减】，千万别搞反！',
      visual: {
        kind: 'bar_model',
        caption: '3 小时相遇时两车路程对比',
        bars: [
          { label: '甲车路程 (55×3)', value: 165, display: '165 千米', color: 'blue' },
          { label: '乙车路程 (65×3)', value: 195, display: '195 千米', color: 'orange', note: '比甲多走 30 km' },
        ],
        footerNote: '165 + 195 = 360 千米（总路程）',
      },
    },
    htmlCode: MEETING_CARS_HTML,
    quickCheck: {
      question: '相遇时，乙车比甲车一共多走了多少千米？',
      hint: '每小时多走 65 − 55 = 10 千米',
      answer: '多走 30 千米（10 × 3 = 30）！',
    },
  },
  {
    id: 'theater-geo-altitude',
    version: 2,
    mode: 'stem',
    subject: '初中几何',
    title: '直角三角形斜边高 · 等面积法联动',
    recommendedStyle: 'lab',
    problemStatement: '在 Rt△ABC 中，∠C = 90°，AC = 6，BC = 8，求斜边 AB 上的高 CD。',
    keyInsight: '同一块面积用「两直角边」和「斜边×高」算一定相等！',
    finalAnswer: 'CD = 24/5 = 4.8。',
    memoryTip: '秒杀公式：斜边高 h = (直角边 a × 直角边 b) ÷ 斜边 c！',
    tutorGuide: {
      givenItems: [
        { label: '直角边 AC', value: '6' },
        { label: '直角边 BC', value: '8' },
        { label: '角 C', value: '90°（直角）' },
      ],
      targetGoal: '求斜边 AB 上的高 CD 的长度',
      metaphor: '同一块三角形披萨，不管你横着量面积（两直角边相乘÷2），还是翻过来按斜边量面积（斜边×高÷2），披萨大小绝对一模一样！',
      steps: [
        {
          stepNo: 1,
          title: '先用勾股定理算出斜边 AB 的长度',
          formula: 'AB = √(6² + 8²) = √(36 + 64) = √100 = 10',
          plainExplain: '6、8、10 是最常见的勾股数，两条直角边是 6 和 8，斜边一定是 10。',
        },
        {
          stepNo: 2,
          title: '用两条直角边算出三角形面积',
          formula: '面积 = 6 × 8 ÷ 2 = 24',
          plainExplain: '直角三角形两条直角边互相垂直，直接当底和高，面积刚好是 24。',
        },
        {
          stepNo: 3,
          title: '反过来用「斜边 × 高 ÷ 2 = 24」算出高 CD',
          formula: '10 × CD ÷ 2 = 24 → 5 × CD = 24 → CD = 4.8',
          plainExplain: '同一块面积也是 24，既然底（斜边）是 10，那高 CD 就是 24 × 2 ÷ 10 = 4.8！',
          why: '这招叫「等面积法」，不用学复杂相似三角形，小学五年级也能秒解！',
        },
      ],
      verifyCheck: '用斜边算面积：10 × 4.8 ÷ 2 = 24，和 6 × 8 ÷ 2 = 24 ✓ 完全相等！',
      commonPitfall: '别直接拿 24 ÷ 10 = 2.4！三角形面积公式里有个「÷2」，反求高记得先把面积 ×2（或者直接记 6×8÷10=4.8）。',
      visual: {
        kind: 'geometry',
        caption: '直角三角形等面积法图解',
        shape: 'right_triangle',
        aLabel: 'AC = 6',
        bLabel: 'BC = 8',
        cLabel: 'AB = 10',
        hLabel: '高 CD = 4.8',
        highlightFormula: '6 × 8 = 10 × CD → CD = 4.8',
      },
    },
    htmlCode: GEOMETRY_ALTITUDE_HTML,
    quickCheck: {
      question: '把上面滑块拖到直角边 3 和 4，斜边高是多少？',
      hint: '3 × 4 ÷ 5',
      answer: '2.4（即 12/5）！',
    },
  },
  {
    id: 'theater-guitar-anchor',
    version: 2,
    mode: 'guitar',
    subject: '吉他技巧',
    title: 'C → Am 保留指物理滑移 + 真琴原声',
    recommendedStyle: 'chalk',
    problemStatement: '如何做到从 C 和弦切换到 Am 和弦一拍不断、丝滑零停顿？',
    keyInsight: '食指与中指全程像钉子一样钉死，只把无名指滑进 3 弦 2 品！',
    finalAnswer: '食指（2弦1品）+ 中指（4弦2品）不抬，3指从 5弦3品 滑到 3弦2品。',
    memoryTip: '口诀：一二指钉死不动，三指钻中指肚皮下！',
    tutorGuide: {
      givenItems: [
        { label: '起始和弦', value: 'C 和弦（食指2弦1品、中指4弦2品、无名指5弦3品）' },
        { label: '目标和弦', value: 'Am 和弦（食指2弦1品、中指4弦2品、无名指3弦2品）' },
      ],
      targetGoal: '做到 C → Am 换和弦零停顿、不断拍',
      metaphor: '新手换和弦慢是因为每次都把 3 根手指全部抬飞再重新找位置！其实 C 和 Am 有两根手指位置完全一样，就像“钉子”钉在指板上根本不用动！',
      steps: [
        {
          stepNo: 1,
          title: '先按稳 C 和弦（三根手指立起来）',
          formula: '食指→2弦1品 ｜ 中指→4弦2品 ｜ 无名指→5弦3品',
          plainExplain: '用指尖垂直按弦，靠近品丝左侧，确保 1 弦和 3 弦空弦清脆不闷音。',
        },
        {
          stepNo: 2,
          title: '钉死食指和中指，只抬起无名指',
          formula: '食指不动 ✓ ｜ 中指不动 ✓ ｜ 只动无名指！',
          plainExplain: '准备换 Am 时，千万别松开食指和中指，它们俩已经就在 Am 的正确格子上啦！',
          why: '少移动 2 根手指，换和弦速度立刻快 3 倍，还绝对不会按歪！',
        },
        {
          stepNo: 3,
          title: '无名指自然收进中指正下方的 3 弦 2 品',
          formula: '无名指：5弦3品 → 3弦2品（紧贴中指下方）',
          plainExplain: '无名指往里一收，刚好落到 3 弦 2 品，右手立刻扫 5–1 弦，Am 和弦无缝接上！',
        },
      ],
      verifyCheck: '从 5 弦往 1 弦逐根慢拨，听听每根弦是不是清脆响亮、没有“哒哒”闷音。',
      commonPitfall: '常见毛病：手掌贴死琴颈导致无名指碰到 2 弦闷音；记得手腕微微往前送，让指尖立起来！',
      visual: {
        kind: 'guitar_chords',
        caption: 'C → Am 标准指板对照',
        chords: [
          { name: 'C', tip: '食指2弦1品、中指4弦2品按稳' },
          { name: 'Am', tip: '一二指不动，无名指移3弦2品' },
        ],
        practiceTip: '开 60 BPM 节拍器，每 4 拍换一次，练 3 分钟就能形成肌肉记忆！',
      },
    },
    htmlCode: GUITAR_ANCHOR_HTML,
    quickCheck: {
      question: '从 Am 再换到 Fmaj7 时，哪根手指依然可以当「保留指」不动？',
      hint: '看看 2 弦 1 品是谁',
      answer: '食指（2 弦 1 品）依然全程不动！',
    },
  },
  {
    id: 'theater-physics-circuit',
    version: 3,
    mode: 'stem',
    subject: '初中物理',
    title: '串联电路欧姆定律与分压',
    recommendedStyle: 'whiteboard',
    problemStatement: '电源电压 U = 6V，将电阻 R₁ = 10Ω 和 R₂ = 5Ω 串联接入电路，求电路中的总电流 I，以及 R₁、R₂ 两端的电压 U₁、U₂ 各是多少？',
    keyInsight: '串联电路“电流处处相等”，先算总电阻 R总 = R₁ + R₂，再用欧姆定律一步求全！',
    finalAnswer: '总电流 I = 0.4 A；R₁ 两端电压 U₁ = 4 V，R₂ 两端电压 U₂ = 2 V。',
    memoryTip: '口诀：串联电流一条路，电阻相加再求 I，分压按电阻成正比！',
    tutorGuide: {
      givenItems: [
        { label: '电源电压', value: 'U = 6 V' },
        { label: '电阻 R₁', value: '10 Ω' },
        { label: '电阻 R₂', value: '5 Ω（与 R₁ 串联）' },
      ],
      targetGoal: '求出总电流 I，以及 R₁、R₂ 各自两端的电压 U₁、U₂',
      metaphor: '串联电路就像一条单行隧道，水（电流）必须依次穿过两个窄卡口（电阻），所以经过两处的流量完全一样，总阻力等于两处阻力相加！',
      steps: [
        {
          stepNo: 1,
          title: '先算串联总电阻 R总',
          formula: 'R总 = R₁ + R₂ = 10 + 5 = 15（Ω）',
          plainExplain: '两个电阻首尾相连串在同一条路上，总阻碍作用就是直接把两个电阻值加起来，一共 15 欧姆。',
          why: '串联电路总电阻等于各分电阻之和。',
        },
        {
          stepNo: 2,
          title: '用欧姆定律求总电流 I',
          formula: 'I = U ÷ R总 = 6 ÷ 15 = 0.4（A）',
          plainExplain: '用电源总电压 6 V 除以总电阻 15 Ω，得到整条串联电路里的电流是 0.4 安培，经过 R₁ 和 R₂ 的电流都是 0.4 A。',
          why: '记住核心公式 I = U ÷ R，串联处处电流相等。',
        },
        {
          stepNo: 3,
          title: '分别算 R₁ 和 R₂ 的分压',
          formula: 'U₁ = I × R₁ = 0.4 × 10 = 4 V；U₂ = I × R₂ = 0.4 × 5 = 2 V',
          plainExplain: '把同一电流 0.4 A 分别乘以各自的电阻：R₁ 电阻大（10 Ω）分走 4 V，R₂ 电阻小（5 Ω）分走 2 V。',
          why: '串联分压规律：电阻越大，分到的电压越大！',
        },
      ],
      verifyCheck: '把两段电压加起来：U₁ + U₂ = 4 V + 2 V = 6 V，正好等于电源电压 U = 6 V，100% 吻合！',
      commonPitfall: '千万别拿电源总电压 6 V 直接除以单个电阻 10 Ω 当串联总电流！必须先相加求总电阻。',
      visual: {
        kind: 'physics_circuit',
        caption: '串联电路原理与分压图解',
        topology: 'series',
        voltageLabel: '电源 U = 6V',
        components: [
          { name: 'R₁', value: '10Ω', extra: 'U₁ = 4V' },
          { name: 'R₂', value: '5Ω', extra: 'U₂ = 2V' },
        ],
        summaryFormula: 'R总 = 10 + 5 = 15Ω → I = 6 ÷ 15 = 0.4A → U₁ + U₂ = 6V',
      },
    },
    quickCheck: {
      question: '如果电源电压换成 9 V，R₁ = 10 Ω、R₂ = 20 Ω 串联，电路总电流 I 是多少？',
      hint: '先算 R总 = 10 + 20',
      answer: 'R总 = 30 Ω，I = 9 ÷ 30 = 0.3 A！',
    },
  },
  {
    id: 'theater-chem-kmno4',
    version: 3,
    mode: 'stem',
    subject: '初中化学',
    title: '高锰酸钾制氧气配平与计算',
    recommendedStyle: 'whiteboard',
    problemStatement: '实验室加热 31.6 克高锰酸钾（KMnO₄）制取氧气，请写出配平后的规范化学方程式，并计算最多能生成多少克氧气？（相对原子质量：K=39，Mn=55，O=16）',
    keyInsight: '先配平写全等号、加热条件 △ 和气体符号 ↑，再列相对分子质量比例式一步秒解！',
    finalAnswer: '2KMnO₄ =△= K₂MnO₄ + MnO₂ + O₂↑；最多生成氧气 3.2 克。',
    memoryTip: '口诀：一写二配三标条件，质量比别忘乘前面大系数！',
    tutorGuide: {
      givenItems: [
        { label: '反应物', value: '高锰酸钾 KMnO₄，质量 31.6 g' },
        { label: '反应条件', value: '加热（△）' },
        { label: '原子质量', value: 'K=39，Mn=55，O=16' },
      ],
      targetGoal: '写出国内课本规范配平方程式，并算出最多生成的 O₂ 质量',
      metaphor: '化学配平就像给积木做清点：反应前后积木拆开重组，但钾、锰、氧每种积木块数一个都不能多、一个也不能少！',
      steps: [
        {
          stepNo: 1,
          title: '写规范方程式并核对原子配平',
          formula: '2KMnO₄ =△= K₂MnO₄ + MnO₂ + O₂↑',
          plainExplain: '右边 K₂MnO₄ 有 2 个 K，所以左边 KMnO₄ 前面配系数 2；数两边：左边 2K、2Mn、8O，右边 2K、(1+1)=2Mn、(4+2+2)=8O，完全守恒！',
          why: '国内课本必须用等号（═）并标明加热条件 △ 和气体符号 ↑。',
        },
        {
          stepNo: 2,
          title: '算出反应物与氧气的相对质量比',
          formula: '2 × KMnO₄ = 2 × (39 + 55 + 4 × 16) = 2 × 158 = 316；O₂ = 2 × 16 = 32',
          plainExplain: '1 份高锰酸钾是 158，因为前面配了系数 2，所以 2 份一共是 316；对应生成 1 份氧气是 32。',
          why: '每分解 316 份质量的高锰酸钾，恰好放出 32 份质量的氧气。',
        },
        {
          stepNo: 3,
          title: '列比例式求出生成氧气质量 x',
          formula: '316 ÷ 31.6 = 32 ÷ x → x = 31.6 × 32 ÷ 316 = 3.2（克）',
          plainExplain: '仔细看数字巧合：实际用的 31.6 克刚好是 316 的十分之一，所以生成的氧气也刚好是 32 的十分之一，就是 3.2 克！',
          why: '先约分再乘除，口算就能得出结果还不出错。',
        },
      ],
      verifyCheck: '代回比例检验：31.6 ÷ 316 = 0.1，3.2 ÷ 32 = 0.1，左右比值完全一致；方程式条件 △ 与 ↑ 齐全！',
      commonPitfall: '最易踩的两大坑：① 算相对质量时漏乘系数 2（用 158 代替 316 导致答案错一倍）；② 忘记标加热条件 △ 或氧气符号 ↑。',
      visual: {
        kind: 'chem_equation',
        caption: '高锰酸钾加热分解（人教版规范）',
        reactants: [{ coef: '2', formula: 'KMnO₄', name: '高锰酸钾' }],
        condition: '△（加热）',
        products: [
          { coef: '', formula: 'K₂MnO₄', name: '锰酸钾' },
          { coef: '', formula: 'MnO₂', name: '二氧化锰' },
          { coef: '', formula: 'O₂', name: '氧气', mark: '↑' },
        ],
        atomCheck: '原子守恒核对：左 2K、2Mn、8O = 右 2K、2Mn、8O ✅',
        massRatioNote: '质量比 316 : 32 → 31.6g 高锰酸钾生成 3.2g 氧气',
      },
    },
    quickCheck: {
      question: '如果只加热 15.8 克高锰酸钾，最多能制取多少克氧气？',
      hint: '15.8 是 31.6 的一半',
      answer: '1.6 克氧气！',
    },
  },
  {
    id: 'theater-math-parabola',
    version: 3,
    mode: 'stem',
    subject: '初中数学',
    title: '二次函数抛物线 · 顶点与交点',
    recommendedStyle: 'whiteboard',
    problemStatement: '已知二次函数 y = x² − 2x − 3，求它的顶点坐标、对称轴，以及抛物线与 x 轴、y 轴的交点坐标。',
    keyInsight: '一配方定顶点与对称轴，二令 y = 0 十字相乘秒出 x 轴两交点！',
    finalAnswer: '顶点 (1, -4)，对称轴 x = 1；与 x 轴交于 (-1, 0) 和 (3, 0)，与 y 轴交于 (0, -3)。',
    memoryTip: '口诀：先配半个一次项找顶点，再令 y=0 找横轴交点！',
    tutorGuide: {
      givenItems: [
        { label: '解析式', value: 'y = x² − 2x − 3' },
        { label: '系数', value: 'a = 1 > 0（开口向上），b = -2，c = -3' },
      ],
      targetGoal: '求出抛物线顶点坐标、对称轴，以及与 x 轴、y 轴的所有交点',
      metaphor: '把抛物线想象成一条对称的U形山谷：顶点就是谷底最低点，对称轴就是正中间的对折线，左右两边像照镜子一样完全对称！',
      steps: [
        {
          stepNo: 1,
          title: '用配方法化成顶点式，直接读出顶点和对称轴',
          formula: 'y = (x² − 2x + 1) − 1 − 3 = (x − 1)² − 4',
          plainExplain: '一次项系数是 −2，它的一半是 −1，平方是 1；所以括号里凑出 +1 变成 (x − 1)²，括号外把多加的 1 减掉，再减原来的 3 得 −4。',
          why: '顶点式 y = a(x − h)² + k 里，(h, k) 就是顶点 (1, -4)，对称轴是 x = 1。',
        },
        {
          stepNo: 2,
          title: '令 y = 0，用十字相乘法求与 x 轴的交点',
          formula: 'x² − 2x − 3 = 0 → (x − 3)(x + 1) = 0 → x₁ = -1，x₂ = 3',
          plainExplain: '找两个数相乘等于 −3、相加等于 −2，刚好是 −3 和 +1！所以抛物线在 x = -1 和 x = 3 两处穿过横轴。',
          why: 'x 轴上所有点的纵坐标 y 都等于 0，因此得到交点 (-1, 0) 和 (3, 0)。',
        },
        {
          stepNo: 3,
          title: '令 x = 0，直接读出与 y 轴的交点',
          formula: '当 x = 0 时，y = 0² − 2 × 0 − 3 = -3 → 交点 (0, -3)',
          plainExplain: '把 x = 0 代进去，前两项都变成 0，只剩常数项 c = -3，一秒钟就读出纵轴交点 (0, -3)。',
          why: '二次函数 y = ax² + bx + c 与 y 轴交点永远是 (0, c)。',
        },
      ],
      verifyCheck: '把顶点 x = 1 代回原式得 y = 1 − 2 − 3 = -4；两根中点 (-1 + 3) ÷ 2 = 1，正好落在对称轴 x = 1 上，100% 精准！',
      commonPitfall: '顶点式 y = (x − 1)² − 4 里括号是减号，所以顶点横坐标是 +1（不是 −1），记得口诀“左加右减、括号内反号”！',
      visual: {
        kind: 'math_graph',
        caption: '二次函数 y = x² − 2x − 3 坐标图像',
        xRange: [-3, 5],
        yRange: [-5, 5],
        curves: [
          {
            kind: 'quadratic',
            label: 'y = x² − 2x − 3',
            a: 1,
            b: -2,
            c: -3,
            color: 'blue',
          },
        ],
        axisOfSymmetryX: 1,
        keyPoints: [
          { x: 1, y: -4, label: '顶点(1,-4)', color: 'red' },
          { x: -1, y: 0, label: '(-1,0)', color: 'green' },
          { x: 3, y: 0, label: '(3,0)', color: 'green' },
          { x: 0, y: -3, label: '(0,-3)', color: 'orange' },
        ],
        highlightFormula: 'y = (x − 1)² − 4 → 顶点 (1, -4)，对称轴 x = 1',
      },
    },
    quickCheck: {
      question: '把二次函数 y = x² − 4x + 3 写成顶点式，它的顶点坐标是多少？',
      hint: '把 −4x 配成 (x − 2)²，多加了 4 记得减回去',
      answer: 'y = (x − 2)² − 1，顶点坐标是 (2, -1)！',
    },
  },
];
