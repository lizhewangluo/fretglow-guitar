import React, { useEffect, useRef, useState } from 'react';
import { Volume2, RotateCcw } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface FarmLevel {
  heads: number;
  rabbits: number;
  options: number[];
}

const LEVELS: Record<1 | 2 | 3, FarmLevel> = {
  1: { heads: 8, rabbits: 3, options: [2, 3, 4] },
  2: { heads: 15, rabbits: 6, options: [5, 6, 7] },
  3: { heads: 35, rabbits: 12, options: [10, 12, 14] },
};

export const ChickenFarmEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const feet = cfg.heads * 2 + cfg.rabbits * 2;
  const remainFeet = feet - cfg.heads * 2;
  const chicks = cfg.heads - cfg.rabbits;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [whistled, setWhistled] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const animRef = useRef({ lift: 0, morph: 0, wave: 0, targetLift: 0, targetMorph: 0 });
  animRef.current.targetLift = whistled ? 1 : 0;
  animRef.current.targetMorph = cleared ? 1 : whistled ? 0.55 : 0;

  useEffect(() => {
    setWhistled(false);
    setPicked(null);
    setWarnText(null);
    setCleared(false);
    animRef.current = { lift: 0, morph: 0, wave: 0, targetLift: 0, targetMorph: 0 };
  }, [level]);

  useEffect(() => {
    let raf = 0;
    const draw = (now: number) => {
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

      const st = animRef.current;
      st.lift += (st.targetLift - st.lift) * 0.09;
      st.morph += (st.targetMorph - st.morph) * 0.08;
      if (st.wave > 0.01) st.wave *= 0.93;
      else st.wave = 0;

      // Whistle shockwave
      if (st.wave > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(253,224,71,${st.wave * 0.75})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(W / 2, 24, Math.max(2, (1 - st.wave) * Math.max(W, H) * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const cols = cfg.heads <= 8 ? 4 : cfg.heads <= 15 ? 5 : 7;
      const rows = Math.ceil(cfg.heads / cols);
      const padX = Math.max(18, W * 0.06);
      const padY = 18;
      const cellW = (W - padX * 2) / cols;
      const cellH = Math.min(62, (H - padY * 2) / Math.max(1, rows));
      const startY = (H - cellH * rows) / 2 + cellH * 0.45;
      const r = Math.max(7, Math.min(cellW, cellH) * 0.27);
      const bob = Math.sin(now * 0.004) * 1.4;

      for (let i = 0; i < cfg.heads; i++) {
        const isRab = i < cfg.rabbits;
        const c = i % cols;
        const rw = Math.floor(i / cols);
        const cx = padX + c * cellW + cellW / 2;
        const cy = startY + rw * cellH + (isRab ? 0 : st.lift * 3) + bob * (i % 2 === 0 ? 1 : -0.6);

        // Rabbit ears (strictly positive ellipse radii!)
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
        // Chick comb
        if (!isRab && st.morph > 0.05) {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(cx, cy - r - 2 * st.morph, Math.max(1, r * 0.28 * st.morph), 0, Math.PI * 2);
          ctx.fill();
        }

        // Body
        ctx.fillStyle = st.morph > 0.2 ? (isRab ? '#FB7185' : '#34D399') : '#38BDF8';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(cx - r * 0.28, cy - r * 0.1, 1.5, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.28, cy - r * 0.1, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Front 2 feet lift when whistle blows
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

        // Rabbit extra 2 golden legs stay on ground!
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
  }, [cfg.heads, cfg.rabbits]);

  const handleWhistle = () => {
    setWhistled(true);
    animRef.current.wave = 1;
    setWarnText(null);
    mathSfx.playChime();
  };

  const handlePickRabbits = (ans: number) => {
    if (cleared) return;
    setPicked(ans);
    if (ans === cfg.rabbits) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `余脚 ${feet} − ${cfg.heads}×2 = ${remainFeet} 只 → 兔 = ${remainFeet} ÷ 2 = ${cfg.rabbits} 只，鸡 = ${chicks} 只`,
        praiseText: `吹哨神技大成功！地上发光的 ${remainFeet} 只金脚全是兔子多出的后脚，立刻算出 ${cfg.rabbits} 只大兔子！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`看地上发光的 ${remainFeet} 只金脚，每只兔子留 2 只脚在地上，${remainFeet} ÷ 2 等于几只兔？`);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Formula */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[17px] sm:text-[21px] font-black">
          <span className="text-sky-300">共 {cfg.heads} 个头</span>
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
        <p className="text-[12px] text-slate-400 mt-1">
          {!whistled
            ? `📢 第 1 步：点击下方「吹响魔法哨」，命令全部 ${cfg.heads} 只小动物同时抬起 2 只脚！`
            : cleared
              ? `🎉 兔子 ${cfg.rabbits} 只，小鸡 ${chicks} 只！`
              : `✨ 抬起 ${cfg.heads}×2 = ${cfg.heads * 2} 只脚后，地上发光的 ${remainFeet} 只脚全是兔子的！选出有几只兔：`}
        </p>
      </div>

      {/* 60fps Farm Canvas */}
      <div className="rounded-2xl bg-[#13281F] border border-emerald-400/20 overflow-hidden h-[230px] sm:h-[260px] relative">
        <canvas ref={canvasRef} className="w-full h-full block" />
        {whistled && (
          <button
            type="button"
            onClick={() => {
              setWhistled(false);
              setPicked(null);
              setCleared(false);
              setWarnText(null);
              mathSfx.playPop();
            }}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/40 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> 重吹
          </button>
        )}
      </div>

      {/* Controls */}
      {!whistled ? (
        <button
          type="button"
          onClick={handleWhistle}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[15px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95"
        >
          <Volume2 className="w-4 h-4" />
          📢 吹响魔法哨！全员抬起 2 只脚！
        </button>
      ) : !cleared ? (
        <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-2.5">
          <div className="text-center text-[13px] font-bold text-amber-300">
            🐰 地上还剩 {remainFeet} 只发光金脚（每只兔 2 只），笼子里有几只兔子？
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {cfg.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handlePickRabbits(opt)}
                className={`h-11 rounded-xl font-black text-[16px] border active:scale-95 ${
                  picked === opt && opt !== cfg.rabbits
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
