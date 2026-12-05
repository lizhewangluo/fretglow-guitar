import React, { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Sparkles,
  ShieldCheck,
  Volume2,
  Minus,
  Plus,
  FileImage,
  Maximize2,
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
  const navigate = useNavigate();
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
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('返回曲谱库', 'Back to Library')}
        </button>

        <button
          onClick={() =>
            openCoach(
              { page: song.title, detail: `Key ${song.key}, ${song.bpm} BPM` },
              t(`请帮我拆解《${song.title}》最容易卡壳的换和弦技巧`, `Tips for smoothly playing ${song.title}`)
            )
          }
          className="text-xs font-bold text-[var(--accent)] hover:underline"
        >
          ✨ {t('问 AI 怎么练这首', 'Ask AI Coach')}
        </button>
      </div>

      {/* Hero Info Card */}
      <section className="surface-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {song.verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {t('已人工校准，可放心练习', 'Verified Chart')}
                </span>
              )}
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {lang === 'zh' ? song.genreZh : song.genreEn}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">{song.title}</h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
              {song.artist} · {t('指型调', 'Play Key')} {song.key} · {song.bpm} BPM · {song.timeSig}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-bold hover:border-[var(--accent)]"
            >
              <FileImage className="w-3.5 h-3.5 text-[var(--accent)]" />
              {t('导出长图 / A4', 'Export PNG/A4')}
            </button>
            <Link
              to={`/score/${song.id}/live`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold hover:bg-amber-500/25"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t('现场讲解', 'Live')}
            </Link>
            <Link
              to={`/practice/${song.id}?mode=stage`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {t('演奏模式', 'Stage')}
            </Link>
            <Link
              to={`/practice/${song.id}`}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-xs sm:text-sm font-bold shadow-sm hover:opacity-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {t('开始跟弹', 'Practice Now')}
            </Link>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-secondary)] bg-[var(--bg-soft)] p-3 rounded-2xl">
          💡 {lang === 'zh' ? song.hookZh : song.hookEn}
        </p>

        {/* Capo & Unique Chords Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {uniqueChords.map((ch) => (
              <button
                key={ch}
                onClick={() => {
                  setSelectedChord(ch);
                  guitarSynth.strumChord(findChordByName(ch).frets, { capo });
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all border ${
                  selectedChord === ch
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-xs font-bold">
            <span className="text-[var(--text-secondary)]">Capo</span>
            <button onClick={() => setCapo((c) => Math.max(0, c - 1))} className="p-0.5 rounded">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-4 text-center text-[var(--accent)] tabular-nums">{capo}</span>
            <button onClick={() => setCapo((c) => Math.min(7, c + 1))} className="p-0.5 rounded">
              <Plus className="w-3.5 h-3.5" />
            </button>
            {capo > 0 && (
              <span className="text-[11px] text-[var(--text-muted)]">
                ({t('实际响', 'Sounds')} {transposeChordName(song.key, capo)})
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Active Chord V4.5 Diagram + Live 6-String TAB Inspector */}
      <section className="surface-card rounded-3xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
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
            <span className="text-lg font-extrabold text-[var(--text-primary)]">{activeChordObj.name}</span>
            <button
              onClick={() => guitarSynth.strumChord(activeChordObj.frets, { capo })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t('扫弦', 'Strum')}
            </button>
            <button
              onClick={() => guitarSynth.arpeggioChord(activeChordObj.frets, { capo })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-xs font-bold"
            >
              {t('分解', 'Arp')}
            </button>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">{t('听感', 'Feel')}：</strong>
            {lang === 'zh' ? activeChordObj.feelZh : activeChordObj.feelEn}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">{t('技巧', 'Tip')}：</strong>
            {lang === 'zh' ? activeChordObj.tipZh : activeChordObj.tipEn}
          </p>
        </div>
        <div className="md:col-span-4 p-2.5 rounded-2xl bg-[var(--bg-soft)]">
          <div className="text-[11px] font-extrabold text-cyan-600 dark:text-cyan-400 text-center mb-1">
            {t('六线谱分解示范（可点单音试听）', '6-String TAB Arpeggio')}
          </div>
          <TabMeasureView chordName={activeChordObj.name} beats={song.timeSig === '3/4' ? 3 : 4} capo={capo} compact />
        </div>
      </section>

      {/* Measure-by-Measure Sections Grid */}
      <div className="space-y-4">
        {song.sections.map((section) => (
          <section key={section.id} className="surface-card rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold text-base text-[var(--text-primary)]">
                  {lang === 'zh' ? section.nameZh : section.nameEn}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {lang === 'zh' ? section.summaryZh : section.summaryEn}
                </p>
              </div>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {t('点击任意小节听原声', 'Tap any bar to hear')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {section.measures.map((m) => (
                <button
                  key={m.bar}
                  onClick={() => playMeasure(m.chord, m.melodyMidi)}
                  className={`text-left p-3 rounded-2xl border transition-all ${
                    selectedChord === m.chord
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/50'
                      : 'bg-[var(--bg-soft)] border-transparent hover:border-[var(--accent)]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-[var(--text-muted)]">
                    <span>m.{m.bar}</span>
                    <span className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[var(--text-secondary)]">
                      {m.roman}
                    </span>
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-[var(--text-primary)]">{m.chord}</div>
                  <div className="mt-0.5 text-xs font-mono text-[var(--text-secondary)]">{m.jianpu}</div>
                  {m.tagZh && (
                    <div className="mt-1.5 inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {lang === 'zh' ? m.tagZh : m.tagEn}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <ScoreExportModal song={song} capo={capo} open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
};
