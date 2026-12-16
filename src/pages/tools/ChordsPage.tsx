import React, { useEffect, useMemo, useState } from 'react';
import { Search, Volume2, X, Headphones } from 'lucide-react';
import { useApp } from '../../services/appState';
import { ALL_CHORDS, CHORD_CATEGORIES, type ChordCategory, type ChordItem } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';
import { ChordDiagram } from '../../components/ChordDiagram';
import { IosSheetGrabber } from '../../components/IosPrimitives';
import { registerBackInterceptor } from '../../utils/navHistory';

export const ChordsPage: React.FC = () => {
  const { lang, t, openCoach } = useApp();

  const [category, setCategory] = useState<ChordCategory>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ChordItem | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    const unregisterBack = registerBackInterceptor({
      labelZh: '关闭和弦',
      labelEn: 'Close Chord',
      onBack: () => setSelected(null),
    });
    return () => {
      unregisterBack();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selected]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: ALL_CHORDS.length };
    ALL_CHORDS.forEach((c) => {
      map[c.category] = (map[c.category] ?? 0) + 1;
    });
    return map;
  }, []);

  const filtered = useMemo(() => {
    return ALL_CHORDS.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.feelZh.toLowerCase().includes(q) ||
          c.feelEn.toLowerCase().includes(q) ||
          c.songs.some((s) => s.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [category, query]);

  const beginnerQuickChords = useMemo(() => {
    const names = ['C', 'G', 'Am', 'Em', 'Dm', 'F', 'D', 'A'];
    return names
      .map((n) => ALL_CHORDS.find((c) => c.name === n))
      .filter((c): c is ChordItem => Boolean(c));
  }, []);

  return (
    <div className="space-y-4">
      {/* Search with Clear Action */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('搜和弦名或歌名（如 C / Am / 卡农）', 'Search chord, feel, or song…')}
          className="w-full pl-9 pr-9 h-10 rounded-[12px] surface-card text-[14px] text-[var(--text-primary)]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('清空搜索', 'Clear search')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--bg-soft)] text-[var(--text-muted)] inline-flex items-center justify-center hover:text-[var(--text-primary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 1-Tap Beginner Top 8 Chords */}
      {!query.trim() && (
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold text-[var(--text-muted)] px-1">
            {t('新手高频 8 和弦（点击直接试听并查看按法）', 'Top 8 Beginner Chords (Tap to Hear & Inspect)')}
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {beginnerQuickChords.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelected(ch);
                  guitarSynth.strumChord(ch.frets, { volume: 0.58 });
                }}
                className="h-10 rounded-[11px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[14px] font-bold font-readout text-[var(--text-primary)] hover:border-[var(--accent)] active:scale-95 transition"
              >
                {ch.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CHORD_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold font-readout border transition ${
              category === cat.id
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'zh' ? cat.labelZh : cat.labelEn} {counts[cat.id] ?? 0}
          </button>
        ))}
      </div>

      {/* Accessible Chords Grid */}
      {filtered.length === 0 ? (
        <div className="ios-group p-8 text-center space-y-2 text-[13.5px] text-[var(--text-muted)]">
          <div>
            {t('没有找到匹配的和弦，试试搜索 C、G、Am、Fmaj7 或切换分类。', 'No matching chords found. Try C, G, Am, or Fmaj7.')}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filtered.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setSelected(ch);
                guitarSynth.strumChord(ch.frets, { volume: 0.56 });
              }}
              className="surface-card rounded-[16px] p-3 flex flex-col items-center text-center hover:border-[var(--accent)] active:scale-[0.99] transition"
            >
              <div className="w-full flex items-center justify-between mb-1">
                <span className="font-bold font-readout text-[15px] text-[var(--text-primary)]">
                  {ch.name}
                </span>
                <span className="text-[10px] font-semibold font-readout text-[var(--color-warn)]">
                  {'★'.repeat(ch.difficulty)}
                </span>
              </div>
              <ChordDiagram
                frets={ch.frets}
                fingers={ch.fingers}
                barre={ch.barre}
                size="sm"
                interactive={false}
              />
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)] line-clamp-1">
                {lang === 'zh' ? ch.feelZh : ch.feelEn}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Accessible Chord Detail Sheet */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chord-detail-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-[24px] sm:rounded-[20px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[86dvh] overflow-y-auto shadow-2xl"
          >
            <IosSheetGrabber />
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="chord-detail-title"
                    className="text-2xl font-bold font-readout text-[var(--text-primary)]"
                  >
                    {selected.name}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[11px] font-semibold">
                    {t('指法图解', 'Voicing Guide')}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  {t('①食指 · ②中指 · ③无名指 · ④小指', '① Index · ② Middle · ③ Ring · ④ Pinky')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t('关闭详情', 'Close')}
                className="w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center py-1">
              <ChordDiagram
                name={selected.name}
                frets={selected.frets}
                fingers={selected.fingers}
                barre={selected.barre}
                size="lg"
              />
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => guitarSynth.strumChord(selected.frets, { volume: 0.6 })}
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[var(--accent)] text-white text-[12.5px] font-semibold active:scale-95 transition"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {t('扫弦试听', 'Strum')}
                </button>
                <button
                  type="button"
                  onClick={() => guitarSynth.arpeggioChord(selected.frets, { stepSec: 0.22 })}
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] text-[12.5px] font-semibold border border-[var(--border-subtle)] active:scale-95 transition"
                >
                  {t('逐弦分解试听', 'Arpeggio')}
                </button>
              </div>
            </div>

            <div className="space-y-2 text-[12.5px]">
              <div className="p-3 rounded-[12px] bg-[var(--bg-soft)]">
                <strong className="text-[var(--text-primary)]">{t('听感色彩', 'Sonic Feel')}：</strong>
                <span className="text-[var(--text-secondary)]">
                  {lang === 'zh' ? selected.feelZh : selected.feelEn}
                </span>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--bg-soft)]">
                <strong className="text-[var(--text-primary)]">{t('和声功能', 'Harmonic Role')}：</strong>
                <span className="text-[var(--text-secondary)]">
                  {lang === 'zh' ? selected.functionZh : selected.functionEn}
                </span>
              </div>
              <div className="p-3 rounded-[12px] bg-[var(--color-warn-soft)] border border-[var(--color-warn)]/20">
                <strong className="text-[var(--color-warn)]">{t('按弦技巧', 'Technique Tip')}：</strong>
                <span className="text-[var(--text-primary)]">
                  {lang === 'zh' ? selected.tipZh : selected.tipEn}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">
                  {t('常见曲目', 'Featured Songs')}:
                </span>
                {selected.songs.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[11.5px] font-medium text-[var(--text-primary)]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const nm = selected.name;
                setSelected(null);
                openCoach(
                  { page: `和弦 ${nm}` },
                  t(
                    `我按 ${nm} 和弦容易打品或换和弦慢，有什么练习技巧？`,
                    `How can I press and switch to ${nm} cleanly?`
                  )
                );
              }}
              className="w-full h-11 rounded-[12px] bg-[var(--text-primary)] text-[var(--bg-page)] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
            >
              <Headphones className="w-4 h-4" />
              {t(`让 AI 陪练定制 ${selected.name} 转换练习`, `Ask AI Coach for ${selected.name} Drills`)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
