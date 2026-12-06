import React, { useEffect, useRef, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface TrainProblem {
  speedA: number;
  targetSpeedB: number;
  targetT: number; // exact meeting or chase time
  totalOrLead: number; // total distance (L1/L2) or lead distance (L3)
}

function initialForLevel(level: 1 | 2 | 3): TrainProblem {
  if (level === 1) return { speedA: 55, targetSpeedB: 65, targetT: 3, totalOrLead: 360 };
  if (level === 2) return { speedA: 45, targetSpeedB: 55, targetT: 4, totalOrLead: 400 };
  return { speedA: 80, targetSpeedB: 50, targetT: 2, totalOrLead: 60 }; // fast 80, slow 50, lead 60 -> 2h
}

function randomTrainProblem(level: 1 | 2 | 3, prev: TrainProblem): TrainProblem {
  for (let i = 0; i < 20; i++) {
    if (level === 1) {
      const sA = [40, 45, 50, 55, 60][Math.floor(Math.random() * 5)];
      const sB = [50, 55, 60, 65, 70][Math.floor(Math.random() * 5)];
      const t = [2, 3, 4][Math.floor(Math.random() * 3)];
      const dist = (sA + sB) * t;
      if (dist !== prev.totalOrLead || t !== prev.targetT) {
        return { speedA: sA, targetSpeedB: sB, targetT: t, totalOrLead: dist };
      }
    } else if (level === 2) {
      const sA = [40, 45, 50][Math.floor(Math.random() * 3)];
      const sB = [45, 50, 55, 60, 65][Math.floor(Math.random() * 5)];
      const t = [3, 4][Math.floor(Math.random() * 2)];
      const dist = (sA + sB) * t;
      if (sB !== prev.targetSpeedB || t !== prev.targetT) {
        return { speedA: sA, targetSpeedB: sB, targetT: t, totalOrLead: dist };
      }
    } else {
      const slow = [40, 45, 50, 55][Math.floor(Math.random() * 4)];
      const diff = [20, 25, 30][Math.floor(Math.random() * 3)];
      const t = [2, 3][Math.floor(Math.random() * 2)];
      const lead = diff * t;
      if (lead !== prev.totalOrLead || slow !== prev.targetSpeedB) {
        return { speedA: slow + diff, targetSpeedB: slow, targetT: t, totalOrLead: lead };
      }
    }
  }
  return { speedA: 60, targetSpeedB: 50, targetT: 3, totalOrLead: 330 };
}

export const TrainDispatchEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prob, setProb] = useState<TrainProblem>(() => initialForLevel(level));

  const [simT, setSimT] = useState(0);
  const [vB, setVB] = useState(35);
  const [running, setRunning] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cSA, setCSA] = useState(60);
  const [cSB, setCSB] = useState(40);
  const [cT, setCT] = useState(3);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const simRef = useRef({ simT: 0, vB: 35, level, prob });
  simRef.current = { simT, vB, level, prob };

  const resetInteraction = (nextProb?: TrainProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setSimT(0);
    setVB(35);
    setRunning(false);
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const maxT = prob.targetT + (level === 3 ? 0.5 : 0);
  const isMeetTarget =
    (level === 1 && Math.abs(simT - prob.targetT) < 0.09) ||
    (level === 2 && vB === prob.targetSpeedB && Math.abs(simT - prob.targetT) < 0.09) ||
    (level === 3 && Math.abs(simT - prob.targetT) < 0.09);

  const currentStep =
    level === 2
      ? vB !== prob.targetSpeedB
        ? 1
        : Math.abs(simT - prob.targetT) >= 0.09
          ? 2
          : 3
      : isMeetTarget
        ? 2
        : 1;

  const instruction =
    level === 1
      ? isMeetTarget
        ? `两车在第 ${prob.targetT} 小时稳稳相遇啦！点下方闪光的「确认通关调度」！`
        : `点「▶ 发车实况演示」（或向右拖动时间轴滑块），看两车每小时合力吃掉 ${prob.speedA + prob.targetSpeedB}km，在第几小时相遇！`
      : level === 2
        ? vB !== prob.targetSpeedB
          ? `想在 ${prob.targetT} 小时走完 ${prob.totalOrLead}km，速度和必须是 ${prob.totalOrLead / prob.targetT}！甲车 ${prob.speedA}，把「调乙车速度」滑到 ${prob.targetSpeedB} km/h！`
          : !isMeetTarget
            ? `速度调对啦！现在点「▶ 发车实况演示」或把时间轴拉到 ${prob.targetT}.0 h 验证准点相遇！`
            : `准点汇合成功！点下方发光的「确认通关调度」！`
        : isMeetTarget
          ? `第 ${prob.targetT} 小时快车精准追上慢车啦！点下方「确认通关调度」！`
          : `快车每小时比慢车多跑 ${prob.speedA - prob.targetSpeedB}km！点「▶ 发车实况演示」看快车几小时追平 ${prob.totalOrLead}km 差距！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    const ids: number[] = [];
    if (level === 2) {
      mathVoice.speak(
        `看老师演一遍！总路程 ${prob.totalOrLead} 除以 ${prob.targetT} 小时，速度和是 ${prob.totalOrLead / prob.targetT}，所以先把乙车调到 ${prob.targetSpeedB}，再发车演示！`,
        true
      );
      ids.push(
        window.setTimeout(() => {
          setVB(prob.targetSpeedB);
          mathSfx.playSnap();
        }, 900)
      );
      ids.push(
        window.setTimeout(() => {
          setRunning(true);
        }, 1600)
      );
    } else {
      mathVoice.speak(`看老师演一遍！点击发车，看两辆车在公路上一直跑到第 ${prob.targetT} 小时稳稳汇合！`, true);
      ids.push(
        window.setTimeout(() => {
          setRunning(true);
        }, 700)
      );
    }
    ids.push(
      window.setTimeout(() => {
        setRunning(false);
        setSimT(0);
        setVB(35);
        setDemoRunning(false);
        mathVoice.speak('轮到你当列车长调度啦！', true);
      }, 5200)
    );
    demoTimers.current = ids;
  };

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSimT((prev) => {
        const stopAt =
          level === 1
            ? prob.targetT
            : level === 2
              ? Math.min(prob.targetT, prob.totalOrLead / (prob.speedA + vB))
              : prob.targetT;
        const next = prev + dt * 1.15;
        if (next >= stopAt) {
          setRunning(false);
          return stopAt;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, level, vB, prob]);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 220;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const st = simRef.current;
      const p = st.prob;
      const left = 36;
      const right = W - 36;
      const roadW = right - left;
      const roadY = H * 0.58;

      ctx.fillStyle = '#334155';
      ctx.fillRect(left - 6, roadY - 10, roadW + 12, 22);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left, roadY + 1);
      ctx.lineTo(right, roadY + 1);
      ctx.stroke();
      ctx.setLineDash([]);

      const drawTrain = (x: number, color: string, label: string, shiftX: number) => {
        ctx.save();
        ctx.translate(x, roadY - 2);
        ctx.fillStyle = color;
        ctx.fillRect(-20, -14, 40, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-10, -11, 20, 6);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-11, 3, 4.5, 0, Math.PI * 2);
        ctx.arc(11, 3, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.font = '800 12px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, shiftX, -22);
        ctx.restore();
      };

      if (st.level === 1 || st.level === 2) {
        const totalD = p.totalOrLead;
        const speedA = p.speedA;
        const speedB = st.level === 1 ? p.targetSpeedB : st.vB;
        const dA = speedA * st.simT;
        const dB = speedB * st.simT;
        const xA = left + Math.min(1, dA / totalD) * roadW;
        const xB = right - Math.min(1, dB / totalD) * roadW;
        const rem = Math.max(0, totalD - dA - dB);

        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.fillRect(left, roadY + 18, Math.max(0, xA - left), 10);
        ctx.fillStyle = 'rgba(251,113,133,0.28)';
        ctx.fillRect(xB, roadY + 18, Math.max(0, right - xB), 10);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '800 12px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('A 站', left, roadY + 46);
        ctx.fillText('B 站', right, roadY + 46);

        if (rem > 5) {
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xA + 18, roadY - 52);
          ctx.lineTo(xB - 18, roadY - 52);
          ctx.stroke();
          ctx.fillStyle = '#FBBF24';
          ctx.font = '800 12.5px -apple-system,sans-serif';
          ctx.fillText(`还相距 ${Math.round(rem)} km`, (xA + xB) / 2, roadY - 60);
        } else {
          ctx.fillStyle = '#34D399';
          ctx.font = '900 13.5px -apple-system,sans-serif';
          ctx.fillText(`★ 第 ${st.simT.toFixed(1)} 小时两车相遇！`, (xA + xB) / 2, roadY - 58);
        }

        const cA = Math.min(xA, (xA + xB) / 2 - 22);
        const cB = Math.max(xB, (xA + xB) / 2 + 22);
        const sep = Math.max(0, 96 - (cB - cA)) * 0.5;
        drawTrain(cA, '#38BDF8', `甲 ${Math.round(dA)}km`, -sep);
        drawTrain(cB, '#FB7185', `乙 ${Math.round(dB)}km`, sep);
      } else {
        const meetDist = p.speedA * p.targetT;
        const trackMax = Math.round(meetDist * 1.25);
        const posFast = p.speedA * st.simT;
        const posSlow = p.totalOrLead + p.targetSpeedB * st.simT;
        const gap = Math.max(0, posSlow - posFast);
        const xFast = left + Math.min(1, posFast / trackMax) * roadW;
        const xSlow = left + Math.min(1, posSlow / trackMax) * roadW;

        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.fillRect(left, roadY + 18, Math.max(0, xFast - left), 10);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '700 11.5px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('起点 0km', left, roadY + 46);
        ctx.fillText(`${trackMax}km`, right, roadY + 46);

        if (gap > 3) {
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xFast + 18, roadY - 52);
          ctx.lineTo(xSlow - 18, roadY - 52);
          ctx.stroke();
          ctx.fillStyle = '#FBBF24';
          ctx.font = '800 12.5px -apple-system,sans-serif';
          ctx.fillText(`还落后 ${Math.round(gap)} km（每小时追 ${p.speedA - p.targetSpeedB}km）`, (xFast + xSlow) / 2, roadY - 60);
        } else {
          ctx.fillStyle = '#34D399';
          ctx.font = '900 13.5px -apple-system,sans-serif';
          ctx.fillText(`★ 第 ${p.targetT}.0 小时成功追上！（${meetDist} km 处）`, xFast, roadY - 58);
        }

        const sep = Math.max(0, 92 - Math.abs(xSlow - xFast)) * 0.5;
        drawTrain(Math.min(xFast, xSlow - 18), '#38BDF8', `快车 ${Math.round(posFast)}km`, -sep);
        drawTrain(xSlow, '#FBBF24', `慢车 ${Math.round(posSlow)}km`, sep);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleConfirm = () => {
    if (demoRunning) return;
    if (isMeetTarget) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      const fMap: Record<1 | 2 | 3, string> = {
        1: `相遇时间 = ${prob.totalOrLead} ÷ (${prob.speedA} + ${prob.targetSpeedB}) = ${prob.targetT} 小时`,
        2: `速度和 = ${prob.totalOrLead} ÷ ${prob.targetT} = ${prob.speedA + prob.targetSpeedB} → 乙车 = ${prob.targetSpeedB} km/h`,
        3: `追及时间 = 领先 ${prob.totalOrLead} ÷ 速度差 (${prob.speedA} − ${prob.targetSpeedB}) = ${prob.targetT} 小时`,
      };
      onLevelComplete({
        formulaText: fMap[level],
        praiseText:
          level === 3
            ? `追及大师！每小时快车多跑 ${prob.speedA - prob.targetSpeedB}km，${prob.targetT} 小时正好追平！`
            : '调度精准！看清每小时共同吃掉的距离（速度和），行程题 3 秒秒杀！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      if (level === 2 && vB !== prob.targetSpeedB) {
        setWarnText(`速度和必须是 ${prob.totalOrLead / prob.targetT} km/h！甲是 ${prob.speedA}，把乙车调到 ${prob.targetSpeedB} 试试！`);
      } else {
        setWarnText('两车还没刚好汇合/追上哦！点「发车实况演示」或拖时间轴找到汇合时刻！');
      }
    }
  };

  const applyCustom = () => {
    const sA = Math.max(30, Math.min(100, Math.round(cSA / 5) * 5));
    const sB = Math.max(30, Math.min(80, Math.round(cSB / 5) * 5));
    const t = Math.max(2, Math.min(5, Math.round(cT)));
    setCustomOpen(false);
    if (level === 3) {
      const fast = Math.max(sA, sB + 15);
      resetInteraction({ speedA: fast, targetSpeedB: sB, targetT: t, totalOrLead: (fast - sB) * t });
    } else {
      resetInteraction({ speedA: sA, targetSpeedB: sB, targetT: t, totalOrLead: (sA + sB) * t });
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={level === 2 ? 3 : 2}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomTrainProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCSA(prob.speedA);
          setCSB(prob.targetSpeedB);
          setCT(prob.targetT);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-slate-300 font-bold">{level === 3 ? '快车' : '甲车'}</span>
            <input type="number" min={30} max={100} step={5} value={cSA} onChange={(e) => setCSA(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300" />
            <span className="text-slate-300 font-bold">{level === 3 ? '慢车' : '乙车'}</span>
            <input type="number" min={30} max={80} step={5} value={cSB} onChange={(e) => setCSB(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-rose-300" />
            <span className="text-slate-300 font-bold">时间</span>
            <input type="number" min={2} max={5} value={cT} onChange={(e) => setCT(Number(e.target.value))} className="w-12 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span>h</span>
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="text-[16px] sm:text-[19px] font-black text-white">
          {level === 1 && (
            <span>
              总距 {prob.totalOrLead}km · <span className="text-sky-300">甲 {prob.speedA}</span> +{' '}
              <span className="text-rose-400">乙 {prob.targetSpeedB}</span> ={' '}
              <span className="text-amber-300">{prob.speedA + prob.targetSpeedB} km/h</span>
            </span>
          )}
          {level === 2 && (
            <span>
              总距 {prob.totalOrLead}km · 目标 {prob.targetT}h 相遇 · <span className="text-sky-300">甲 {prob.speedA}</span> +{' '}
              <span className="text-rose-400">乙 {vB}</span> = {prob.speedA + vB} km/h
            </span>
          )}
          {level === 3 && (
            <span>
              领先 {prob.totalOrLead}km · <span className="text-sky-300">快 {prob.speedA}</span> −{' '}
              <span className="text-amber-300">慢 {prob.targetSpeedB}</span> ={' '}
              <span className="text-emerald-300">速度差 {prob.speedA - prob.targetSpeedB} km/h</span>
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[205px] sm:h-[230px]">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        {level === 2 && (
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-rose-300 shrink-0">🎛️ 调乙车速度：</span>
            <input
              type="range"
              min={30}
              max={80}
              step={5}
              disabled={demoRunning}
              value={vB}
              onChange={(e) => {
                setVB(Number(e.target.value));
                setSimT(0);
                setRunning(false);
                setWarnText(null);
                mathSfx.playPop();
              }}
              className="flex-1 accent-rose-400 cursor-pointer"
            />
            <span className="text-[13px] font-black text-rose-300 min-w-[66px] text-right">{vB} km/h</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <span className="text-[12.5px] font-bold text-sky-300 shrink-0">⏱ 拖动时间轴：</span>
          <input
            type="range"
            min={0}
            max={Math.round(maxT * 10)}
            step={1}
            disabled={demoRunning}
            value={Math.round(simT * 10)}
            onChange={(e) => {
              setRunning(false);
              setSimT(Number(e.target.value) / 10);
              setWarnText(null);
            }}
            className="flex-1 accent-sky-400 cursor-pointer"
          />
          <span className="text-[13px] font-black text-amber-300 min-w-[54px] text-right">{simT.toFixed(1)} h</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={demoRunning}
            onClick={() => {
              setSimT(0);
              setRunning(true);
              setWarnText(null);
              mathSfx.playPop();
            }}
            className={`h-11 rounded-xl font-bold text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 ${
              !isMeetTarget && (level !== 2 || vB === prob.targetSpeedB)
                ? 'bg-sky-400 text-slate-950 font-black animate-pulse shadow'
                : 'bg-white/12 hover:bg-white/20 text-white'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            👆 发车实况演示
          </button>
          <button
            type="button"
            disabled={demoRunning}
            onClick={handleConfirm}
            className={`h-11 rounded-xl font-black text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 ${
              isMeetTarget
                ? 'bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 shadow-lg ring-2 ring-white animate-pulse'
                : 'bg-slate-700 text-white hover:bg-slate-600'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            确认通关调度
          </button>
        </div>
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
