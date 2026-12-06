import React, { useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, Sparkles } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface ClockProblem {
  startMin: number;
  addMin: number;
}

function initialForLevel(level: 1 | 2 | 3): ClockProblem {
  if (level === 1) return { startMin: 8 * 60, addMin: 30 };
  if (level === 2) return { startMin: 9 * 60 + 20, addMin: 45 };
  return { startMin: 10 * 60 + 15, addMin: 55 };
}

function randomClockProblem(level: 1 | 2 | 3, prev: ClockProblem): ClockProblem {
  for (let i = 0; i < 20; i++) {
    const startH = 7 + Math.floor(Math.random() * 5); // 7..11
    const startM = level === 1 ? 0 : [10, 15, 20, 25, 30, 35, 40][Math.floor(Math.random() * 7)];
    const addPool = level === 1 ? [15, 20, 25, 30, 40, 45] : [35, 40, 45, 50, 55, 65, 70];
    const addMin = addPool[Math.floor(Math.random() * addPool.length)];
    const startMin = startH * 60 + startM;
    if (startMin !== prev.startMin || addMin !== prev.addMin) return { startMin, addMin };
  }
  return { startMin: 9 * 60 + 15, addMin: 50 };
}

function fmtTime(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 720) + 720) % 720;
  const h = Math.floor(norm / 60) || 12;
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GearClockEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prob, setProb] = useState<ClockProblem>(() => initialForLevel(level));
  const [curMin, setCurMin] = useState(prob.startMin);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cH, setCH] = useState(8);
  const [cM, setCM] = useState(20);
  const [cAdd, setCAdd] = useState(45);

  const draggingRef = useRef(false);
  const lastAngleRef = useRef(0);
  const curMinRef = useRef(curMin);
  curMinRef.current = curMin;
  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: ClockProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    const p = nextProb || prob;
    if (nextProb) setProb(nextProb);
    setCurMin(p.startMin);
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const targetMin = prob.startMin + prob.addMin;
  const elapsed = Math.round(curMin - prob.startMin);
  const isTargetMatch = Math.round(curMin) === targetMin;

  const currentStep = isTargetMatch ? 2 : 1;
  const instruction = cleared
    ? `准点发车！${fmtTime(prob.startMin)} 过 ${prob.addMin} 分钟正好是 ${fmtTime(targetMin)}！点「🎲 换一题」继续！`
    : isTargetMatch
      ? `刚好拨到目标时刻 ${fmtTime(targetMin)}！点下方发光的绿色大按钮「准点发车」！`
      : `现在 ${fmtTime(prob.startMin)}，要往前走「${prob.addMin} 分钟」（还差 ${targetMin - Math.round(curMin)} 分）！连点下面「+15分 / +5分」按钮或直接在表盘划圈拨分针！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(
      `看老师演一遍！从 ${fmtTime(prob.startMin)} 开始，每次加 15 分钟或 5 分钟，一共走过 ${prob.addMin} 分钟到达 ${fmtTime(targetMin)}！`,
      true
    );
    const ids: number[] = [];
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const mVal = prob.startMin + Math.round((prob.addMin * i) / steps);
      ids.push(
        window.setTimeout(() => {
          setCurMin(mVal);
          if (i === steps) mathSfx.playSnap();
          else mathSfx.playPop(i);
        }, 700 + i * 520)
      );
    }
    ids.push(
      window.setTimeout(() => {
        setCurMin(prob.startMin);
        setDemoRunning(false);
        mathVoice.speak('轮到你拨表啦！点下面加 15 分或加 5 分按钮试试！', true);
      }, 4500)
    );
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
      const H = cv.clientHeight || 240;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const m = curMinRef.current;
      const cx = W / 2;
      const cy = H / 2 + 10;
      const R = Math.min(W - 24, H - 36) * 0.42;

      const minAngle = ((m % 60) / 60) * Math.PI * 2 - Math.PI / 2;
      const hourAngle = (((m / 60) % 12) / 12) * Math.PI * 2 - Math.PI / 2;

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(cx, cy, R + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isTargetMatch ? '#34D399' : '#F59E0B';
      ctx.lineWidth = 4;
      ctx.stroke();

      const drawGear = (gx: number, gy: number, gr: number, teeth: number, rot: number, col: string) => {
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i * Math.PI) / teeth;
          const rad = i % 2 === 0 ? gr : gr * 0.84;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 0, gr * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawGear(cx - R * 0.25, cy + R * 0.14, R * 0.32, 12, hourAngle * 2, 'rgba(245,158,11,0.16)');
      drawGear(cx + R * 0.22, cy - R * 0.16, R * 0.22, 8, -minAngle * 1.5, 'rgba(56,189,248,0.16)');

      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        ctx.strokeStyle = major ? '#F8FAFC' : 'rgba(148,163,184,0.35)';
        ctx.lineWidth = major ? 2.4 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (R - (major ? 10 : 5)), cy + Math.sin(a) * (R - (major ? 10 : 5)));
        ctx.lineTo(cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1));
        ctx.stroke();
      }
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '800 13px -apple-system,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let h = 1; h <= 12; h++) {
        const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.fillText(String(h), cx + Math.cos(a) * (R - 23), cy + Math.sin(a) * (R - 23));
      }

      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(hourAngle) * (R * 0.52), cy + Math.sin(hourAngle) * (R * 0.52));
      ctx.stroke();

      const mx = cx + Math.cos(minAngle) * (R * 0.78);
      const my = cy + Math.sin(minAngle) * (R * 0.78);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isTargetMatch]);

  const getPointerAngle = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.atan2(e.clientY - (rect.top + rect.height / 2 + 10), e.clientX - (rect.left + rect.width / 2));
  };
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (cleared || demoRunning) return;
    draggingRef.current = true;
    lastAngleRef.current = getPointerAngle(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    mathSfx.playPop();
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || cleared) return;
    const ang = getPointerAngle(e);
    let delta = ang - lastAngleRef.current;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    lastAngleRef.current = ang;
    const deltaMins = (delta / (Math.PI * 2)) * 60;
    setCurMin((prev) => Math.max(prob.startMin - 30, Math.min(prob.startMin + 140, prev + deltaMins)));
    setWarnText(null);
  };
  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setCurMin((prev) => Math.round(prev / 5) * 5);
    mathSfx.playSnap();
  };

  const stepMinutes = (delta: number) => {
    if (cleared || demoRunning) return;
    setWarnText(null);
    setCurMin((prev) => Math.max(prob.startMin - 30, Math.min(prob.startMin + 140, Math.round(prev) + delta)));
    mathSfx.playPop(delta > 0 ? 2 : -1);
  };

  const handleDispatchTrain = () => {
    if (demoRunning) return;
    if (isTargetMatch) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${fmtTime(prob.startMin)} + ${prob.addMin} 分钟 = ${fmtTime(targetMin)}（满 60 分钟进 1 小时！）`,
        praiseText: `准点发车！分针转着走，时针按 12:1 比例跟着爬，时间换算全掌握！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      const diff = targetMin - Math.round(curMin);
      setWarnText(
        diff > 0
          ? `现在是 ${fmtTime(curMin)}，还差 ${diff} 分钟才到目标时刻哦，再点「+5分 / +15分」！`
          : `现在是 ${fmtTime(curMin)}，拨过头 ${Math.abs(diff)} 分钟啦，点「-5分」往回退！`
      );
    }
  };

  const applyCustom = () => {
    const h = Math.max(1, Math.min(12, Math.round(cH)));
    const m = Math.max(0, Math.min(55, Math.round(cM / 5) * 5));
    const add = Math.max(5, Math.min(115, Math.round(cAdd / 5) * 5));
    setCustomOpen(false);
    resetInteraction({ startMin: h * 60 + m, addMin: add });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={2}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomClockProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCH(Math.floor(prob.startMin / 60) || 12);
          setCM(prob.startMin % 60);
          setCAdd(prob.addMin);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-slate-300 font-bold">起点</span>
            <input type="number" min={1} max={12} value={cH} onChange={(e) => setCH(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span>:</span>
            <input type="number" min={0} max={55} step={5} value={cM} onChange={(e) => setCM(Number(e.target.value))} className="w-12 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span className="text-slate-300 font-bold">经过</span>
            <input type="number" min={5} max={115} step={5} value={cAdd} onChange={(e) => setCAdd(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300" />
            <span>分</span>
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      {/* Live Digital + Elapsed Time Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2.5 text-[20px] sm:text-[24px] font-black font-mono">
          <span className="text-amber-300">{fmtTime(prob.startMin)}</span>
          <span className="text-slate-400 text-[15px]">
            {elapsed >= 0 ? `+ ${elapsed} 分` : `${elapsed} 分`}（目标 +{prob.addMin} 分）
          </span>
          <span className="text-slate-400">=</span>
          <span
            className={`px-3 py-0.5 rounded-xl border ${
              isTargetMatch ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-sky-500/15 border-sky-400/50 text-sky-300'
            }`}
          >
            {fmtTime(curMin)}
          </span>
        </div>
      </div>

      {/* Interactive 60fps Gear Clock Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[230px] sm:h-[255px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />
        <div className="absolute top-2.5 left-3 text-[11px] font-bold text-sky-300/90">👆 直接在表盘划圈拨分针</div>
        <button
          type="button"
          onClick={() => resetInteraction()}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 复位
        </button>
      </div>

      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {[-15, -5, 5, 15].map((d) => (
            <button
              key={d}
              type="button"
              disabled={demoRunning}
              onClick={() => stepMinutes(d)}
              className={`h-10 rounded-xl font-bold text-[13px] active:scale-95 ${
                !isTargetMatch && d > 0
                  ? 'bg-sky-500/25 border border-sky-400/60 text-sky-200 hover:bg-sky-500/35'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {d > 0 ? `+${d}分` : `${d}分`}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={demoRunning}
          onClick={handleDispatchTrain}
          className={`w-full h-12 rounded-xl font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
            isTargetMatch
              ? 'bg-gradient-to-r from-emerald-400 to-amber-400 text-slate-950 shadow-lg ring-2 ring-white animate-pulse'
              : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          {isTargetMatch ? <Sparkles className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          {isTargetMatch ? `👆 确认时刻 ${fmtTime(curMin)} · 准点发车！` : `当前 ${fmtTime(curMin)}（还差 ${targetMin - Math.round(curMin)} 分）`}
        </button>
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
