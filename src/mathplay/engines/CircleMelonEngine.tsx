import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

export const CircleMelonEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Level 1: Rolling wheel d=1 to measure π ≈ 3.14
  const [rollPct, setRollPct] = useState(0); // 0..100

  // Level 2 & 3: Slicing circle into N sectors & zipper-interlocking into πr × r rectangle!
  const [slices, setSlices] = useState(8);
  const [unfoldPct, setUnfoldPct] = useState(0); // 0..100
  const [bossPicked, setBossPicked] = useState<string | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const refState = useRef({ level, rollPct, slices, unfoldPct });
  refState.current = { level, rollPct, slices, unfoldPct };

  useEffect(() => {
    setRollPct(0);
    setSlices(level === 3 ? 32 : 8);
    setUnfoldPct(level === 3 ? 100 : 0);
    setBossPicked(null);
    setWarnText(null);
    setCleared(false);
  }, [level]);

  // Trigger completion for L1 & L2
  useEffect(() => {
    if (cleared) return;
    if (level === 1 && rollPct >= 99) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: '圆的周长 C = π × d ≈ 3.14 × 直径（正好滚到 3.14 处！）',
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
          formulaText: '近似长方形：长 = 半圆周 πr，宽 = 半径 r → 面积 S = πr × r = πr²',
          praiseText: '化曲为直大师！西瓜切得越细，拼出来的图形就越像长 πr、宽 r 的标准长方形！',
          stars: 3,
        });
      }, 450);
    }
  }, [level, rollPct, slices, unfoldPct, cleared, onLevelComplete]);

  // 60fps Canvas Render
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

      const st = refState.current;

      if (st.level === 1) {
        // Rolling Wheel of Diameter = 1 along number line 0..3.6
        const margin = 34;
        const unitPx = Math.min((W - margin * 2) / 3.6, (H - 76) * 0.72);
        const r = unitPx / 2;
        const groundY = H * 0.72;
        const startX = margin + r;

        // Number Line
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
          ctx.fillText(`${k}d`, tx, groundY + 22);
        }

        // π marker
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
        ctx.fillText('π≈3.14d', piX, groundY + 34);

        // Unrolled red circumference ribbon on ruler
        const prog = st.rollPct / 100;
        const dist = prog * Math.PI * unitPx;
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(startX, groundY);
        ctx.lineTo(startX + dist, groundY);
        ctx.stroke();

        // Rolling wheel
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
        // Spokes
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();
        // Red bottom marker dot
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(0, r, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Live distance badge above wheel
        ctx.fillStyle = '#38BDF8';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`已滚 ${(prog * Math.PI).toFixed(2)} 倍直径`, wx, wy - r - 12);
      } else {
        // Level 2 & 3: Watermelon Slicing & Interlocking into πr × r Rectangle!
        const N = st.slices;
        const half = N / 2;
        const p = st.unfoldPct / 100;
        const R = Math.min(W * 0.22, H * 0.34, 78);
        const theta = (Math.PI * 2) / N;
        const stepX = (Math.PI * R) / half;
        const rectW = Math.PI * R;
        const startX = (W - rectW) / 2;
        const rectMidY = H * 0.52;

        // Draw each wedge smoothly interpolating from Circle -> Interlocked Rectangle!
        for (let i = 0; i < N; i++) {
          const isTopHalf = i < half;
          const idxInHalf = isTopHalf ? i : i - half;

          // Circle pose: apex at (W/2, H/2), angle centered at circleMidAngle
          const circCenterAngle = -Math.PI + (i + 0.5) * theta;
          const cApexX = W / 2;
          const cApexY = H * 0.5;

          // Rectangle pose:
          // Top half wedges point DOWN (apex at bottom line, arc on top!)
          // Bottom half wedges point UP (apex at top line, arc on bottom!)
          const rApexX = isTopHalf
            ? startX + (idxInHalf + 0.5) * stepX
            : startX + (idxInHalf + 1) * stepX;
          const rApexY = isTopHalf ? rectMidY + R * 0.5 : rectMidY - R * 0.5;
          const rCenterAngle = isTopHalf ? -Math.PI / 2 : Math.PI / 2;

          // Shortest angular interpolation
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

          // Watermelon rind arc
          ctx.strokeStyle = isTopHalf ? '#FDE047' : '#34D399';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, R, curAng - theta / 2, curAng + theta / 2);
          ctx.stroke();
          ctx.restore();
        }

        // Dimension labels when unfolded!
        if (p > 0.75) {
          ctx.save();
          ctx.globalAlpha = (p - 0.75) / 0.25;
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            st.level === 3 ? '长 = 半圆周 πr = 5π' : '长 = 圆周的一半 = πr',
            W / 2,
            rectMidY - R * 0.5 - 14
          );
          ctx.fillStyle = '#38BDF8';
          ctx.textAlign = 'left';
          ctx.fillText(
            st.level === 3 ? '宽 r=5' : '宽 = r',
            startX + rectW + 10,
            rectMidY + 4
          );
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleDoubleSlices = () => {
    setSlices((prev) => (prev >= 64 ? 8 : prev * 2));
    setWarnText(null);
    mathSfx.playSlice();
  };

  const handleBossPick = (opt: string) => {
    if (cleared) return;
    setBossPicked(opt);
    if (opt === '78.5') {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: 'r = 5 cm → S = πr² = 3.14 × 5² = 3.14 × 25 = 78.5 cm²',
        praiseText: '终极通关！你已经亲手推导出圆周率 π 和圆面积公式 S = πr²！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText('注意：r² 是 5 × 5 = 25（不是 5 × 2 = 10 哦！），再算 3.14 × 25 = ?');
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Formula Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="text-[16px] sm:text-[20px] font-black text-white">
          {level === 1 && (
            <span>
              直径 d = 1 · 滚一圈周长 C ={' '}
              <span className="text-amber-300">{((rollPct / 100) * Math.PI).toFixed(2)} d</span>
            </span>
          )}
          {level === 2 && (
            <span>
              当前切 <span className="text-rose-400">{slices} 等份</span> · 拼成长{' '}
              <span className="text-amber-300">πr</span> × 宽 <span className="text-sky-300">r</span> ={' '}
              <span className="text-emerald-300">πr²</span>
            </span>
          )}
          {level === 3 && (
            <span>
              Boss 实战：半径 r = 5 cm → 长 5π × 宽 5 = <span className="text-amber-300">25π ≈ {cleared ? '78.5' : '?'} cm²</span>
            </span>
          )}
        </div>
      </div>

      {/* 60fps Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[230px] sm:h-[260px]">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Controls */}
      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        {level === 1 ? (
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-amber-300 shrink-0">🛞 滚动圆轮：</span>
            <input
              type="range"
              min={0}
              max={100}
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
                第 1 步：把西瓜切到 ≥ 32 份（当前 <span className="text-rose-400">{slices} 份</span>）
              </span>
              <button
                type="button"
                onClick={handleDoubleSlices}
                className="h-9 px-3.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 font-bold text-[12.5px] inline-flex items-center gap-1 active:scale-95 shrink-0"
              >
                <Scissors className="w-3.5 h-3.5" /> 加倍细切（×2）
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-emerald-300 shrink-0">🧩 交错拼合：</span>
              <input
                type="range"
                min={0}
                max={100}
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
              取 π ≈ 3.14，选出半径 5 cm 圆的精确面积：
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { val: '31.4', lbl: '31.4 cm²' },
                { val: '78.5', lbl: '78.5 cm²' },
                { val: '15.7', lbl: '15.7 cm²' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => handleBossPick(opt.val)}
                  className={`h-11 rounded-xl font-black text-[15px] border active:scale-95 ${
                    bossPicked === opt.val && opt.val !== '78.5'
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  {opt.lbl}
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
