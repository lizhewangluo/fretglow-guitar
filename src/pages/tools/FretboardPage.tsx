import React, { useMemo, useState } from 'react';
import { Volume2, Trash2, Compass, Zap } from 'lucide-react';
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

/** EP.03 4 Anchors on String 6: 3G, 5A, 7B, 8C and octaves */
const EP03_ANCHORS = new Set([
  '0:3',
  '0:5',
  '0:7',
  '0:8',
  '2:5',
  '2:7',
  '2:9',
  '2:10',
  '5:3',
  '5:5',
  '5:7',
  '5:8',
]);

export const FretboardPage: React.FC = () => {
  const { lang, t } = useApp();

  const [frets, setFrets] = useState<number[]>([-1, 0, 2, 0, 1, 0]);
  const [showAnchors, setShowAnchors] = useState(false);

  const analysis = useMemo(() => identifyChordFromFrets(frets), [frets]);

  const toggleFret = (sIdx: number, fret: number) => {
    const isRemoving = frets[sIdx] === fret;
    setFrets((prev) => {
      const next = [...prev];
      next[sIdx] = prev[sIdx] === fret ? -1 : fret;
      return next;
    });
    if (!isRemoving) {
      guitarSynth.playStringFret(sIdx, fret, { volume: 0.65 });
    }
  };

  const toggleStringOpenMute = (sIdx: number) => {
    const nextVal = frets[sIdx] === -1 ? 0 : -1;
    setFrets((prev) => {
      const n = [...prev];
      n[sIdx] = nextVal;
      return n;
    });
    if (nextVal === 0) {
      guitarSynth.playStringFret(sIdx, 0, { volume: 0.62 });
    }
  };

  const applyPreset = (p: number[]) => {
    setFrets([...p]);
    guitarSynth.strumChord(p, { volume: 0.56 });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--text-muted)]">
          {t('常用色彩和弦预设', 'Voicing Presets')}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.frets)}
              className="px-2.5 py-1 rounded-full surface-card text-[12px] font-bold font-readout text-[var(--text-primary)] hover:border-[var(--accent)] transition"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFrets([-1, -1, -1, -1, -1, -1])}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold transition active:scale-95"
          >
            <Trash2 className="w-3 h-3" />
            {t('清空', 'Clear')}
          </button>
        </div>
      </div>

      {/* Real-Time Reverse Chord Inspector */}
      <section className="surface-card rounded-[20px] p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] uppercase tracking-wider font-readout">
              <Compass className="w-3.5 h-3.5" />
              {t('实时反查识别 · REVERSE INSPECTOR', 'LIVE REVERSE INSPECTOR')}
            </div>
            <h1 className="mt-1 text-[30px] sm:text-[34px] leading-tight font-bold font-readout tracking-tight text-[var(--text-primary)]">
              {analysis ? analysis.name : t('请点按下方指板品格', 'Tap frets below')}
            </h1>
            {analysis && (
              <p className="text-[12.5px] font-medium text-[var(--text-secondary)] mt-0.5">
                {lang === 'zh' ? analysis.zhType : analysis.enType}
                {analysis.alternatives.length > 0 && (
                  <span className="ml-2 text-[var(--text-muted)] font-readout">
                    · {t('等价', 'Alt')}: {analysis.alternatives.join(' / ')}
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => guitarSynth.strumChord(frets, { volume: 0.6 })}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[var(--accent)] text-white text-[12.5px] font-semibold active:scale-95 transition"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t('完整扫弦', 'Strum')}
            </button>
            <button
              type="button"
              onClick={() => guitarSynth.arpeggioChord(frets, { stepSec: 0.22 })}
              className="px-3.5 h-9 rounded-full bg-[var(--bg-soft)] text-[12.5px] font-semibold text-[var(--text-primary)] border border-[var(--border-subtle)] active:scale-95 transition"
            >
              {t('逐弦分解', 'Arpeggio')}
            </button>
          </div>
        </div>

        {analysis && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            <div className="sm:col-span-6 p-3 rounded-[12px] bg-[var(--bg-soft)] text-[12px] leading-relaxed">
              <strong className="text-[var(--text-primary)] block mb-1">
                {t(`和声构成解析 · ${analysis.name}`, `Why ${analysis.name}?`)}
              </strong>
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? analysis.explainZh : analysis.explainEn}
              </span>
            </div>
            <div className="sm:col-span-6 p-3 rounded-[12px] bg-[var(--bg-soft)] text-[12px]">
              <strong className="text-[var(--text-primary)] block mb-1.5">
                {t('各弦音名与音程', 'Intervals from Root')}
              </strong>
              <div className="flex flex-wrap gap-1.5">
                {analysis.notes.map((n) => (
                  <span
                    key={`${n.stringIdx}-${n.fret}`}
                    className="px-2 py-1 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] font-semibold font-readout text-[11.5px]"
                  >
                    {STRING_LABELS[n.stringIdx]}:{' '}
                    <strong className="text-[var(--accent)]">{n.noteName}</strong>{' '}
                    <span className="text-[var(--text-muted)]">({n.intervalShort})</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Studio 0-12 Fret Guitar Neck */}
      <section className="rounded-[20px] bg-[#141417] text-white p-4 sm:p-5 space-y-3 border border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-zinc-300">
            {t('点按品格放/取手指（再点一次即消音 ×，横向可滑动查看 12 品）', 'Tap fret to place/remove finger · swipe horizontally for frets 0–12')}
          </span>
          <button
            type="button"
            onClick={() => setShowAnchors((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-semibold border transition ${
              showAnchors
                ? 'bg-amber-400 text-zinc-950 border-amber-300'
                : 'bg-white/10 text-amber-300 border-white/15 hover:bg-white/15'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {t('EP.03 四锚点辅助', '4-Anchor Overlay')}
          </button>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[680px] space-y-1.5">
            {[5, 4, 3, 2, 1, 0].map((sIdx) => {
              const curFret = frets[sIdx];
              const stringThickness = 2.4 - sIdx * 0.28;
              return (
                <div key={sIdx} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleStringOpenMute(sIdx)}
                    className={`w-11 h-9 rounded-[9px] text-[11px] font-bold font-readout border shrink-0 transition ${
                      curFret < 0
                        ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                        : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                    }`}
                    title={t('切换空弦/消音', 'Toggle open/mute')}
                  >
                    {STRING_LABELS[sIdx]} {curFret < 0 ? '×' : ''}
                  </button>

                  <div className="relative flex-1 grid grid-cols-13 gap-1 items-center">
                    {/* Subtle physical string wire */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 bg-white/18 rounded-full"
                      style={{ height: `${stringThickness}px` }}
                    />
                    {Array.from({ length: 13 }).map((_, f) => {
                      const midi = stringFretToMidi(sIdx, f);
                      const note = CHROMATIC_SHARP[midi % 12];
                      const active = curFret === f;
                      const isAnchor = showAnchors && EP03_ANCHORS.has(`${sIdx}:${f}`);
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleFret(sIdx, f)}
                          aria-label={`${STRING_LABELS[sIdx]} ${f}fr ${note}`}
                          className={`relative z-10 h-9 rounded-[8px] text-[11px] font-bold font-readout transition border ${
                            active
                              ? 'bg-[var(--accent)] text-white border-white/80'
                              : isAnchor
                                ? 'bg-amber-400/25 border-amber-400/70 text-amber-200'
                                : f === 0
                                  ? 'bg-white/12 border-white/25 text-zinc-200 hover:bg-white/20'
                                  : 'bg-[#1d1d22]/85 border-white/10 text-zinc-400 hover:bg-white/15 hover:text-white'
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
              <span className="w-11 shrink-0" />
              <div className="flex-1 grid grid-cols-13 gap-1 text-center text-[10.5px] font-semibold font-readout text-zinc-500">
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
