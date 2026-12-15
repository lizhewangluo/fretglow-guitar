import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useApp } from '../../services/appState';
import { CIRCLE_OF_FIFTHS, getCapoRecommendation, CHROMATIC_SHARP } from '../../data/musicTheory';
import { findChordByName } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';
import { IosSegmentedControl } from '../../components/IosPrimitives';

export const CircleCapoPage: React.FC = () => {
  const { t } = useApp();
  const [mode, setMode] = useState<'circle' | 'capo'>('circle');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [targetCapoKey, setTargetCapoKey] = useState('D#');

  const activeKey = CIRCLE_OF_FIFTHS[selectedIdx];
  const capoRec = getCapoRecommendation(targetCapoKey);

  const selectKey = (idx: number, playMinor = false) => {
    setSelectedIdx(idx);
    const k = CIRCLE_OF_FIFTHS[idx];
    guitarSynth.strumChord(findChordByName(playMinor ? k.minor : k.major).frets, { volume: 0.56 });
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="max-w-xs mx-auto">
        <IosSegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'circle', label: t('五度圈', 'Circle of 5ths') },
            { value: 'capo', label: t('变调夹半音时钟', 'Capo Clock') },
          ]}
        />
      </div>

      {mode === 'circle' ? (
        <section className="surface-card rounded-[20px] p-5 sm:p-6 space-y-5">
          <div className="text-center">
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
              {t('交互式五度圈', 'Interactive Circle of Fifths')}
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-1">
              {t(
                '点击外圈大调或内圈关系小调试听原声，下方同步展开该调 7 个顺阶和弦。',
                'Tap any major or relative minor wedge to audition & inspect its 7 diatonic chords.'
              )}
            </p>
          </div>

          {/* Responsive Interactive SVG Wheel (Zero Text Click Blocking, Zero 375px Overflow) */}
          <div className="flex justify-center">
            <svg
              viewBox="0 0 310 310"
              className="w-full max-w-[300px] h-auto select-none"
              aria-label={t('五度圈调性轮盘', 'Circle of Fifths Wheel')}
            >
              {CIRCLE_OF_FIFTHS.map((k, idx) => {
                const startDeg = idx * 30 - 105;
                const endDeg = startDeg + 30;
                const toRad = (d: number) => (d * Math.PI) / 180;
                const rOut = 144;
                const rMid = 96;
                const rIn = 58;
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
                const isNeighbor =
                  (idx - selectedIdx + 12) % 12 === 1 || (selectedIdx - idx + 12) % 12 === 1;

                return (
                  <g key={k.major}>
                    <path
                      role="button"
                      tabIndex={0}
                      aria-label={`${k.major} Major`}
                      onClick={() => selectKey(idx, false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectKey(idx, false);
                        }
                      }}
                      d={arcPath(rMid, rOut)}
                      fill={
                        isSelected
                          ? 'var(--accent)'
                          : isNeighbor
                            ? 'var(--accent-soft)'
                            : 'var(--bg-soft)'
                      }
                      stroke="var(--bg-card)"
                      strokeWidth="2.5"
                      className="cursor-pointer transition-opacity hover:opacity-85"
                    />
                    <path
                      role="button"
                      tabIndex={0}
                      aria-label={`${k.minor} Minor`}
                      onClick={() => selectKey(idx, true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectKey(idx, true);
                        }
                      }}
                      d={arcPath(rIn, rMid)}
                      fill={
                        isSelected
                          ? 'var(--text-primary)'
                          : isNeighbor
                            ? 'var(--ios-fill)'
                            : 'var(--bg-page)'
                      }
                      stroke="var(--bg-card)"
                      strokeWidth="2"
                      className="cursor-pointer transition-opacity hover:opacity-85"
                    />
                    <text
                      x={mx}
                      y={my + 5}
                      textAnchor="middle"
                      fontSize="13.5"
                      fontWeight="700"
                      fill={isSelected ? '#ffffff' : 'var(--text-primary)'}
                      pointerEvents="none"
                      className="font-readout"
                    >
                      {k.major}
                    </text>
                    <text
                      x={mix}
                      y={miy + 4}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill={isSelected ? 'var(--bg-page)' : 'var(--text-secondary)'}
                      pointerEvents="none"
                      className="font-readout"
                    >
                      {k.minor}
                    </text>
                  </g>
                );
              })}

              {/* Center Hub */}
              <circle
                cx="155"
                cy="155"
                r="52"
                fill="var(--bg-card)"
                stroke="var(--border-subtle)"
                strokeWidth="1.5"
              />
              <text
                x="155"
                y="149"
                textAnchor="middle"
                fontSize="22"
                fontWeight="800"
                fill="var(--accent)"
                className="font-readout"
              >
                {activeKey.major}
              </text>
              <text
                x="155"
                y="167"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--text-secondary)"
                className="font-readout"
              >
                {activeKey.minor} · {activeKey.accidentals}
              </text>
            </svg>
          </div>

          {/* 7 Diatonic Chords */}
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
              {t(
                `${activeKey.major} 大调 7 个顺阶和弦（点击试听）`,
                `7 Diatonic Chords in ${activeKey.major} Major`
              )}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {activeKey.diatonic.map((d) => {
                const roleColor =
                  d.role === 'T'
                    ? 'bg-[var(--color-ok-soft)] text-[var(--color-ok)]'
                    : d.role === 'S'
                      ? 'bg-[var(--color-info-soft)] text-[var(--color-info)]'
                      : 'bg-[var(--accent-soft)] text-[var(--accent)]';
                return (
                  <button
                    key={d.roman}
                    type="button"
                    onClick={() =>
                      guitarSynth.strumChord(findChordByName(d.chord).frets, { volume: 0.55 })
                    }
                    className="p-2.5 rounded-[12px] bg-[var(--bg-soft)] hover:bg-[var(--ios-fill)] flex flex-col items-center gap-1 transition active:scale-95"
                  >
                    <span className="text-[10px] font-semibold font-readout text-[var(--text-muted)]">
                      {d.roman}
                    </span>
                    <span className="text-[14px] font-bold font-readout text-[var(--text-primary)]">
                      {d.chord}
                    </span>
                    <span className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full ${roleColor}`}>
                      {d.role === 'T' ? t('主', 'T') : d.role === 'S' ? t('下属', 'S') : t('属', 'D')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="surface-card rounded-[20px] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
                {t('变调夹半音时钟（C / G 指型通吃 12 调）', 'Capo Semitone Clock')}
              </h1>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-1">
                {t(
                  '选择目标原曲调性，立即算出最省力、免大横按的变调夹方案。',
                  'Pick any target song key for the lowest-effort Capo + C/G chord shape.'
                )}
              </p>
            </div>
            <span className="shrink-0 text-[11px] font-semibold font-readout px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
              EP.06
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CHROMATIC_SHARP.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTargetCapoKey(k);
                  const r = getCapoRecommendation(k);
                  guitarSynth.strumChord(findChordByName(r.bestShape).frets, { capo: r.bestCapo });
                }}
                className={`px-3 py-1.5 rounded-[10px] text-[12.5px] font-bold font-readout transition ${
                  targetCapoKey === k
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] hover:bg-[var(--ios-fill)]'
                }`}
              >
                {k}
                {t('调', '')}
              </button>
            ))}
          </div>

          {/* Clean Restrained Recommendation Card */}
          <div className="p-4 sm:p-5 rounded-[16px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[var(--accent)]">
                {t(`弹奏 ${targetCapoKey} 调最省力方案`, `Recommended Setup for Key of ${targetCapoKey}`)}
              </span>
              <button
                type="button"
                onClick={() =>
                  guitarSynth.strumChord(findChordByName(capoRec.bestShape).frets, {
                    capo: capoRec.bestCapo,
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold active:scale-95 transition"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {t('听实际音高', 'Hear Pitch')}
              </button>
            </div>

            <div className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--text-primary)] font-readout">
              {capoRec.bestCapo === 0
                ? t(
                    `免用变调夹 · 直接弹 ${capoRec.bestShape} 调开放指型`,
                    `No Capo Needed · Play Open ${capoRec.bestShape} Shapes`
                  )
                : t(
                    `变调夹夹第 ${capoRec.bestCapo} 品 ＋ 弹 ${capoRec.bestShape} 调指型`,
                    `Capo Fret ${capoRec.bestCapo} + ${capoRec.bestShape} Shapes`
                  )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
              <div className="p-3 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                <div className="font-semibold text-[var(--text-secondary)]">
                  {t('方案 A · C 调指型', 'Option A · C Shapes')}
                </div>
                <div className="mt-1 font-bold font-readout text-[var(--text-primary)]">
                  {capoRec.cCapo === 0 ? t('免变调夹', 'No Capo') : `Capo ${capoRec.cCapo} ${t('品', 'fr')}`} → C / Am / Fmaj7 / G
                </div>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                <div className="font-semibold text-[var(--text-secondary)]">
                  {t('方案 B · G 调指型', 'Option B · G Shapes')}
                </div>
                <div className="mt-1 font-bold font-readout text-[var(--text-primary)]">
                  {capoRec.gCapo === 0 ? t('免变调夹', 'No Capo') : `Capo ${capoRec.gCapo} ${t('品', 'fr')}`} → G / Em / C / D
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
