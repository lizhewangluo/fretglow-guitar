import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles, RotateCcw, Copy } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

export const AreaScissorsEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Level 1: Parallelogram cut & drag (base 6, height 4, cutOff 2 -> area 24)
  const [cutDone, setCutDone] = useState(false);
  const [slideProg, setSlideProg] = useState(0); // 0..1
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartProgRef = useRef(0);

  // Level 2 & 3: Clone + 180° rotation around midpoint
  const [cloned, setCloned] = useState(false);
  const [rotDeg, setRotDeg] = useState(0); // 0..180
  const [bossPicked, setBossPicked] = useState<number | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setCutDone(false);
    setSlideProg(0);
    setCloned(false);
    setRotDeg(0);
    setBossPicked(null);
    setWarnText(null);
    setCleared(false);
  }, [level]);

  // Trigger completion for L1 & L2 once snapped
  useEffect(() => {
    if (cleared) return;
    if (level === 1 && cutDone && slideProg >= 0.98) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: '平行四边形面积 = 长方形面积 = 底 6 × 高 4 = 24',
          praiseText: '剪拼成功！左侧小三角完美补到右边，平行四边形秒变长方形！',
          stars: 3,
        });
      }, 450);
    } else if (level === 2 && cloned && rotDeg >= 178) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: '三角形面积 = 平行四边形面积 ÷ 2 = 8 × 5 ÷ 2 = 20',
          praiseText: '转得漂亮！两个一样的三角形拼成平行四边形，所以 1 个别忘除以 2！',
          stars: 3,
        });
      }, 450);
    }
  }, [level, cutDone, slideProg, cloned, rotDeg, cleared, onLevelComplete]);

  // 60fps Canvas Render Loop
  useEffect(() => {
    let raf = 0;
    const render = (now: number) => {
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

      // Subtle Blueprint Grid
      ctx.strokeStyle = 'rgba(56,189,248,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

      if (level === 1) {
        // Level 1: Parallelogram -> Rectangle (Base 6, Height 4, Shear 2)
        const unit = Math.min((W - 88) / 8.5, (H - 76) / 4.6, 36);
        const baseW = 6 * unit;
        const hPx = 4 * unit;
        const shear = 2 * unit;
        const startX = (W - (baseW + shear)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        // Target glowing ghost pocket on the right when cut
        if (cutDone && slideProg < 0.98) {
          ctx.save();
          ctx.strokeStyle = `rgba(52,211,153,${0.4 + 0.45 * pulse})`;
          ctx.fillStyle = `rgba(52,211,153,${0.08 + 0.06 * pulse})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(startX + baseW, bottomY);
          ctx.lineTo(startX + baseW + shear, topY);
          ctx.lineTo(startX + baseW + shear, bottomY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#34D399';
          ctx.font = '700 11.5px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('拖到这里磁吸', startX + baseW + shear * 0.65, bottomY - hPx * 0.3);
          ctx.restore();
        }

        // Main Right Trapezoid body (stays put)
        ctx.save();
        ctx.fillStyle = slideProg >= 0.98 ? 'rgba(16,185,129,0.28)' : 'rgba(14,165,233,0.26)';
        ctx.strokeStyle = slideProg >= 0.98 ? '#34D399' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(startX + shear, topY);
        ctx.lineTo(startX + shear + baseW, topY);
        ctx.lineTo(startX + baseW, bottomY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Left Cuttable/Draggable Triangle
        const shiftX = cutDone ? slideProg * baseW : 0;
        const liftY = cutDone && slideProg > 0.02 && slideProg < 0.98 ? -Math.sin(slideProg * Math.PI) * 14 : 0;
        ctx.save();
        ctx.translate(shiftX, liftY);
        ctx.fillStyle = slideProg >= 0.98 ? 'rgba(16,185,129,0.34)' : cutDone ? 'rgba(251,191,36,0.35)' : 'rgba(14,165,233,0.26)';
        ctx.strokeStyle = slideProg >= 0.98 ? '#34D399' : cutDone ? '#FBBF24' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(startX, bottomY);
        ctx.lineTo(startX + shear, topY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (cutDone && slideProg < 0.98) {
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 12px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👆拖我', startX + shear * 0.62, bottomY - hPx * 0.3);
        }
        ctx.restore();

        // Altitude dashed cut line
        ctx.save();
        ctx.strokeStyle = '#FF4D6D';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(startX + shear, topY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FF4D6D';
        ctx.font = '700 12.5px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('高 = 4', startX + shear + 6, (topY + bottomY) / 2);
        ctx.restore();

        // Base label
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          slideProg >= 0.98 ? '长 = 原底 = 6（完美长方形！）' : '底 = 6',
          startX + shear + baseW / 2 - (slideProg >= 0.98 ? 0 : shear / 2),
          bottomY + 20
        );
      } else if (level === 2) {
        // Level 2: Triangle (base 8, height 5) + Clone rotating 180° around right edge midpoint!
        const unit = Math.min((W - 90) / 11, (H - 76) / 5.8, 30);
        const baseW = 8 * unit;
        const hPx = 5 * unit;
        const apexOff = 2.2 * unit;
        const baseX = (W - (baseW + 2 * unit)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        const A = { x: baseX, y: bottomY };
        const B = { x: baseX + baseW, y: bottomY };
        const C = { x: baseX + apexOff, y: topY };
        // Midpoint of right edge BC
        const midX = (B.x + C.x) / 2;
        const midY = (B.y + C.y) / 2;

        // Original Triangle
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.lineTo(C.x, C.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Altitude
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(C.x, C.y);
        ctx.lineTo(C.x, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('高 = 5', C.x + 6, (topY + bottomY) / 2);

        // Cloned Triangle rotating smoothly around (midX, midY)
        if (cloned) {
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate((rotDeg * Math.PI) / 180);
          ctx.translate(-midX, -midY);
          ctx.fillStyle = rotDeg >= 178 ? 'rgba(52,211,153,0.32)' : 'rgba(255,77,109,0.28)';
          ctx.strokeStyle = rotDeg >= 178 ? '#34D399' : '#FF4D6D';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.lineTo(C.x, C.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Pivot dot
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(midX, midY, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('底 = 8', (A.x + B.x) / 2, bottomY + 20);
      } else {
        // Level 3 Boss: Trapezoid (top 4, bottom 8, height 5) + Clone rotating 180° around right leg midpoint!
        const unit = Math.min((W - 84) / 13.5, (H - 76) / 5.8, 28);
        const topW = 4 * unit;
        const botW = 8 * unit;
        const hPx = 5 * unit;
        const leftIndent = 1.6 * unit;
        const startX = (W - (botW + topW)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        const P0 = { x: startX, y: bottomY };
        const P1 = { x: startX + botW, y: bottomY };
        const P2 = { x: startX + leftIndent + topW, y: topY };
        const P3 = { x: startX + leftIndent, y: topY };
        const midX = (P1.x + P2.x) / 2;
        const midY = (P1.y + P2.y) / 2;

        // Original Trapezoid
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(P0.x, P0.y);
        ctx.lineTo(P1.x, P1.y);
        ctx.lineTo(P2.x, P2.y);
        ctx.lineTo(P3.x, P3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Altitude
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(P3.x, P3.y);
        ctx.lineTo(P3.x, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('高=5', P3.x + 5, (topY + bottomY) / 2);

        if (cloned) {
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate((rotDeg * Math.PI) / 180);
          ctx.translate(-midX, -midY);
          ctx.fillStyle = rotDeg >= 178 ? 'rgba(52,211,153,0.30)' : 'rgba(255,77,109,0.28)';
          ctx.strokeStyle = rotDeg >= 178 ? '#34D399' : '#FF4D6D';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(P0.x, P0.y);
          ctx.lineTo(P1.x, P1.y);
          ctx.lineTo(P2.x, P2.y);
          ctx.lineTo(P3.x, P3.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(midX, midY, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#38BDF8';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('上底=4', (P2.x + P3.x) / 2, topY - 8);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(
          rotDeg >= 178 ? '总底 = 下底 8 + 上底 4 = 12' : '下底 = 8',
          rotDeg >= 178 ? startX + (botW + topW) / 2 : (P0.x + P1.x) / 2,
          bottomY + 20
        );
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [level, cutDone, slideProg, cloned, rotDeg]);

  // Direct Canvas Pointer Dragging for Level 1!
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (level !== 1 || !cutDone || cleared) return;
    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartProgRef.current = slideProg;
    e.currentTarget.setPointerCapture(e.pointerId);
    mathSfx.playPop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || level !== 1) return;
    const dx = e.clientX - dragStartXRef.current;
    const next = Math.max(0, Math.min(1, dragStartProgRef.current + dx / 180));
    setSlideProg(next > 0.92 ? 1 : next);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleBossPick = (ans: number) => {
    if (cleared) return;
    setBossPicked(ans);
    if (ans === 30) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: '梯形面积 = (上底 4 + 下底 8) × 高 5 ÷ 2 = 60 ÷ 2 = 30',
        praiseText: '太厉害了！没掉进“忘记除以 2”的陷阱，你已彻底打通小学三大面积推导！',
        stars: 3,
      });
    } else if (ans === 60) {
      mathSfx.playWarn();
      setWarnText('60 是「两个梯形」拼成的整个大平行四边形面积！1 个梯形记得要除以 2 哦！');
    } else {
      mathSfx.playWarn();
      setWarnText('再算一遍：拼成的大平行四边形底是 4+8=12，高是 5，除以 2 等于多少？');
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Formula Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="text-[17px] sm:text-[21px] font-black text-white">
          {level === 1 &&
            (slideProg >= 0.98 ? (
              <span>
                <span className="text-emerald-400">长方形面积</span> = <span className="text-sky-300">底 6</span> ×{' '}
                <span className="text-rose-400">高 4</span> = <span className="text-amber-300">24</span>
              </span>
            ) : (
              <span>
                平行四边形：<span className="text-sky-300">底 6</span> · <span className="text-rose-400">高 4</span> → 剪拼转化！
              </span>
            ))}
          {level === 2 &&
            (rotDeg >= 178 ? (
              <span>
                <span className="text-sky-300">1个三角形</span> = (8 × 5) <span className="text-rose-400">÷ 2</span> ={' '}
                <span className="text-amber-300">20</span>
              </span>
            ) : (
              <span>
                三角形：<span className="text-sky-300">底 8</span> · <span className="text-amber-300">高 5</span> → 双拼旋转 180°！
              </span>
            ))}
          {level === 3 &&
            (rotDeg >= 178 ? (
              <span>
                <span className="text-emerald-300">2个梯形</span> = (4 + 8) × 5 = 60 →{' '}
                <span className="text-amber-300">1个梯形 = {cleared ? '30' : '?'}</span>
              </span>
            ) : (
              <span>
                梯形：上底 4 · 下底 8 · 高 5 → 复制并旋转 180° 拼大平行四边形！
              </span>
            ))}
        </div>
      </div>

      {/* 60fps Interactive Canvas Stage */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[240px] sm:h-[270px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${level === 1 && cutDone ? 'cursor-grab active:cursor-grabbing' : ''}`}
        />
        <button
          type="button"
          onClick={() => {
            setCutDone(false);
            setSlideProg(0);
            setCloned(false);
            setRotDeg(0);
            setWarnText(null);
            mathSfx.playPop();
          }}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置图形
        </button>
      </div>

      {/* Hands-On Controls */}
      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        {level === 1 ? (
          !cutDone ? (
            <button
              type="button"
              onClick={() => {
                setCutDone(true);
                mathSfx.playSlice();
              }}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95"
            >
              <Scissors className="w-4 h-4" />
              ✂️ 沿着红色虚线高「咔嚓」剪开！
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-amber-300 shrink-0">👉 向右平移：</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(slideProg * 100)}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100;
                  setSlideProg(v > 0.95 ? 1 : v);
                }}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[12px] font-bold text-slate-300 shrink-0">
                {slideProg >= 0.98 ? '已磁吸 ✓' : `${Math.round(slideProg * 100)}%`}
              </span>
            </div>
          )
        ) : !cloned ? (
          <button
            type="button"
            onClick={() => {
              setCloned(true);
              mathSfx.playPop();
            }}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95"
          >
            <Copy className="w-4 h-4" />
            ✨ 复制一个完全相同的{level === 2 ? '三角形' : '梯形'}！
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-emerald-300 shrink-0">🔄 旋转拼合：</span>
              <input
                type="range"
                min={0}
                max={180}
                step={2}
                value={rotDeg}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  setRotDeg(deg >= 174 ? 180 : deg);
                }}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[13px] font-black text-amber-300 shrink-0 min-w-[46px] text-right">
                {rotDeg}°
              </span>
            </div>

            {level === 3 && rotDeg >= 178 && !cleared && (
              <div className="space-y-2 pt-1 border-t border-white/10">
                <div className="text-center text-[13px] font-bold text-amber-300">
                  <Sparkles className="w-4 h-4 inline mr-1" />
                  Boss 陷阱题：大平行四边形面积是 60，那「1 个梯形」的面积是多少？
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[30, 40, 60].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleBossPick(opt)}
                      className={`h-11 rounded-xl font-black text-[17px] active:scale-95 border ${
                        bossPicked === opt && opt !== 30
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          ⚠️ {warnText}
        </div>
      )}
    </div>
  );
};
