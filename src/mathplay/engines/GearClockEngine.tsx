import React, { useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, Sparkles } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface ClockLevel {
  startMin: number; // minutes from 00:00 (e.g., 8:00 = 480)
  targetMin: number;
  prompt: string;
  formulaOk: string;
}

const LEVELS: Record<1 | 2 | 3, ClockLevel> = {
  1: {
    startMin: 8 * 60,
    targetMin: 8 * 60 + 30,
    prompt: '从 8:00 出发，拨动分针到「8:30」，观察时针正好爬到 8 和 9 正中间！',
    formulaOk: '8:00 + 30 分钟 = 8:30（分针走半圈，时针走半大格！）',
  },
  2: {
    startMin: 9 * 60 + 20,
    targetMin: 10 * 60 + 5,
    prompt: '现在 9:20，列车需行驶「45 分钟」，把分针拨动经过 45 分钟准时进站！',
    formulaOk: '9:20 + 45 分钟 = 9:65 = 10:05（满 60 分钟进 1 小时！）',
  },
  3: {
    startMin: 10 * 60 + 15,
    targetMin: 11 * 60 + 10,
    prompt: 'Boss 调度：列车 10:15 发车，全程「55 分钟」，精准拨出到站时刻！',
    formulaOk: '10:15 + 55 分钟 = 10:70 = 11:10（跨整点满 60 进 1！）',
  },
};

function fmtTime(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 720) + 720) % 720;
  const h = Math.floor(norm / 60) || 12;
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GearClockEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [curMin, setCurMin] = useState(cfg.startMin);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const draggingRef = useRef(false);
  const lastAngleRef = useRef(0);
  const curMinRef = useRef(curMin);
  curMinRef.current = curMin;

  useEffect(() => {
    setCurMin(cfg.startMin);
    setWarnText(null);
    setCleared(false);
  }, [level, cfg.startMin]);

  const elapsed = curMin - cfg.startMin;
  const isTargetMatch = Math.round(curMin) === cfg.targetMin;

  // 60fps Canvas with real interlocking 12:1 animated brass gears + hands
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 250;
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

      // Outer watch rim
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(cx, cy, R + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isTargetMatch ? '#34D399' : '#F59E0B';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Background subtle interlocking 12:1 gears!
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

      // Tick marks & numbers 1..12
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

      // Hour Hand (Amber, thick)
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(hourAngle) * (R * 0.52), cy + Math.sin(hourAngle) * (R * 0.52));
      ctx.stroke();

      // Minute Hand (Cyan, draggable knob at tip!)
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

      // Center pin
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
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (cleared) return;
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
    setCurMin((prev) => Math.max(cfg.startMin - 30, Math.min(cfg.startMin + 120, prev + deltaMins)));
    setWarnText(null);
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setCurMin((prev) => Math.round(prev / 5) * 5);
    mathSfx.playSnap();
  };

  const stepMinutes = (delta: number) => {
    if (cleared) return;
    setWarnText(null);
    setCurMin((prev) => Math.max(cfg.startMin - 30, Math.min(cfg.startMin + 120, Math.round(prev) + delta)));
    mathSfx.playPop(delta > 0 ? 2 : -1);
  };

  const handleDispatchTrain = () => {
    if (isTargetMatch) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: cfg.formulaOk,
        praiseText: `准点发车！分针转着走，时针按 12:1 比例跟着爬，时间换算全掌握！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      const diff = cfg.targetMin - Math.round(curMin);
      setWarnText(
        diff > 0
          ? `现在是 ${fmtTime(curMin)}，还差 ${diff} 分钟才到目标时刻哦，再顺时针拨一点！`
          : `现在是 ${fmtTime(curMin)}，拨过头 ${Math.abs(diff)} 分钟啦，往回退一点点！`
      );
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Digital + Elapsed Time Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center flex-wrap gap-3 text-[20px] sm:text-[24px] font-black font-mono">
          <span className="text-amber-300">{fmtTime(cfg.startMin)}</span>
          <span className="text-slate-400 text-[16px]">
            {elapsed >= 0 ? `+ ${Math.round(elapsed)} 分` : `${Math.round(elapsed)} 分`}
          </span>
          <span className="text-slate-400">=</span>
          <span
            className={`px-3 py-0.5 rounded-xl border ${
              isTargetMatch
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-sky-500/15 border-sky-400/50 text-sky-300'
            }`}
          >
            {fmtTime(curMin)}
          </span>
        </div>
        <p className="text-[12px] text-slate-400 mt-1">{cfg.prompt}</p>
      </div>

      {/* Interactive 60fps Gear Clock Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[240px] sm:h-[265px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />
        <div className="absolute top-2.5 left-3 text-[11px] font-bold text-sky-300/90">
          👆 直接在表盘划圈拨分针
        </div>
        <button
          type="button"
          onClick={() => {
            setCurMin(cfg.startMin);
            setWarnText(null);
            mathSfx.playPop();
          }}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 复位
        </button>
      </div>

      {/* Precision Stepper + Dispatch Train Button */}
      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {[-15, -5, 5, 15].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => stepMinutes(d)}
              className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[13px] active:scale-95"
            >
              {d > 0 ? `+${d}分` : `${d}分`}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDispatchTrain}
          className={`w-full h-12 rounded-xl font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
            isTargetMatch
              ? 'bg-gradient-to-r from-emerald-400 to-amber-400 text-slate-950 shadow-lg'
              : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          {isTargetMatch ? <Sparkles className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          🚂 确认时刻 {fmtTime(curMin)} · 准点发车！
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
