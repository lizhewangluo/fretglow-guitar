import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface CircleProblem {
  diameter: number; // for L1 wheel
  radius: number; // for L2 & L3
}

function initialForLevel(level: 1 | 2 | 3): CircleProblem {
  if (level === 1) return { diameter: 1, radius: 5 };
  if (level === 2) return { diameter: 2, radius: 4 };
  return { diameter: 2, radius: 5 };
}

function randomCircleProblem(level: 1 | 2 | 3, prev: CircleProblem): CircleProblem {
  if (level === 1) {
    const ds = [1, 2, 3, 4, 5].filter((d) => d !== prev.diameter);
    return { ...prev, diameter: ds[Math.floor(Math.random() * ds.length)] };
  }
  const rs = [2, 3, 4, 5, 6, 8, 10].filter((r) => r !== prev.radius);
  return { ...prev, radius: rs[Math.floor(Math.random() * rs.length)] };
}

export const CircleMelonEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prob, setProb] = useState<CircleProblem>(() => initialForLevel(level));

  const [rollPct, setRollPct] = useState(0);
  const [slices, setSlices] = useState(8);
  const [unfoldPct, setUnfoldPct] = useState(0);
  const [bossPicked, setBossPicked] = useState<string | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cVal, setCVal] = useState(5);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const refState = useRef({ level, rollPct, slices, unfoldPct, prob });
  refState.current = { level, rollPct, slices, unfoldPct, prob };

  const resetInteraction = (nextProb?: CircleProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setRollPct(0);
    setSlices(level === 3 ? 32 : 8);
    setUnfoldPct(level === 3 ? 100 : 0);
    setBossPicked(null);
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const exactAreaStr = (3.14 * prob.radius * prob.radius).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  const trap2piR = (3.14 * 2 * prob.radius).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  const trapHalf = (3.14 * prob.radius).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  const bossOpts = Array.from(new Set([exactAreaStr, trap2piR, trapHalf])).sort((a, b) => Number(a) - Number(b));

  useEffect(() => {
    if (cleared || demoRunning) return;
    if (level === 1 && rollPct >= 99) {
      setCleared(true);
      mathSfx.playSnap();
      const circ = (3.14 * prob.diameter).toFixed(2).replace(/\.00$/, '');
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `直径 d = ${prob.diameter} → 周长 C = πd ≈ 3.14 × ${prob.diameter} = ${circ}`,
          praiseText: '滚轮实验成功！不管圆多大，滚一圈的周长永远是直径的 3.14159… 倍（圆周率 π）！',
          stars: 3,
        });
      }, 450);
    } else if (level === 2 && slices >= 32 && unfoldPct >= 98) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `近似长方形：长 = πr = ${prob.radius}π，宽 = r = ${prob.radius} → 面积 S = πr²`,
          praiseText: '化曲为直大师！西瓜切得越细，拼出来的图形就越像长 πr、宽 r 的标准长方形！',
          stars: 3,
        });
      }, 450);
    }
  }, [level, rollPct, slices, unfoldPct, cleared, demoRunning, prob, onLevelComplete]);

  const currentStep = level === 1 ? 1 : level === 2 ? (slices >= 32 ? 2 : 1) : 1;
  const instruction =
    level === 1
      ? `把下面「👉 滚动圆轮」滑块向右一直拉到 360°，看直径 ${prob.diameter} 的轮子滚一圈刚好停在 3.14 倍直径处！`
      : level === 2
        ? slices < 32
          ? `第 1 步：连点下面闪光的「🔪 加倍细切」把西瓜切到 32 份以上（目前 ${slices} 份）！`
          : `西瓜够细啦！第 2 步：把「👉 交错拼合」滑块一直拉到 100%，看圆如何拼成近似长方形！`
        : `半径 r = ${prob.radius} cm 的圆已切拼成「长 ${prob.radius}π、宽 ${prob.radius}」长方形！取 π≈3.14 选出精确面积：`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    const ids: number[] = [];
    if (level === 1) {
      mathVoice.speak('看老师演一遍！把圆轮滚满一整圈 360 度，红线展开正好超过 3 倍直径，停在 3.14 处！', true);
      [25, 50, 75, 100].forEach((p, idx) => {
        ids.push(
          window.setTimeout(() => {
            setRollPct(p);
            if (p === 100) mathSfx.playSnap();
          }, 550 + idx * 380)
        );
      });
      ids.push(
        window.setTimeout(() => {
          setRollPct(0);
          setDemoRunning(false);
          mathVoice.speak('轮到你拉下面滑块滚轮子啦！', true);
        }, 3800)
      );
    } else if (level === 2) {
      mathVoice.speak('看老师演一遍！先把西瓜切细到 32 份，再交错拼成一个长派 r、宽 r 的长方形！', true);
      ids.push(
        window.setTimeout(() => {
          setSlices(16);
          mathSfx.playSlice();
        }, 700)
      );
      ids.push(
        window.setTimeout(() => {
          setSlices(32);
          mathSfx.playSlice();
        }, 1350)
      );
      [35, 70, 100].forEach((p, idx) => {
        ids.push(
          window.setTimeout(() => {
            setUnfoldPct(p);
            if (p === 100) mathSfx.playSnap();
          }, 1900 + idx * 380)
        );
      });
      ids.push(
        window.setTimeout(() => {
          setSlices(8);
          setUnfoldPct(0);
          setDemoRunning(false);
          mathVoice.speak('轮到你切西瓜并交错拼合啦！', true);
        }, 4500)
      );
    } else {
      mathVoice.speak(`看长方形长是 ${prob.radius} 派，宽是 ${prob.radius}，面积就是 3.14 乘以 ${prob.radius} 乘以 ${prob.radius} 等于 ${exactAreaStr}！`, true);
      ids.push(window.setTimeout(() => setDemoRunning(false), 3200));
    }
    demoTimers.current = ids;
  };

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 230;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const st = refState.current;

      if (st.level === 1) {
        const margin = 34;
        const unitPx = Math.min((W - margin * 2) / 3.6, (H - 76) * 0.72);
        const r = unitPx / 2;
        const groundY = H * 0.72;
        const startX = margin + r;

        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(startX - 10, groundY);
        ctx.lineTo(startX + 3.45 * unitPx, groundY);
        ctx.stroke();

        for (let k = 0; k <= 3; k++) {
          const tx = startX + k * unitPx;
          ctx.strokeStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.moveTo(tx, groundY - 6);
          ctx.lineTo(tx, groundY + 6);
          ctx.stroke();
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '800 12px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${k * st.prob.diameter}`, tx, groundY + 22);
        }

        const piX = startX + Math.PI * unitPx;
        ctx.strokeStyle = '#FDE047';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(piX, groundY - 30);
        ctx.lineTo(piX, groundY + 10);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FDE047';
        ctx.font = '800 12px -apple-system,sans-serif';
        ctx.fillText(`πd≈${(3.14 * st.prob.diameter).toFixed(2)}`, piX, groundY + 34);

        const prog = st.rollPct / 100;
        const dist = prog * Math.PI * unitPx;
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(startX, groundY);
        ctx.lineTo(startX + dist, groundY);
        ctx.stroke();

        const wx = startX + dist;
        const wy = groundY - r;
        const ang = prog * Math.PI * 2;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(0, r, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#38BDF8';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`已滚 ${(prog * Math.PI * st.prob.diameter).toFixed(2)}`, wx, wy - r - 12);
      } else {
        const N = st.slices;
        const half = N / 2;
        const p = st.unfoldPct / 100;
        const R = Math.min(W * 0.22, H * 0.34, 74);
        const theta = (Math.PI * 2) / N;
        const stepX = (Math.PI * R) / half;
        const rectW = Math.PI * R;
        const startX = (W - rectW) / 2;
        const rectMidY = H * 0.52;

        for (let i = 0; i < N; i++) {
          const isTopHalf = i < half;
          const idxInHalf = isTopHalf ? i : i - half;
          const circCenterAngle = -Math.PI + (i + 0.5) * theta;
          const cApexX = W / 2;
          const cApexY = H * 0.5;
          const rApexX = isTopHalf ? startX + (idxInHalf + 0.5) * stepX : startX + (idxInHalf + 1) * stepX;
          const rApexY = isTopHalf ? rectMidY + R * 0.5 : rectMidY - R * 0.5;
          const rCenterAngle = isTopHalf ? -Math.PI / 2 : Math.PI / 2;

          let dAng = rCenterAngle - circCenterAngle;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;

          const curX = cApexX + (rApexX - cApexX) * p;
          const curY = cApexY + (rApexY - cApexY) * p;
          const curAng = circCenterAngle + dAng * p;

          ctx.save();
          ctx.translate(curX, curY);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, R, curAng - theta / 2, curAng + theta / 2);
          ctx.closePath();
          ctx.fillStyle = isTopHalf ? 'rgba(244,63,94,0.72)' : 'rgba(16,185,129,0.72)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = N > 32 ? 0.7 : 1.2;
          ctx.stroke();

          ctx.strokeStyle = isTopHalf ? '#FDE047' : '#34D399';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, R, curAng - theta / 2, curAng + theta / 2);
          ctx.stroke();
          ctx.restore();
        }

        if (p > 0.75) {
          ctx.save();
          ctx.globalAlpha = (p - 0.75) / 0.25;
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`长 = 半圆周 πr = ${st.prob.radius}π`, W / 2, rectMidY - R * 0.5 - 14);
          ctx.fillStyle = '#38BDF8';
          ctx.textAlign = 'left';
          ctx.fillText(`宽 r=${st.prob.radius}`, startX + rectW + 10, rectMidY + 4);
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleDoubleSlices = () => {
    if (demoRunning) return;
    setSlices((prev) => (prev >= 64 ? 8 : prev * 2));
    setWarnText(null);
    mathSfx.playSlice();
  };

  const handleBossPick = (opt: string) => {
    if (cleared || demoRunning) return;
    setBossPicked(opt);
    if (opt === exactAreaStr) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `r = ${prob.radius} cm → S = πr² = 3.14 × ${prob.radius}² = ${exactAreaStr} cm²`,
        praiseText: '终极通关！你已经亲手推导出圆周率 π 和圆面积公式 S = πr²！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`注意：r² 是 ${prob.radius} × ${prob.radius} = ${prob.radius * prob.radius}，再乘 3.14 等于多少？`);
    }
  };

  const applyCustom = () => {
    const v = Math.max(1, Math.min(12, Math.round(cVal)));
    setCustomOpen(false);
    if (level === 1) resetInteraction({ ...prob, diameter: v });
    else resetInteraction({ ...prob, radius: v });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={level === 2 ? 2 : 1}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomCircleProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCVal(level === 1 ? prob.diameter : prob.radius);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="text-slate-300 font-bold">{level === 1 ? '圆轮直径 d' : '圆半径 r'}</span>
            <input type="number" min={1} max={12} value={cVal} onChange={(e) => setCVal(Number(e.target.value))} className="w-16 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span>cm</span>
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="text-[16px] sm:text-[20px] font-black text-white">
          {level === 1 && (
            <span>
              直径 d = {prob.diameter} · 滚一圈 C ={' '}
              <span className="text-amber-300">{((rollPct / 100) * Math.PI * prob.diameter).toFixed(2)}</span>
            </span>
          )}
          {level === 2 && (
            <span>
              切 <span className="text-rose-400">{slices} 份</span> · 拼成长 <span className="text-amber-300">{prob.radius}π</span> × 宽{' '}
              <span className="text-sky-300">{prob.radius}</span> = <span className="text-emerald-300">{prob.radius * prob.radius}π</span>
            </span>
          )}
          {level === 3 && (
            <span>
              r = {prob.radius} cm → 面积 S = {prob.radius * prob.radius}π ≈{' '}
              <span className="text-amber-300">{cleared ? exactAreaStr : '?'} cm²</span>
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[220px] sm:h-[250px]">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="rounded-2xl bg-slate-800/80 border-2 border-amber-400/50 p-3.5 space-y-3">
        {level === 1 ? (
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-amber-300 shrink-0">👉 滚动圆轮：</span>
            <input
              type="range"
              min={0}
              max={100}
              disabled={demoRunning}
              value={rollPct}
              onChange={(e) => setRollPct(Number(e.target.value))}
              className="flex-1 accent-rose-400 cursor-pointer"
            />
            <span className="text-[13px] font-black text-amber-300 min-w-[46px] text-right">
              {Math.round((rollPct / 100) * 360)}°
            </span>
          </div>
        ) : level === 2 ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-slate-200">
                第 1 步：切到 ≥ 32 份（当前 <span className="text-rose-400">{slices} 份</span>）
              </span>
              <button
                type="button"
                disabled={demoRunning}
                onClick={handleDoubleSlices}
                className={`h-9 px-3.5 rounded-xl font-bold text-[12.5px] inline-flex items-center gap-1 active:scale-95 shrink-0 ${
                  slices < 32
                    ? 'bg-amber-400 text-slate-950 font-black animate-pulse shadow'
                    : 'bg-rose-500/20 border border-rose-400/50 text-rose-200'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" /> {slices < 32 ? '👆 点我细切 ×2' : '继续细切 ×2'}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-emerald-300 shrink-0">👉 交错拼合：</span>
              <input
                type="range"
                min={0}
                max={100}
                disabled={demoRunning}
                value={unfoldPct}
                onChange={(e) => setUnfoldPct(Number(e.target.value))}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[13px] font-black text-emerald-300 min-w-[44px] text-right">{unfoldPct}%</span>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div className="text-center text-[13px] font-bold text-amber-300">
              <Sparkles className="w-4 h-4 inline mr-1" />
              取 π ≈ 3.14，选出半径 {prob.radius} cm 圆的精确面积：
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {bossOpts.map((val) => (
                <button
                  key={val}
                  type="button"
                  disabled={demoRunning}
                  onClick={() => handleBossPick(val)}
                  className={`h-11 rounded-xl font-black text-[15px] border active:scale-95 ${
                    bossPicked === val && val !== exactAreaStr
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  {val} cm²
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
