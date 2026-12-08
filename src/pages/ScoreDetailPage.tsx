import React, { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Play,
  Sparkles,
  ShieldCheck,
  Volume2,
  Minus,
  Plus,
  Share,
  Maximize2,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { transposeChordName } from '../data/musicTheory';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from '../components/ChordDiagram';
import { TabMeasureView } from '../components/TabMeasureView';
import { ScoreExportModal } from '../components/ScoreExportModal';

export const ScoreDetailPage: React.FC = () => {
  const { id } = useParams();
  const { lang, t, stats, openCoach } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const [capo, setCapo] = useState(song.capo);
  const [selectedChord, setSelectedChord] = useState<string>(
    song.sections[0]?.measures[0]?.chord ?? 'C'
  );
  const [exportOpen, setExportOpen] = useState(false);

  React.useEffect(() => {
    setCapo(song.capo);
    setSelectedChord(song.sections[0]?.measures[0]?.chord ?? 'C');
  }, [song.id]);

  const uniqueChords = useMemo(() => {
    const set = new Set<string>();
    song.sections.forEach((sec) => sec.measures.forEach((m) => set.add(m.chord)));
    return Array.from(set);
  }, [song]);

  const activeChordObj = findChordByName(selectedChord);

  const playMeasure = (chordName: string, melodyMidi?: number[]) => {
    setSelectedChord(chordName);
    const ch = findChordByName(chordName);
    guitarSynth.strumChord(ch.frets, { capo, volume: 0.56 });
    if (melodyMidi && melodyMidi.length > 0) {
      melodyMidi.forEach((m, idx) => {
        guitarSynth.playNote(m + capo, { delaySec: 0.14 + idx * 0.24, volume: 0.42 });
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Apple Music Album-Style Header Card */}
      <section className="ios-group p-5 space-y-4">
        <div className="flex items-center gap-4">
          {/* Apple Music Squircle Key Artwork */}
          <div
            className="w-20 h-20 rounded-[18px] shrink-0 flex flex-col items-center justify-center text-white shadow-sm"
            style={{ background: 'linear-gradient(145deg, #FA2D48 0%, #FF6B5B 100%)' }}
          >
            <span className="text-[28px] font-bold leading-none tracking-tight">{song.key}</span>
            <span className="text-[11px] font-medium opacity-85 mt-1">{song.timeSig}</span>
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate">
              {song.title}
            </h1>
            <p className="text-[15px] font-medium text-[var(--accent)] mt-0.5 truncate">{song.artist}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--text-muted)] mt-1">
              <span>{lang === 'zh' ? song.genreZh : song.genreEn}</span>
              <span>·</span>
              <span>{song.bpm} BPM</span>
              {song.verified && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 text-[#34C759] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t('已校准', 'Verified')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Two Apple Music Primary Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            to={`/practice/${song.id}${capo !== song.capo ? `?capo=${capo}` : ''}`}
            className="h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80 transition-opacity"
          >
            <Play className="w-4 h-4 fill-current" />
            {t('开始跟弹', 'Play Along')}
          </Link>
          <Link
            to={`/score/${song.id}/live`}
            className="h-11 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)] text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-70 transition-opacity"
          >
            <Sparkles className="w-4 h-4" />
            {t('现场讲解', 'Live Guide')}
          </Link>
        </div>

        {/* Compact 3-Action Secondary Bar */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--ios-separator)]">
          <Link
            to={`/practice/${song.id}?mode=stage`}
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <Maximize2 className="w-4 h-4 text-[var(--accent)]" />
            <span>{t('全屏谱架', 'Stage')}</span>
          </Link>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <Share className="w-4 h-4 text-[var(--ios-blue)]" />
            <span>{t('导出长图', 'Export')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openCoach(
                { page: song.title, detail: `Key ${song.key}, ${song.bpm} BPM` },
                t(`请帮我拆解《${song.title}》最容易卡壳的换和弦技巧`, `Tips for smoothly playing ${song.title}`)
              )
            }
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <MessageSquare className="w-4 h-4 text-[#AF52DE]" />
            <span>{t('问 AI 教练', 'Ask AI')}</span>
          </button>
        </div>

        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--ios-separator)]">
          {lang === 'zh' ? song.hookZh : song.hookEn}
        </p>
      </section>

      {/* Chords Strip & Capo Stepper */}
      <div>
        <div className="ios-section-header flex items-center justify-between">
          <span>{t('本曲和弦与变调夹', 'CHORDS & CAPO')}</span>
          {capo > 0 && (
            <span className="text-[var(--accent)]">
              {t('实际音高', 'Sounds')} {transposeChordName(song.key, capo)}
            </span>
          )}
        </div>
        <section className="ios-group p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {uniqueChords.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setSelectedChord(ch);
                    guitarSynth.strumChord(findChordByName(ch).frets, { capo });
                  }}
                  className={`px-3 py-1.5 rounded-[10px] text-[13px] font-semibold transition-colors ${
                    selectedChord === ch
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="shrink-0 inline-flex items-center gap-1.5 px-2 py-1 rounded-[10px] bg-[var(--bg-soft)] text-[12px] font-semibold">
              <span className="text-[var(--text-muted)] pl-1">Capo</span>
              <button
                type="button"
                onClick={() => setCapo((c) => Math.max(0, c - 1))}
                className="w-6 h-6 rounded-[6px] bg-[var(--bg-card)] inline-flex items-center justify-center shadow-xs"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-4 text-center text-[var(--accent)] tabular-nums">{capo}</span>
              <button
                type="button"
                onClick={() => setCapo((c) => Math.min(7, c + 1))}
                className="w-6 h-6 rounded-[6px] bg-[var(--bg-card)] inline-flex items-center justify-center shadow-xs"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Active Chord Diagram + Audio + TAB */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-3 border-t border-[var(--ios-separator)]">
            <div className="md:col-span-4 flex justify-center">
              <ChordDiagram
                name={activeChordObj.name}
                frets={activeChordObj.frets}
                fingers={activeChordObj.fingers}
                barre={activeChordObj.barre}
                capo={capo}
                size="md"
                showTitle
              />
            </div>
            <div className="md:col-span-4 space-y-2 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <span className="text-[18px] font-bold text-[var(--text-primary)]">{activeChordObj.name}</span>
                <button
                  type="button"
                  onClick={() => guitarSynth.strumChord(activeChordObj.frets, { capo })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {t('扫弦', 'Strum')}
                </button>
                <button
                  type="button"
                  onClick={() => guitarSynth.arpeggioChord(activeChordObj.frets, { capo })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[12px] font-semibold"
                >
                  {t('分解', 'Arp')}
                </button>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh' ? activeChordObj.feelZh : activeChordObj.feelEn}
              </p>
              <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                {lang === 'zh' ? activeChordObj.tipZh : activeChordObj.tipEn}
              </p>
            </div>
            <div className="md:col-span-4 p-2.5 rounded-[12px] bg-[var(--bg-soft)]">
              <div className="text-[11px] font-semibold text-[var(--text-muted)] text-center mb-1">
                {t('六线谱分解示范', '6-String TAB')}
              </div>
              <TabMeasureView chordName={activeChordObj.name} beats={song.timeSig === '3/4' ? 3 : 4} capo={capo} compact />
            </div>
          </div>
        </section>
      </div>

      {/* Measure-by-Measure Sections */}
      <div className="space-y-4">
        {song.sections.map((section) => (
          <div key={section.id}>
            <div className="ios-section-header flex items-center justify-between">
              <span>{lang === 'zh' ? section.nameZh : section.nameEn}</span>
              <span>{t('点小节听原声', 'Tap to play')}</span>
            </div>
            <section className="ios-group p-4 space-y-3">
              <p className="text-[12px] text-[var(--text-secondary)]">
                {lang === 'zh' ? section.summaryZh : section.summaryEn}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {section.measures.map((m) => (
                  <button
                    key={m.bar}
                    type="button"
                    onClick={() => playMeasure(m.chord, m.melodyMidi)}
                    className={`text-left p-3 rounded-[12px] transition-colors ${
                      selectedChord === m.chord
                        ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/40'
                        : 'bg-[var(--bg-soft)] active:opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                      <span>m.{m.bar}</span>
                      <span>{m.roman}</span>
                    </div>
                    <div className="text-[20px] font-bold text-[var(--text-primary)] mt-0.5">{m.chord}</div>
                    <div className="text-[12px] font-mono text-[var(--text-secondary)]">{m.jianpu}</div>
                    {(m.tagZh || m.tagEn) && (
                      <div className="text-[11px] text-[var(--accent)] truncate mt-1">
                        {lang === 'zh' ? m.tagZh : m.tagEn}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          </div>
        ))}
      </div>

      <ScoreExportModal
        song={song}
        capo={capo}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
};
