import React, { useEffect, useRef, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

export const TrainDispatchEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Level 1: Meet 360km (vA=55, vB=65 -> t=3.0h)
  // Level 2: Speed tune 400km (vA=45, tune vB to 55 so meet at t=4.0h!)
  // Level 3 Boss: Chase! Slow train leads 60km at 50km/h, Fast train 80km/h -> catch at t=2.0h!
  const [simT, setSimT] = useState(0);
  const [vB, setVB] = useState(35); // used on Level 2
  const [running, setRunning] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const simRef = useRef({ simT: 0, vB: 35, running: false, level });
  simRef.current = { simT, vB, running, level };

  useEffect(() => {
    setSimT(0);
    setVB(35);
    setRunning(false);
    setWarnText(null);
    setCleared(false);
  }, [level]);

  const maxT = level === 1 ? 3 : level === 2 ? 4 : 2.5;
  const isMeetTarget =
    (level === 1 && Math.abs(simT - 3) < 0.08) ||
    (level === 2 && vB === 55 && Math.abs(simT - 4) < 0.08) ||
    (level === 3 && Math.abs(simT - 2) < 0.08);

  // Smooth auto-drive animation when clicking "发车"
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
            ? 3
            : level === 2
              ? Math.min(4, 400 / (45 + vB))
              : 2;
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
  }, [running, level, vB]);

  // 60fps Railway Canvas
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 225;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const st = simRef.current;
      const left = 36;
      const right = W - 36;
      const roadW = right - left;
      const roadY = H * 0.58;

      // Railway Track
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
        const totalD = st.level === 1 ? 360 : 400;
        const speedA = st.level === 1 ? 55 : 45;
        const speedB = st.level === 1 ? 65 : st.vB;
        const dA = speedA * st.simT;
        const dB = speedB * st.simT;
        const xA = left + Math.min(1, dA / totalD) * roadW;
        const xB = right - Math.min(1, dB / totalD) * roadW;
        const rem = Math.max(0, totalD - dA - dB);

        // Traveled bars
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.fillRect(left, roadY + 18, Math.max(0, xA - left), 10);
        ctx.fillStyle = 'rgba(251,113,133,0.28)';
        ctx.fillRect(xB, roadY + 18, Math.max(0, right - xB), 10);

        // Stations A & B below road
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '800 12px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('A 站', left, roadY + 46);
        ctx.fillText('B 站', right, roadY + 46);

        // Gap or Meet banner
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
        // Level 3 Boss: Chase! Slow leads 60km at 50km/h, Fast starts at 0 at 80km/h (max track = 200km)
        const trackMax = 200;
        const posFast = 80 * st.simT;
        const posSlow = 60 + 50 * st.simT;
        const gap = Math.max(0, posSlow - posFast);
        const xFast = left + Math.min(1, posFast / trackMax) * roadW;
        const xSlow = left + Math.min(1, posSlow / trackMax) * roadW;

        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.fillRect(left, roadY + 18, Math.max(0, xFast - left), 10);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '700 11.5px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('起点 0km', left, roadY + 46);
        ctx.fillText('200km', right, roadY + 46);

        if (gap > 3) {
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xFast + 18, roadY - 52);
          ctx.lineTo(xSlow - 18, roadY - 52);
          ctx.stroke();
          ctx.fillStyle = '#FBBF24';
          ctx.font = '800 12.5px -apple-system,sans-serif';
          ctx.fillText(`还落后 ${Math.round(gap)} km（每小时追 30km）`, (xFast + xSlow) / 2, roadY - 60);
        } else {
          ctx.fillStyle = '#34D399';
          ctx.font = '900 13.5px -apple-system,sans-serif';
          ctx.fillText(`★ 第 2.0 小时成功追上！（160 km 处）`, xFast, roadY - 58);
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
    if (isMeetTarget) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      const fMap: Record<1 | 2 | 3, string> = {
        1: '相遇时间 = 360 ÷ (55 + 65) = 360 ÷ 120 = 3 小时',
        2: '速度和 = 400 ÷ 4 = 100 km/h → 乙车速度 = 100 − 45 = 55 km/h',
        3: '追及时间 = 领先 60 ÷ 速度差 (80 − 50) = 60 ÷ 30 = 2 小时',
      };
      onLevelComplete({
        formulaText: fMap[level],
        praiseText:
          level === 3
            ? '追及大师！每小时快车比慢车多跑 30km，2 小时正好把 60km 差距追平！'
            : '调度精准！看清每小时共同吃掉的距离（速度和），行程题 3 秒秒杀！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      if (level === 2 && vB !== 55) {
        setWarnText(`想在 4 小时走完 400km，速度和必须是 400÷4 = 100 km/h！甲是 45，乙车该调到多少？`);
      } else {
        setWarnText('两车还没刚好汇合/追上哦！拖动时间滑块或点「发车运行」找到精确汇合时刻！');
      }
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Formula Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="text-[16px] sm:text-[20px] font-black text-white">
          {level === 1 && (
            <span>
              <span className="text-sky-300">甲 55</span> + <span className="text-rose-400">乙 65</span> ={' '}
              <span className="text-amber-300">120 km/h</span> · 当前 t = {simT.toFixed(1)} 小时
            </span>
          )}
          {level === 2 && (
            <span>
              总距 400km · 目标 4h 相遇 · <span className="text-sky-300">甲 45</span> +{' '}
              <span className="text-rose-400">乙 {vB}</span> = {45 + vB} km/h
            </span>
          )}
          {level === 3 && (
            <span>
              领先 60km · <span className="text-sky-300">快 80</span> − <span className="text-amber-300">慢 50</span> ={' '}
              <span className="text-emerald-300">速度差 30 km/h</span> · t = {simT.toFixed(1)} h
            </span>
          )}
        </div>
      </div>

      {/* 60fps Railway Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[215px] sm:h-[240px]">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Dispatch Controls */}
      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        {level === 2 && (
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-rose-300 shrink-0">🎛️ 调乙车速度：</span>
            <input
              type="range"
              min={30}
              max={80}
              step={5}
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
            onClick={() => {
              setSimT(0);
              setRunning(true);
              setWarnText(null);
              mathSfx.playPop();
            }}
            className="h-11 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            发车实况演示
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={`h-11 rounded-xl font-black text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 ${
              isMeetTarget
                ? 'bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 shadow-lg'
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
