import React, { useEffect, useRef, useState } from 'react';
import { Scale, RotateCcw, Divide, Minus, AlertTriangle } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface EqLevel {
  coeff: number; // number of x boxes on left
  leftConst: number; // constant weights on left
  rightConst: number; // constant weights on right
  xAnswer: number;
}

const LEVELS: Record<1 | 2 | 3, EqLevel> = {
  1: { coeff: 1, leftConst: 3, rightConst: 8, xAnswer: 5 },
  2: { coeff: 2, leftConst: 3, rightConst: 11, xAnswer: 4 },
  3: { coeff: 3, leftConst: 4, rightConst: 19, xAnswer: 5 },
};

export const BalanceEquationEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [leftX, setLeftX] = useState(cfg.coeff);
  const [leftNum, setLeftNum] = useState(cfg.leftConst);
  const [rightNum, setRightNum] = useState(cfg.rightConst);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  // Spring physics refs for buttery 60fps beam oscillation!
  const angleRef = useRef(0);
  const velRef = useRef(0);
  const stateRef = useRef({ leftX, leftNum, rightNum, xVal: cfg.xAnswer, cleared: false });
  stateRef.current = { leftX, leftNum, rightNum, xVal: cfg.xAnswer, cleared };

  useEffect(() => {
    setLeftX(cfg.coeff);
    setLeftNum(cfg.leftConst);
    setRightNum(cfg.rightConst);
    setWarnText(null);
    setCleared(false);
    angleRef.current = 0;
    velRef.current = 0;
  }, [level, cfg.coeff, cfg.leftConst, cfg.rightConst]);

  const leftWeight = leftX * cfg.xAnswer + leftNum;
  const rightWeight = rightNum;
  const isBalanced = leftWeight === rightWeight;
  const isSolved = isBalanced && leftX === 1 && leftNum === 0;

  useEffect(() => {
    if (isSolved && !cleared) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      window.setTimeout(() => {
        onLevelComplete({
          formulaText: `${cfg.coeff > 1 ? `${cfg.coeff}x` : 'x'} + ${cfg.leftConst} = ${cfg.rightConst}  ⇒  x = ${cfg.xAnswer}`,
          praiseText: `等式天平大师！你用“两边同步操作”稳稳保住天平平衡，解出了神秘礼盒 x = ${cfg.xAnswer}！`,
          stars: 3,
        });
      }, 600);
    }
  }, [isSolved, cleared, cfg, onLevelComplete]);

  // 60fps Real Physics Spring-Damped Scale Canvas!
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

      const st = stateRef.current;
      const diff = st.rightNum - (st.leftX * st.xVal + st.leftNum);
      const targetAngle = Math.max(-0.26, Math.min(0.26, diff * 0.14));
      // Spring-damper physics
      velRef.current += (targetAngle - angleRef.current) * 0.14;
      velRef.current *= 0.80;
      angleRef.current += velRef.current;

      const cx = W / 2;
      const pivotY = H * 0.36;
      const beamHalf = Math.min(W * 0.34, 150);
      const ang = angleRef.current;

      // Pedestal / Fulcrum
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx - 26, H - 14);
      ctx.lineTo(cx + 26, H - 14);
      ctx.lineTo(cx, pivotY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 56, H - 16, 112, 8);

      // Beam endpoints
      const lx = cx - Math.cos(ang) * beamHalf;
      const ly = pivotY - Math.sin(ang) * beamHalf;
      const rx = cx + Math.cos(ang) * beamHalf;
      const ry = pivotY + Math.sin(ang) * beamHalf;

      // Status indicator dot at pivot
      const balancedNow = Math.abs(diff) === 0;
      ctx.strokeStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.fillStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.beginPath();
      ctx.arc(cx, pivotY, 8, 0, Math.PI * 2);
      ctx.fill();

      // Status badge at top-left (plenty of clearance from top-right Reset button on 393px phones!)
      ctx.font = '800 12.5px -apple-system,sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.fillText(balancedNow ? '⚖️ 天平平衡（等式成立）' : '⚠️ 天平歪斜（失衡！）', 14, 24);

      const ropeLen = Math.min(62, H * 0.24);
      const panW = Math.min(118, W * 0.32);

      const drawPan = (px: number, py: number, isLeft: boolean) => {
        const panY = py + ropeLen;
        // Ropes
        ctx.strokeStyle = 'rgba(203,213,225,0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - panW * 0.42, panY);
        ctx.moveTo(px, py);
        ctx.lineTo(px + panW * 0.42, panY);
        ctx.stroke();

        // Tray
        ctx.fillStyle = '#64748B';
        ctx.fillRect(px - panW / 2, panY, panW, 7);

        if (isLeft) {
          // Draw mystery X boxes + golden 1-weights
          const boxSize = 26;
          const totalItems = st.leftX + Math.min(st.leftNum, 6);
          const spacing = Math.min(28, (panW - 8) / Math.max(1, totalItems));
          const startX = px - ((totalItems - 1) * spacing) / 2;

          for (let i = 0; i < st.leftX; i++) {
            const bx = startX + i * spacing - boxSize / 2;
            const by = panY - boxSize - 2;
            ctx.fillStyle = st.cleared ? '#34D399' : '#8B5CF6';
            ctx.fillRect(bx, by, boxSize, boxSize);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx, by, boxSize, boxSize);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '900 13px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(st.cleared ? String(st.xVal) : 'x', bx + boxSize / 2, by + 17);
          }

          for (let j = 0; j < st.leftNum; j++) {
            const col = j % 4;
            const row = Math.floor(j / 4);
            const wx = startX + (st.leftX + col) * Math.min(22, spacing) - 9;
            const wy = panY - 18 - row * 19;
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.arc(wx + 9, wy + 8, 8.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = '800 10px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('1', wx + 9, wy + 11.5);
          }

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          const lbl =
            st.leftNum > 0 ? `${st.leftX > 1 ? st.leftX : ''}x + ${st.leftNum}` : `${st.leftX > 1 ? st.leftX : ''}x`;
          ctx.fillText(lbl, px, panY + 24);
        } else {
          // Right pan golden weights stacked cleanly (max 5 per row)
          const perRow = 5;
          const cols = Math.min(perRow, st.rightNum);
          for (let j = 0; j < st.rightNum; j++) {
            const c = j % perRow;
            const r = Math.floor(j / perRow);
            const wx = px - ((cols - 1) * 18) / 2 + c * 18;
            const wy = panY - 10 - r * 17;
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.arc(wx, wy, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = '800 9px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('1', wx, wy + 3);
          }
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(st.rightNum), px, panY + 24);
        }
      };

      drawPan(lx, ly, true);
      drawPan(rx, ry, false);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleCheatLeftOnly = () => {
    if (cleared || leftNum <= 0) return;
    setLeftNum((v) => v - 1);
    mathSfx.playWarn();
    setWarnText('哎呀！只拿走左边 1 个砝码，天平立刻歪倒啦！快点「补拿右边 1 个」恢复平衡！');
  };

  const handleFixRight = () => {
    if (rightNum <= 0) return;
    setRightNum((v) => v - 1);
    mathSfx.playChime();
    setWarnText(null);
  };

  const handleSubBoth = () => {
    if (cleared) return;
    if (!isBalanced) {
      mathSfx.playWarn();
      setWarnText('天平现在还没平衡呢！先点「补拿右边 1 个」让天平恢复水平！');
      return;
    }
    if (leftNum <= 0) {
      mathSfx.playWarn();
      setWarnText(`左盘已经没有散装砝码了！现在是 ${leftX}x = ${rightNum}，试试「两边同时除以 ${leftX}」！`);
      return;
    }
    setLeftNum((v) => v - 1);
    setRightNum((v) => v - 1);
    setWarnText(null);
    mathSfx.playChime();
  };

  const handleDivideBoth = () => {
    if (cleared) return;
    if (!isBalanced) {
      mathSfx.playWarn();
      setWarnText('先让天平恢复平衡再做等分哦！');
      return;
    }
    if (leftNum > 0) {
      mathSfx.playWarn();
      setWarnText(`左盘还有 ${leftNum} 个散装砝码没清掉！先把两边同时减掉 ${leftNum} 个砝码！`);
      return;
    }
    if (leftX <= 1) return;
    setRightNum((v) => Math.round(v / leftX));
    setLeftX(1);
    setWarnText(null);
    mathSfx.playSnap();
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Equation Header */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center gap-2 text-[22px] sm:text-[26px] font-black">
          <span className="text-violet-300">
            {leftX > 1 ? `${leftX}x` : 'x'}
            {leftNum > 0 ? ` + ${leftNum}` : ''}
          </span>
          <span className={isBalanced ? 'text-emerald-400' : 'text-rose-400'}>{isBalanced ? '=' : '≠'}</span>
          <span className="text-amber-300">{rightNum}</span>
        </div>
        <div className="text-[12px] text-slate-400 mt-1">
          {cleared
            ? `🎉 礼盒打开！x = ${cfg.xAnswer}！`
            : !isBalanced
              ? '⚠️ 天平失衡！右边太重了，补拿右边砝码恢复平衡！'
              : leftNum > 0
                ? `🎯 目标：让紫色礼盒 x 单独留在左边！先用「两边同时减 1」清掉左盘的 ${leftNum} 个砝码`
                : `🎯 散装砝码清空啦！现在点「两边同时除以 ${leftX}」找出 1 个 x 等于几！`}
        </div>
      </div>

      {/* 60fps Spring Physics Balance Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[230px] sm:h-[260px] relative">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <button
          type="button"
          onClick={() => {
            setLeftX(cfg.coeff);
            setLeftNum(cfg.leftConst);
            setRightNum(cfg.rightConst);
            setWarnText(null);
            setCleared(false);
            mathSfx.playPop();
          }}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置天平
        </button>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {!isBalanced ? (
          <button
            type="button"
            onClick={handleFixRight}
            className="sm:col-span-2 h-12 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95"
          >
            <Scale className="w-4 h-4" />
            🔧 补拿走右边 1 个砝码（恢复平衡！）
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={cleared || leftNum <= 0}
              onClick={handleSubBoth}
              className={`h-12 rounded-xl font-extrabold text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 ${
                leftNum > 0
                  ? 'bg-gradient-to-r from-sky-400 to-indigo-500 text-white shadow-md'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              <Minus className="w-4 h-4" />
              ⚖️ 两边同时减 1（剩 {leftNum} 次）
            </button>

            {cfg.coeff > 1 ? (
              <button
                type="button"
                disabled={cleared || leftX <= 1}
                onClick={handleDivideBoth}
                className={`h-12 rounded-xl font-extrabold text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 ${
                  leftNum === 0 && leftX > 1
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg animate-pulse'
                    : 'bg-slate-700 text-white'
                }`}
              >
                <Divide className="w-4 h-4" />
                ✂️ 两边同时除以 {leftX}
              </button>
            ) : (
              <button
                type="button"
                disabled={cleared || leftNum <= 0}
                onClick={handleCheatLeftOnly}
                className="h-12 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 font-bold text-[13px] inline-flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40"
              >
                <AlertTriangle className="w-4 h-4" />
                😈 试试只拿左边 1 个会怎样？
              </button>
            )}

            {cfg.coeff > 1 && leftNum > 0 && !cleared && (
              <button
                type="button"
                onClick={handleCheatLeftOnly}
                className="sm:col-span-2 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-rose-200 font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 active:scale-95"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                好奇体验：如果偷偷只拿左边 1 个砝码，天平会怎样？
              </button>
            )}
          </>
        )}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          {warnText}
        </div>
      )}
    </div>
  );
};
