import React, { useEffect, useState } from 'react';
import { Scissors, Sparkles, RotateCcw } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface PizzaLevel {
  n1: number;
  d1: number;
  n2: number;
  d2: number;
  commonD: number;
  maxMult1: number;
  maxMult2: number;
}

const LEVELS: Record<1 | 2 | 3, PizzaLevel> = {
  1: { n1: 1, d1: 2, n2: 1, d2: 4, commonD: 4, maxMult1: 3, maxMult2: 2 },
  2: { n1: 1, d1: 2, n2: 1, d2: 3, commonD: 6, maxMult1: 4, maxMult2: 3 },
  3: { n1: 2, d1: 3, n2: 1, d2: 4, commonD: 12, maxMult1: 4, maxMult2: 4 },
};

function describeWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

const PizzaSvg: React.FC<{
  totalSlices: number;
  filledSlices: number;
  fillColor: string;
  secondaryFilled?: number;
  secondaryColor?: string;
  size?: number;
}> = ({ totalSlices, filledSlices, fillColor, secondaryFilled = 0, secondaryColor = '#F59E0B', size = 148 }) => {
  const cx = 74;
  const cy = 74;
  const r = 64;
  const step = (Math.PI * 2) / totalSlices;

  return (
    <svg width={size} height={size} viewBox="0 0 148 148" className="drop-shadow-lg">
      {/* Pizza Crust Base */}
      <circle cx={cx} cy={cy} r={r + 5} fill="#B45309" stroke="#FDE68A" strokeWidth="2.5" />
      <circle cx={cx} cy={cy} r={r} fill="#1E293B" />
      {Array.from({ length: totalSlices }).map((_, i) => {
        const a0 = -Math.PI / 2 + i * step;
        const a1 = a0 + step;
        const isFirst = i < filledSlices;
        const isSecond = !isFirst && i < filledSlices + secondaryFilled;
        const fill = isFirst ? fillColor : isSecond ? secondaryColor : 'rgba(255,255,255,0.06)';
        const mid = (a0 + a1) / 2;
        const px = cx + r * 0.56 * Math.cos(mid);
        const py = cy + r * 0.56 * Math.sin(mid);
        return (
          <g key={i}>
            <path d={describeWedge(cx, cy, r, a0, a1)} fill={fill} stroke="#FEF3C7" strokeWidth="2" />
            {(isFirst || isSecond) && (
              <circle cx={px} cy={py} r={totalSlices > 8 ? 3.5 : 5.5} fill="rgba(255,255,255,0.45)" />
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const PizzaFractionEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const [m1, setM1] = useState(1);
  const [m2, setM2] = useState(1);
  const [merged, setMerged] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);

  useEffect(() => {
    setM1(1);
    setM2(1);
    setMerged(false);
    setWarnText(null);
  }, [level]);

  const curN1 = cfg.n1 * m1;
  const curD1 = cfg.d1 * m1;
  const curN2 = cfg.n2 * m2;
  const curD2 = cfg.d2 * m2;
  const isSameUnit = curD1 === curD2;
  const sumN = curN1 + curN2;

  const handleSlice1 = () => {
    if (merged) return;
    setWarnText(null);
    setM1((v) => (v >= cfg.maxMult1 ? 1 : v + 1));
    mathSfx.playSlice();
  };

  const handleSlice2 = () => {
    if (merged) return;
    setWarnText(null);
    setM2((v) => (v >= cfg.maxMult2 ? 1 : v + 1));
    mathSfx.playSlice();
  };

  const handleMerge = () => {
    if (!isSameUnit) {
      mathSfx.playWarn();
      setWarnText(
        `左边每份是 1/${curD1}，右边每份是 1/${curD2}，块头大小不一样拼不进同一个盘子！请点「魔法细切」把两张披萨切成相同的总份数！`
      );
      return;
    }
    setWarnText(null);
    setMerged(true);
    mathSfx.playSnap();
    window.setTimeout(() => {
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${cfg.n1}/${cfg.d1} + ${cfg.n2}/${cfg.d2} = ${curN1}/${curD1} + ${curN2}/${curD2} = ${sumN}/${curD1}`,
        praiseText: `通分大师！把两张披萨都细切成 ${curD1} 等份后，每片大小一样，直接 ${curN1} + ${curN2} = ${sumN} 份！`,
        stars: 3,
      });
    }, 650);
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Color-Coded Fraction Formula */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[20px] sm:text-[24px] font-black">
          <span className="text-rose-400">
            {cfg.n1}/{cfg.d1}
          </span>
          <span className="text-slate-400">+</span>
          <span className="text-amber-400">
            {cfg.n2}/{cfg.d2}
          </span>
          <span className="text-slate-400">=</span>
          <span
            className={`px-2 py-0.5 rounded-lg border ${
              isSameUnit
                ? 'bg-emerald-500/20 border-emerald-400 text-rose-300'
                : 'bg-white/5 border-white/15 text-rose-300'
            }`}
          >
            {curN1}/{curD1}
          </span>
          <span className="text-slate-400">+</span>
          <span
            className={`px-2 py-0.5 rounded-lg border ${
              isSameUnit
                ? 'bg-emerald-500/20 border-emerald-400 text-amber-300'
                : 'bg-white/5 border-white/15 text-amber-300'
            }`}
          >
            {curN2}/{curD2}
          </span>
          {merged && (
            <>
              <span className="text-slate-400">=</span>
              <span className="px-2.5 py-0.5 rounded-xl bg-emerald-400/25 border border-emerald-400 text-emerald-300">
                {sumN}/{curD1}
              </span>
            </>
          )}
        </div>
        <div className="text-[12px] text-slate-400 mt-1">
          {merged
            ? `✨ 合体成功！同分母分数相加，分母 ${curD1} 不变，分子直接相加！`
            : isSameUnit
              ? `✅ 通分成功！两张披萨现在都是 ${curD1} 等份，每片一样大，快点下方合并进大盘！`
              : `🍕 两张披萨份数不同（${curD1} 份 vs ${curD2} 份），点击各自的「魔法细切」把它们切成一样大的份数！`}
        </div>
      </div>

      {/* Interactive Pizzas Stage */}
      {!merged ? (
        <div className="grid grid-cols-2 gap-3">
          {/* Pizza A */}
          <div
            className={`rounded-2xl p-3.5 border-2 flex flex-col items-center gap-2.5 transition-all ${
              isSameUnit ? 'bg-emerald-500/10 border-emerald-400/70' : 'bg-slate-800/80 border-slate-700'
            }`}
          >
            <div className="text-[13px] font-extrabold text-rose-300">
              番茄披萨：{curN1}/{curD1}
              {m1 > 1 && <span className="ml-1 text-[11px] text-slate-400">(细切×{m1})</span>}
            </div>
            <PizzaSvg totalSlices={curD1} filledSlices={curN1} fillColor="#FB7185" size={136} />
            <button
              type="button"
              onClick={handleSlice1}
              className="w-full h-10 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-rose-200 font-bold text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Scissors className="w-3.5 h-3.5" />
              魔法细切（当前 {curD1} 份）
            </button>
          </div>

          {/* Pizza B */}
          <div
            className={`rounded-2xl p-3.5 border-2 flex flex-col items-center gap-2.5 transition-all ${
              isSameUnit ? 'bg-emerald-500/10 border-emerald-400/70' : 'bg-slate-800/80 border-slate-700'
            }`}
          >
            <div className="text-[13px] font-extrabold text-amber-300">
              芝士披萨：{curN2}/{curD2}
              {m2 > 1 && <span className="ml-1 text-[11px] text-slate-400">(细切×{m2})</span>}
            </div>
            <PizzaSvg totalSlices={curD2} filledSlices={curN2} fillColor="#FBBF24" size={136} />
            <button
              type="button"
              onClick={handleSlice2}
              className="w-full h-10 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Scissors className="w-3.5 h-3.5" />
              魔法细切（当前 {curD2} 份）
            </button>
          </div>
        </div>
      ) : (
        /* Unified Merged Serving Plate */
        <div className="rounded-2xl p-5 bg-emerald-500/12 border-2 border-emerald-400 flex flex-col items-center gap-3">
          <div className="text-[15px] font-black text-emerald-300">
            🍽️ 大合体成功：{curN1} 片番茄 + {curN2} 片芝士 = {sumN}/{curD1} 张大披萨！
          </div>
          <PizzaSvg
            totalSlices={curD1}
            filledSlices={curN1}
            fillColor="#FB7185"
            secondaryFilled={curN2}
            secondaryColor="#FBBF24"
            size={168}
          />
          <button
            type="button"
            onClick={() => {
              setMerged(false);
              setM1(1);
              setM2(1);
              mathSfx.playPop();
            }}
            className="text-[12px] text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 再切一次玩玩
          </button>
        </div>
      )}

      {/* Merge Action CTA */}
      {!merged && (
        <button
          type="button"
          onClick={handleMerge}
          className={`w-full h-12 rounded-xl font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
            isSameUnit
              ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-[0_6px_22px_rgba(52,211,153,0.4)] animate-pulse'
              : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          {isSameUnit
            ? `🍕 份数对齐（都是 ${curD1} 份）！一键合体进大盘`
            : '尝试把两张披萨直接合体进大盘'}
        </button>
      )}

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-center text-[12.5px] font-semibold text-rose-200 leading-relaxed">
          ⚠️ {warnText}
        </div>
      )}
    </div>
  );
};
