import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { useApp } from '../../services/appState';
import { CIRCLE_OF_FIFTHS, getCapoRecommendation, CHROMATIC_SHARP } from '../../data/musicTheory';
import { findChordByName } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';

export const CircleCapoPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useApp();
  const [mode, setMode] = useState<'circle' | 'capo'>('circle');
  const [selectedIdx, setSelectedIdx] = useState(0); // 0 = C
  const [targetCapoKey, setTargetCapoKey] = useState('Eb');

  const activeKey = CIRCLE_OF_FIFTHS[selectedIdx];
  const capoRec = getCapoRecommendation(targetCapoKey);

  const selectKey = (idx: number) => {
    setSelectedIdx(idx);
    const k = CIRCLE_OF_FIFTHS[idx];
    guitarSynth.strumChord(findChordByName(k.major).frets, { volume: 0.56 });
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>

        <div className="inline-flex p-0.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs">
          <button
            onClick={() => setMode('circle')}
            className={`px-3.5 py-1.5 rounded-full font-bold ${mode === 'circle' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'}`}
          >
            {t('五度圈', 'Circle of 5ths')}
          </button>
          <button
            onClick={() => setMode('capo')}
            className={`px-3.5 py-1.5 rounded-full font-bold ${mode === 'capo' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'}`}
          >
            {t('变调夹半音时钟', 'Capo Clock')}
          </button>
        </div>
      </div>

      {mode === 'circle' ? (
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="text-center">
            <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
              {t('交互式五度圈（点击任意调性听原声）', 'Interactive Circle of Fifths')}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {t('相邻两个调只差 1 个升降号，正下方直接列出本调 7 个顺阶和弦（大小小大大小减）！', 'Adjacent keys differ by only 1 accidental — tap any wedge to see & hear all 7 diatonic chords!')}
            </p>
          </div>

          {/* Interactive SVG Wheel with Safe Inner Hub Radius (V4.5 Geometry Rule!) */}
          <div className="flex justify-center">
            <svg width="310" height="310" viewBox="0 0 310 310" className="select-none">
              {CIRCLE_OF_FIFTHS.map((k, idx) => {
                const startDeg = idx * 30 - 105;
                const endDeg = startDeg + 30;
                const toRad = (d: number) => (d * Math.PI) / 180;
                const rOut = 144;
                const rMid = 96;
                const rIn = 58; // Strict inner clearance hub!
                const cx = 155;
                const cy = 155;

                const arcPath = (r1: number, r2: number) => {
                  const x1 = cx + r2 * Math.cos(toRad(startDeg));
                  const y1 = cy + r2 * Math.sin(toRad(startDeg));
                  const x2 = cx + r2 * Math.cos(toRad(endDeg));
                  const y2 = cy + r2 * Math.sin(toRad(endDeg));
                  const x3 = cx + r1 * Math.cos(toRad(endDeg));
                  const y3 = cy + r1 * Math.sin(toRad(endDeg));
                  const x4 = cx + r1 * Math.cos(toRad(startDeg));
                  const y4 = cy + r1 * Math.sin(toRad(startDeg));
                  return `M ${x1} ${y1} A ${r2} ${r2} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${r1} ${r1} 0 0 0 ${x4} ${y4} Z`;
                };

                const midAngle = toRad(startDeg + 15);
                const mx = cx + 120 * Math.cos(midAngle);
                const my = cy + 120 * Math.sin(midAngle);
                const mix = cx + 77 * Math.cos(midAngle);
                const miy = cy + 77 * Math.sin(midAngle);

                const isSelected = idx === selectedIdx;
                const isNeighbor = (idx - selectedIdx + 12) % 12 === 1 || (selectedIdx - idx + 12) % 12 === 1;

                return (
                  <g key={k.major} onClick={() => selectKey(idx)} className="cursor-pointer">
                    <path
                      d={arcPath(rMid, rOut)}
                      fill={isSelected ? '#FF2D55' : isNeighbor ? 'rgba(6, 182, 212, 0.25)' : 'rgba(148, 163, 184, 0.14)'}
                      stroke="var(--bg-card)"
                      strokeWidth="2.5"
                    />
                    <path
                      d={arcPath(rIn, rMid)}
                      fill={isSelected ? '#8B5CF6' : isNeighbor ? 'rgba(139, 92, 246, 0.2)' : 'rgba(148, 163, 184, 0.08)'}
                      stroke="var(--bg-card)"
                      strokeWidth="2"
                    />
                    <text
                      x={mx}
                      y={my + 5}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="800"
                      fill={isSelected ? '#fff' : 'var(--text-primary)'}
                    >
                      {k.major}
                    </text>
                    <text
                      x={mix}
                      y={miy + 4}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="700"
                      fill={isSelected ? '#fff' : 'var(--text-secondary)'}
                    >
                      {k.minor}
                    </text>
                  </g>
                );
              })}

              {/* Center Hub (Zero Wedge Overlap) */}
              <circle cx="155" cy="155" r="53" fill="var(--bg-card)" stroke="var(--border-subtle)" strokeWidth="2" />
              <text x="155" y="148" textAnchor="middle" fontSize="22" fontWeight="900" fill="var(--accent)">
                {activeKey.major}
              </text>
              <text x="155" y="167" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-secondary)">
                {activeKey.minor} · {activeKey.accidentals}
              </text>
            </svg>
          </div>

          {/* 7 Diatonic Chords with T / S / D Role Badges */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-[var(--text-secondary)]">
              {t(`${activeKey.major} 大调 7 个顺阶和弦（点击试听）`, `7 Diatonic Chords in ${activeKey.major} Major`)}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {activeKey.diatonic.map((d) => {
                const roleColor =
                  d.role === 'T'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : d.role === 'S'
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
                return (
                  <button
                    key={d.roman}
                    onClick={() => guitarSynth.strumChord(findChordByName(d.chord).frets, { volume: 0.55 })}
                    className="p-2.5 rounded-2xl bg-[var(--bg-soft)] hover:ring-1 hover:ring-[var(--accent)] flex flex-col items-center gap-1"
                  >
                    <span className="text-[10px] font-bold text-[var(--text-muted)]">{d.roman}</span>
                    <span className="text-sm font-black text-[var(--text-primary)]">{d.chord}</span>
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${roleColor}`}>
                      {d.role === 'T' ? t('T·家', 'T') : d.role === 'S' ? t('S·出发', 'S') : t('D·回家', 'D')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        /* EP.06 Capo Semitone Clock Calculator */
        <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
              EP.06 {t('半音时钟极简记忆法', 'Semitone Clock Method')}
            </span>
            <h1 className="text-xl font-extrabold text-[var(--text-primary)] mt-2">
              {t('1 根变调夹秒弹 12 调（C / G 指型通吃）', 'One Capo, All 12 Keys (C & G Shapes)')}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {t('选择你想唱的原曲调性，瞬间算出最省力、把位最低的变调夹方案！', 'Pick any target song key to get the easiest zero-barre Capo + C/G chord shape!')}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CHROMATIC_SHARP.map((k) => (
              <button
                key={k}
                onClick={() => {
                  setTargetCapoKey(k);
                  const r = getCapoRecommendation(k);
                  guitarSynth.strumChord(findChordByName(r.bestShape).frets, { capo: r.bestCapo });
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                  targetCapoKey === k
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent'
                }`}
              >
                {k} {t('调', '')}
              </button>
            ))}
          </div>

          {/* Best Recommendation Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-rose-500/12 via-amber-500/10 to-cyan-500/12 border border-[var(--accent)]/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--accent)]">
                ✨ {t(`弹出 ${targetCapoKey} 调原调最省力方案`, `Easiest Way to Play in ${targetCapoKey}`)}
              </span>
              <button
                onClick={() => guitarSynth.strumChord(findChordByName(capoRec.bestShape).frets, { capo: capoRec.bestCapo })}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--accent)] text-white text-xs font-bold"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {t('听实际音高', 'Hear Pitch')}
              </button>
            </div>

            <div className="text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
              {t(`变调夹夹第 ${capoRec.bestCapo} 品 ＋ 弹 ${capoRec.bestShape} 调指型`, `Capo Fret ${capoRec.bestCapo} + Play ${capoRec.bestShape} Shapes`)}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
              <div className="p-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                <div className="font-extrabold text-cyan-600 dark:text-cyan-400">
                  {t('方案 A · C 调指型', 'Option A · C Shapes')}
                </div>
                <div className="mt-1 font-bold text-[var(--text-primary)]">
                  Capo {capoRec.cCapo} {t('品', 'fr')} → C / Am / Fmaj7 / G
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                <div className="font-extrabold text-violet-600 dark:text-violet-400">
                  {t('方案 B · G 调指型', 'Option B · G Shapes')}
                </div>
                <div className="mt-1 font-bold text-[var(--text-primary)]">
                  Capo {capoRec.gCapo} {t('品', 'fr')} → G / Em / C / D
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
