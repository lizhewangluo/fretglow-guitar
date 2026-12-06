import React, { useEffect, useRef, useState } from 'react';
import { Volume2, RotateCcw } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface FarmProblem {
  heads: number;
  rabbits: number;
}

function initialForLevel(level: 1 | 2 | 3): FarmProblem {
  if (level === 1) return { heads: 8, rabbits: 3 };
  if (level === 2) return { heads: 15, rabbits: 6 };
  return { heads: 35, rabbits: 12 };
}

function randomFarmProblem(level: 1 | 2 | 3, prev: FarmProblem): FarmProblem {
  for (let i = 0; i < 20; i++) {
    const heads =
      level === 1
        ? 6 + Math.floor(Math.random() * 6) // 6..11
        : level === 2
          ? 12 + Math.floor(Math.random() * 9) // 12..20
          : 22 + Math.floor(Math.random() * 16); // 22..37
    const rabbits = 2 + Math.floor(Math.random() * Math.max(2, heads - 4));
    if (heads !== prev.heads || rabbits !== prev.rabbits) return { heads, rabbits };
  }
  return { heads: 12, rabbits: 5 };
}

export const ChickenFarmEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const [prob, setProb] = useState<FarmProblem>(() => initialForLevel(level));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [whistled, setWhistled] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cHeads, setCHeads] = useState(20);
  const [cRabbits, setCRabbits] = useState(7);

  const animRef = useRef({ lift: 0, morph: 0, wave: 0, targetLift: 0, targetMorph: 0 });
  animRef.current.targetLift = whistled ? 1 : 0;
  animRef.current.targetMorph = cleared ? 1 : whistled ? 0.55 : 0;

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: FarmProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setWhistled(false);
    setPicked(null);
    setWarnText(null);
    setCleared(false);
    animRef.current = { lift: 0, morph: 0, wave: 0, targetLift: 0, targetMorph: 0 };
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const feet = prob.heads * 2 + prob.rabbits * 2;
  const remainFeet = feet - prob.heads * 2;
  const chicks = prob.heads - prob.rabbits;
  const options = Array.from(
    new Set([Math.max(1, prob.rabbits - 1), prob.rabbits, Math.min(prob.heads - 1, prob.rabbits + 2)])
  ).sort((a, b) => a - b);

  const currentStep = !whistled ? 1 : 2;
  const instruction = !whistled
    ? `点下方金色大按钮「📢 吹响魔法哨」，命令全部 ${prob.heads} 只动物同时抬起 2 只脚，让兔子现形！`
    : cleared
      ? `破案成功！兔子 ${prob.rabbits} 只，小鸡 ${chicks} 只！点「🎲 换一题」继续！`
      : `抬起 ${prob.heads}×2=${prob.heads * 2} 只脚后，地上还剩 ${remainFeet} 只发光金脚！每只兔留 2 只，快选出有几只兔！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(
      `看老师演一遍！先吹哨让 ${prob.heads} 只动物都抬起 2 只脚，地上剩下 ${remainFeet} 只发光金脚全是兔子的，除以 2 就得出 ${prob.rabbits} 只兔子！`,
      true
    );
    const t1 = window.setTimeout(() => {
      setWhistled(true);
      animRef.current.wave = 1;
      mathSfx.playChime();
    }, 1000);
    const t2 = window.setTimeout(() => {
      animRef.current.targetMorph = 1;
      mathSfx.playSnap();
    }, 2400);
    const t3 = window.setTimeout(() => {
      setWhistled(false);
      setDemoRunning(false);
      mathVoice.speak('轮到你亲手吹哨破案啦！点下面的金色吹哨按钮！', true);
    }, 4800);
    demoTimers.current = [t1, t2, t3];
  };

  useEffect(() => {
    let raf = 0;
    const draw = (now: number) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 235;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const st = animRef.current;
      st.lift += (st.targetLift - st.lift) * 0.09;
      st.morph += (st.targetMorph - st.morph) * 0.08;
      if (st.wave > 0.01) st.wave *= 0.93;
      else st.wave = 0;

      if (st.wave > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(253,224,71,${st.wave * 0.75})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(W / 2, 24, Math.max(2, (1 - st.wave) * Math.max(W, H) * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const cols = prob.heads <= 10 ? 5 : prob.heads <= 20 ? 5 : 7;
      const rows = Math.ceil(prob.heads / cols);
      const padX = Math.max(18, W * 0.06);
      const padY = 18;
      const cellW = (W - padX * 2) / cols;
      const cellH = Math.min(60, (H - padY * 2) / Math.max(1, rows));
      const startY = (H - cellH * rows) / 2 + cellH * 0.45;
      const r = Math.max(6.5, Math.min(cellW, cellH) * 0.27);
      const bob = Math.sin(now * 0.004) * 1.4;

      for (let i = 0; i < prob.heads; i++) {
        const isRab = i < prob.rabbits;
        const c = i % cols;
        const rw = Math.floor(i / cols);
        const cx = padX + c * cellW + cellW / 2;
        const cy = startY + rw * cellH + (isRab ? 0 : st.lift * 3) + bob * (i % 2 === 0 ? 1 : -0.6);

        if (isRab && st.morph > 0.05) {
          const earH = Math.max(2, r * 1.2 * st.morph);
          const rx = Math.max(1, r * 0.24);
          const ry = Math.max(1, earH * 0.55);
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.4, cy - r - earH * 0.3, rx, ry, -0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx + r * 0.4, cy - r - earH * 0.3, rx, ry, 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!isRab && st.morph > 0.05) {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(cx, cy - r - 2 * st.morph, Math.max(1, r * 0.28 * st.morph), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = st.morph > 0.2 ? (isRab ? '#FB7185' : '#34D399') : '#38BDF8';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(cx - r * 0.28, cy - r * 0.1, 1.5, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.28, cy - r * 0.1, 1.5, 0, Math.PI * 2);
        ctx.fill();

        const footY = cy + r + 2;
        const liftedY = footY - st.lift * (r * 0.55);
        ctx.strokeStyle = st.lift > 0.4 ? 'rgba(248,250,252,0.26)' : 'rgba(248,250,252,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.52, footY);
        ctx.lineTo(cx - r * 0.52, liftedY + 6 * (1 - st.lift * 0.6));
        ctx.moveTo(cx - r * 0.14, footY);
        ctx.lineTo(cx - r * 0.14, liftedY + 6 * (1 - st.lift * 0.6));
        ctx.stroke();

        if (isRab) {
          ctx.strokeStyle = st.lift > 0.3 ? '#FDE047' : 'rgba(248,250,252,0.85)';
          ctx.lineWidth = st.lift > 0.3 ? 3 : 2;
          if (st.lift > 0.3) {
            ctx.shadowColor = '#FDE047';
            ctx.shadowBlur = 8;
          }
          ctx.beginPath();
          ctx.moveTo(cx + r * 0.22, footY);
          ctx.lineTo(cx + r * 0.22, footY + 7);
          ctx.moveTo(cx + r * 0.58, footY);
          ctx.lineTo(cx + r * 0.58, footY + 7);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [prob.heads, prob.rabbits]);

  const handleWhistle = () => {
    if (demoRunning) return;
    setWhistled(true);
    animRef.current.wave = 1;
    setWarnText(null);
    mathSfx.playChime();
  };

  const handlePickRabbits = (ans: number) => {
    if (cleared || demoRunning) return;
    setPicked(ans);
    if (ans === prob.rabbits) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `余脚 ${feet} − ${prob.heads}×2 = ${remainFeet} 只 → 兔 = ${remainFeet} ÷ 2 = ${prob.rabbits} 只，鸡 = ${chicks} 只`,
        praiseText: `吹哨神技大成功！地上发光的 ${remainFeet} 只金脚全是兔子多出的后脚，立刻算出 ${prob.rabbits} 只大兔子！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`看地上发光的 ${remainFeet} 只金脚，每只兔子留 2 只脚在地上，${remainFeet} ÷ 2 等于几只兔？`);
    }
  };

  const applyCustom = () => {
    const h = Math.max(4, Math.min(40, Math.round(cHeads)));
    const r = Math.max(1, Math.min(h - 1, Math.round(cRabbits)));
    setCustomOpen(false);
    resetInteraction({ heads: h, rabbits: r });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={2}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomFarmProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCHeads(prob.heads);
          setCRabbits(prob.rabbits);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="text-slate-300 font-bold">总头数</span>
            <input type="number" min={4} max={40} value={cHeads} onChange={(e) => setCHeads(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300" />
            <span className="text-slate-300 font-bold">设兔数</span>
            <input type="number" min={1} max={39} value={cRabbits} onChange={(e) => setCRabbits(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-rose-300" />
            <span className="text-slate-400">({cHeads * 2 + cRabbits * 2}脚)</span>
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[18px] sm:text-[22px] font-black">
          <span className="text-sky-300">共 {prob.heads} 个头</span>
          <span className="text-slate-500">·</span>
          <span className="text-amber-300">共 {feet} 只脚</span>
          {whistled && (
            <>
              <span className="text-slate-400">→</span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/50 text-amber-300">
                余 {remainFeet} 只金脚
              </span>
            </>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[#13281F] border border-emerald-400/20 overflow-hidden h-[225px] sm:h-[250px] relative">
        <canvas ref={canvasRef} className="w-full h-full block" />
        {whistled && !demoRunning && (
          <button
            type="button"
            onClick={() => resetInteraction()}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/40 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> 重吹
          </button>
        )}
      </div>

      {!whistled ? (
        <button
          type="button"
          disabled={demoRunning}
          onClick={handleWhistle}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[15px] inline-flex items-center justify-center gap-2 shadow-lg ring-2 ring-white animate-pulse active:scale-95"
        >
          <Volume2 className="w-4 h-4" />
          👆 第 1 步：吹响魔法哨！全员抬起 2 只脚！
        </button>
      ) : !cleared && !demoRunning ? (
        <div className="rounded-2xl bg-slate-800/80 border-2 border-amber-400/60 p-3.5 space-y-2.5">
          <div className="text-center text-[13.5px] font-bold text-amber-300">
            🐰 第 2 步：地上剩 {remainFeet} 只发光金脚（每只兔 2 只），笼里有几只兔？
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handlePickRabbits(opt)}
                className={`h-11 rounded-xl font-black text-[16px] border active:scale-95 ${
                  picked === opt && opt !== prob.rabbits
                    ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                    : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                }`}
              >
                {opt} 只兔
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
