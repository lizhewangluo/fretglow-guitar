import React, { useMemo, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useApp } from '../../services/appState';
import { CHROMATIC_SHARP, STRING_LABELS, getCagedPositions } from '../../data/musicTheory';
import { guitarSynth } from '../../audio/guitarSynth';
import { ChordDiagram } from '../../components/ChordDiagram';

export const CagedPage: React.FC = () => {
  const { lang, t } = useApp();
  const [root, setRoot] = useState('C');
  const [activeShape, setActiveShape] = useState<'C' | 'A' | 'G' | 'E' | 'D' | 'ALL'>('ALL');

  const positions = useMemo(() => getCagedPositions(root), [root]);

  return (
    <div className="space-y-4">
      <section className="surface-card rounded-[20px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
              {t(`CAGED 全指板系统 · ${root} 大三和弦 5 大把位`, `CAGED System · 5 Shapes of ${root} Major`)}
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-1 leading-relaxed">
              {t(
                '记住单词 C-A-G-E-D 即是 0–15 品的咬合顺序：前一块拼图右侧的根音，正是下一块拼图的起点。',
                'C-A-G-E-D defines the exact left-to-right interlocking order across frets 0–15.'
              )}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-semibold font-readout px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
            EP.09
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHROMATIC_SHARP.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRoot(n)}
              className={`px-3 py-1.5 rounded-[10px] text-[12.5px] font-bold font-readout transition ${
                root === n
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] hover:bg-[var(--ios-fill)]'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Full-Neck 0-15 Fret Interlocking Ribbon (header fixed OUTSIDE horizontal scroll) */}
        <div className="rounded-[16px] bg-[#141417] p-3.5 sm:p-4 text-white border border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-zinc-400">
            <span>
              {t('全指板 5 把位咬合图（白框 = 根音 · 双字母 = 共享交接音）', 'Full-Neck CAGED Map (White Ring = Root · Dual Label = Shared Root)')}
            </span>
            <button
              type="button"
              onClick={() => setActiveShape('ALL')}
              className={`px-2.5 py-1 rounded-full font-semibold transition ${
                activeShape === 'ALL'
                  ? 'bg-white text-zinc-950'
                  : 'bg-white/10 text-zinc-300 hover:bg-white/15'
              }`}
            >
              {t('显示全部 5 型', 'Show All 5')}
            </button>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] space-y-1.5">
              {[5, 4, 3, 2, 1, 0].map((sIdx) => (
                <div key={sIdx} className="flex items-center gap-1">
                  <span className="w-7 text-[10px] font-semibold font-readout text-zinc-400 shrink-0">
                    {STRING_LABELS[sIdx]}
                  </span>
                  <div className="flex-1 grid grid-cols-16 gap-1">
                    {Array.from({ length: 16 }).map((_, f) => {
                      const matched = positions.filter(
                        (p) => (activeShape === 'ALL' || activeShape === p.shape) && p.frets[sIdx] === f
                      );
                      const top = matched[0];
                      const second = matched[1];
                      const isRoot = matched.some((p) => p.rootStrings.includes(sIdx));
                      const bgStyle =
                        top && second
                          ? {
                              background: `linear-gradient(135deg, ${top.color} 50%, ${second.color} 50%)`,
                              color: '#fff',
                              boxShadow: isRoot ? '0 0 0 2px #fff inset' : undefined,
                            }
                          : top
                            ? {
                                backgroundColor: top.color,
                                color: '#fff',
                                boxShadow: isRoot ? '0 0 0 2px #fff inset' : undefined,
                              }
                            : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#52525b' };
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => guitarSynth.playStringFret(sIdx, f)}
                          aria-label={`${STRING_LABELS[sIdx]} ${f}fr`}
                          className="h-8 rounded-[6px] text-[10px] font-bold font-readout flex items-center justify-center transition active:scale-90"
                          style={bgStyle}
                        >
                          {top && second ? `${top.shape}${second.shape}` : top ? top.shape : '·'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-1 pt-1">
                <span className="w-7 shrink-0" />
                <div className="flex-1 grid grid-cols-16 gap-1 text-center text-[10px] font-semibold font-readout text-zinc-500">
                  {Array.from({ length: 16 }).map((_, f) => (
                    <span
                      key={f}
                      className={[3, 5, 7, 9, 12, 15].includes(f) ? 'text-amber-400' : ''}
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Interactive Position Cards (No Nested Interactive Buttons, Full Fingers + Barre) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {positions.map((pos) => {
          const isSelected = activeShape === pos.shape;
          return (
            <div
              key={pos.shape}
              className={`surface-card rounded-[16px] p-3.5 flex flex-col items-center justify-between gap-2.5 transition border ${
                isSelected ? 'ring-1 ring-offset-0' : ''
              }`}
              style={isSelected ? { borderColor: pos.color } : undefined}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveShape((prev) => (prev === pos.shape ? 'ALL' : pos.shape));
                  guitarSynth.strumChord(pos.frets, { volume: 0.56 });
                }}
                className="w-full flex items-center justify-between text-left"
              >
                <span
                  className="px-2 py-0.5 rounded-[7px] text-[11.5px] font-bold font-readout text-white"
                  style={{ backgroundColor: pos.color }}
                >
                  {pos.shape} {t('型', 'Shape')}
                </span>
                <span className="text-[11px] font-semibold font-readout text-[var(--text-muted)]">
                  {pos.baseFret === 0 ? t('开放', 'Open') : `${pos.baseFret}fr`}
                </span>
              </button>

              <ChordDiagram
                name={`${root} (${pos.shape})`}
                frets={pos.frets}
                fingers={pos.fingers}
                barre={pos.barre}
                size="sm"
              />

              <p className="text-[11.5px] text-center text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh' ? pos.tipZh : pos.tipEn}
              </p>

              <button
                type="button"
                onClick={() => guitarSynth.strumChord(pos.frets, { volume: 0.58 })}
                className="w-full h-8 rounded-[9px] bg-[var(--bg-soft)] hover:bg-[var(--ios-fill)] text-[11.5px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1 transition active:scale-95"
              >
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                {t('试听此把位', 'Hear')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
