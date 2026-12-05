import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Volume2, Trash2, Sparkles, Zap } from 'lucide-react';
import { useApp } from '../../services/appState';
import {
  CHROMATIC_SHARP,
  STRING_LABELS,
  identifyChordFromFrets,
  stringFretToMidi,
} from '../../data/musicTheory';
import { guitarSynth } from '../../audio/guitarSynth';

const PRESETS: { label: string; frets: number[] }[] = [
  { label: 'Am7', frets: [-1, 0, 2, 0, 1, 0] },
  { label: 'Cmaj7', frets: [-1, 3, 2, 0, 0, 0] },
  { label: 'Cadd9', frets: [-1, 3, 2, 0, 3, 3] },
  { label: 'G/B', frets: [-1, 2, 0, 0, 3, 3] },
  { label: 'Em9', frets: [0, 2, 0, 0, 0, 2] },
];

/** EP.03 4 Anchors on String 6: 3G, 5A, 7B, 8C */
const EP03_ANCHORS = new Set(['0:3', '0:5', '0:7', '0:8', '2:5', '2:7', '2:9', '2:10', '5:3', '5:5', '5:7', '5:8']);

export const FretboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t } = useApp();

  const [frets, setFrets] = useState<number[]>([-1, 0, 2, 0, 1, 0]); // Default Am7 example like GuitarFret
  const [showAnchors, setShowAnchors] = useState(false);

  const analysis = useMemo(() => identifyChordFromFrets(frets), [frets]);

  const toggleFret = (sIdx: number, fret: number) => {
    setFrets((prev) => {
      const next = [...prev];
      next[sIdx] = next[sIdx] === fret ? -1 : fret;
      return next;
    });
    guitarSynth.playStringFret(sIdx, fret, { volume: 0.65 });
  };

  const applyPreset = (p: number[]) => {
    setFrets([...p]);
    guitarSynth.strumChord(p, { volume: 0.56 });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => applyPreset(p.frets)}
              className="px-2.5 py-1 rounded-full surface-card text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={() => setFrets([-1, -1, -1, -1, -1, -1])}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold"
          >
            <Trash2 className="w-3 h-3" />
            {t('清空', 'Clear')}
          </button>
        </div>
      </div>

      {/* Real-Time Reverse Chord Result Card */}
      <section className="surface-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent)] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              {t('实时反查识别 · REVERSE INSPECTOR', 'LIVE REVERSE CHORD RECOGNITION')}
            </div>
            <h1 className="mt-1 text-3xl sm:text-4xl font-black text-[var(--text-primary)]">
              {analysis ? analysis.name : t('请点击下方任意品格', 'Tap any frets below')}
            </h1>
            {analysis && (
              <p className="text-xs font-bold text-[var(--text-secondary)] mt-0.5">
                {lang === 'zh' ? analysis.zhType : analysis.enType}
                {analysis.alternatives.length > 0 && (
                  <span className="ml-2 text-[var(--text-muted)]">
                    · {t('等价命名', 'Also')}: {analysis.alternatives.join(' / ')}
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => guitarSynth.strumChord(frets, { volume: 0.6 })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-extrabold"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t('完整扫弦', 'Strum')}
            </button>
            <button
              onClick={() => guitarSynth.arpeggioChord(frets, { stepSec: 0.22 })}
              className="px-3.5 py-2 rounded-full bg-[var(--bg-soft)] text-xs font-bold text-[var(--text-primary)] border border-[var(--border-subtle)]"
            >
              {t('逐弦分解', 'Arpeggio')}
            </button>
          </div>
        </div>

        {analysis && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            <div className="sm:col-span-6 p-3 rounded-2xl bg-[var(--bg-soft)] text-xs leading-relaxed">
              <strong className="text-[var(--text-primary)] block mb-1">
                💡 {t(`为什么是 ${analysis.name}？`, `Why is this ${analysis.name}?`)}
              </strong>
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? analysis.explainZh : analysis.explainEn}
              </span>
            </div>
            <div className="sm:col-span-6 p-3 rounded-2xl bg-[var(--bg-soft)] text-xs">
              <strong className="text-[var(--text-primary)] block mb-1.5">
                🎯 {t('每根弦到根音的音程构成', 'Intervals from Root')}
              </strong>
              <div className="flex flex-wrap gap-1.5">
                {analysis.notes.map((n) => (
                  <span
                    key={`${n.stringIdx}-${n.fret}`}
                    className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] font-bold"
                  >
                    {STRING_LABELS[n.stringIdx]}: <strong className="text-[var(--accent)]">{n.noteName}</strong>{' '}
                    <span className="text-[var(--text-muted)]">({n.intervalShort})</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Interactive 0-12 Fret Guitar Neck + EP.03 4-Anchor Overlay Toggle */}
      <section className="rounded-3xl bg-slate-950 text-white p-4 sm:p-5 space-y-3 border border-slate-800 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-300">
            {t('点击品格放/取手指（再点一次即可消音 ×）', 'Tap fret to place/remove finger (tap again to mute)')}
          </span>
          <button
            onClick={() => setShowAnchors((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold border transition-colors ${
              showAnchors
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-white/10 text-amber-300 border-white/15'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {t('EP.03 四锚点+八度闪电辅助', '4-Anchor Octave Overlay')}
          </button>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[660px] space-y-1.5">
            {[5, 4, 3, 2, 1, 0].map((sIdx) => {
              const curFret = frets[sIdx];
              return (
                <div key={sIdx} className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFrets((prev) => { const n = [...prev]; n[sIdx] = curFret === -1 ? 0 : -1; return n; })}
                    className={`w-10 h-8 rounded-lg text-[11px] font-extrabold border ${
                      curFret < 0
                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                        : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    }`}
                    title="切换空弦/消音"
                  >
                    {STRING_LABELS[sIdx]} {curFret < 0 ? '×' : ''}
                  </button>

                  <div className="flex-1 grid grid-cols-13 gap-1">
                    {Array.from({ length: 13 }).map((_, f) => {
                      const midi = stringFretToMidi(sIdx, f);
                      const note = CHROMATIC_SHARP[midi % 12];
                      const active = curFret === f;
                      const isAnchor = showAnchors && EP03_ANCHORS.has(`${sIdx}:${f}`);
                      return (
                        <button
                          key={f}
                          onClick={() => toggleFret(sIdx, f)}
                          className={`h-8 rounded-lg text-[11px] font-extrabold transition-all border ${
                            active
                              ? 'bg-[#FF2D55] text-white border-white scale-105 shadow-[0_0_12px_rgba(255,45,85,0.7)]'
                              : isAnchor
                                ? 'bg-amber-400/25 border-amber-400 text-amber-300'
                                : f === 0
                                  ? 'bg-white/10 border-white/25 text-slate-300 hover:bg-white/20'
                                  : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/15 hover:text-white'
                          }`}
                        >
                          {active || isAnchor ? note : f === 0 ? '○' : '·'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Fret Numbers */}
            <div className="flex items-center gap-1.5 pt-1">
              <span className="w-10" />
              <div className="flex-1 grid grid-cols-13 gap-1 text-center text-[10px] font-bold text-slate-500">
                {Array.from({ length: 13 }).map((_, f) => (
                  <span key={f} className={[3, 5, 7, 9, 12].includes(f) ? 'text-amber-400' : ''}>
                    {f === 0 ? t('空', 'O') : f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
