import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Play, Pause, Volume2, VolumeX, Sparkles, RotateCcw } from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from '../components/ChordDiagram';

/**
 * Generative Real-Time Live Breakdown Player ("不是视频：画面、发光指板与原声全由乐理数据实时生成")
 */
export const LiveBreakdownPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, t, stats } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const flatMeasures = useMemo(
    () =>
      song.sections.flatMap((sec, sIdx) =>
        sec.measures.map((m) => ({
          ...m,
          sectionIdx: sIdx,
          sectionName: lang === 'zh' ? sec.nameZh : sec.nameEn,
          sectionSummary: lang === 'zh' ? sec.summaryZh : sec.summaryEn,
        }))
      ),
    [song, lang]
  );

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [beat, setBeat] = useState(0);
  const timerRef = useRef<number | null>(null);

  const cur = flatMeasures[idx] ?? flatMeasures[0];
  const chordObj = findChordByName(cur.chord);
  const nextM = flatMeasures[(idx + 1) % flatMeasures.length];

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  };

  useEffect(() => () => stop(), []);

  // Trigger audio whenever idx/beat changes during playback
  useEffect(() => {
    if (!playing || muted) return;
    if (beat === 0) {
      guitarSynth.strumChord(chordObj.frets, { capo: song.capo, volume: 0.56 });
    } else if (cur.melodyMidi && cur.melodyMidi[beat % cur.melodyMidi.length]) {
      guitarSynth.playNote(cur.melodyMidi[beat % cur.melodyMidi.length] + song.capo, { volume: 0.36 });
    } else {
      // Soft arpeggio pluck on upper strings
      const activeStrings = chordObj.frets
        .map((f, s) => ({ f, s }))
        .filter((x) => x.f >= 0);
      const pick = activeStrings[activeStrings.length - 1 - (beat % Math.max(1, activeStrings.length))];
      if (pick) guitarSynth.playStringFret(pick.s, pick.f + song.capo, { volume: 0.34 });
    }
  }, [playing, muted, idx, beat, chordObj, cur, song.capo]);

  const togglePlay = () => {
    if (playing) {
      stop();
      return;
    }
    guitarSynth.unlock();
    setPlaying(true);
    const beatMs = Math.round((60 / Math.max(60, song.bpm * 0.85)) * 1000);
    let localIdx = idx;
    let localBeat = 0;
    setBeat(0);

    timerRef.current = window.setInterval(() => {
      const barBeats = flatMeasures[localIdx]?.beats ?? 4;
      localBeat++;
      if (localBeat >= barBeats) {
        localBeat = 0;
        localIdx = (localIdx + 1) % flatMeasures.length;
        setIdx(localIdx);
      }
      setBeat(localBeat);
    }, beatMs);
  };

  const jumpToSection = (sectionIdx: number) => {
    const firstBar = flatMeasures.findIndex((m) => m.sectionIdx === sectionIdx);
    if (firstBar >= 0) {
      stop();
      setIdx(firstBar);
      setBeat(0);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            stop();
            navigate(`/score/${song.id}`);
          }}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--text-secondary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('退出讲解', 'Back')}
        </button>

        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
          <Sparkles className="w-3.5 h-3.5" />
          {t('实时乐理生成 · 非静态视频', 'Real-Time Generative Walkthrough')}
        </span>

        <Link
          to={`/practice/${song.id}`}
          onClick={stop}
          className="px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold"
        >
          {t('立刻跟弹', 'Play Along')}
        </Link>
      </div>

      {/* Section Tabs (P1 / P2 / P3) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {song.sections.map((sec, sIdx) => (
          <button
            key={sec.id}
            onClick={() => jumpToSection(sIdx)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
              cur.sectionIdx === sIdx
                ? 'bg-[var(--text-primary)] text-[var(--bg-card)] border-transparent'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            P{sIdx + 1} · {lang === 'zh' ? sec.nameZh.split('·')[1] ?? sec.nameZh : sec.nameEn}
          </button>
        ))}
      </div>

      {/* V4.5 Cinema Stage Card */}
      <section className="rounded-3xl p-5 sm:p-7 bg-gradient-to-br from-slate-950 via-[#111936] to-slate-950 text-white border border-cyan-400/25 shadow-xl space-y-5">
        {/* Top Meta & Beat Pulse */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
              {cur.sectionName} · m.{cur.bar}/{flatMeasures.length}
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold mt-0.5">{song.title}</h1>
          </div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: cur.beats }).map((_, b) => (
              <div
                key={b}
                className={`w-3 h-3 rounded-full transition-all ${
                  playing && beat === b
                    ? 'bg-[#FF2D55] scale-125 shadow-[0_0_12px_#FF2D55]'
                    : 'bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Center Visual Stage: Glowing V4.5 Chord + Harmonic Explanation */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="v45-glow">
              <ChordDiagram
                name={cur.chord}
                frets={chordObj.frets}
                fingers={chordObj.fingers}
                barre={chordObj.barre}
                capo={song.capo}
                size="lg"
              />
            </div>
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div className="flex items-baseline gap-3">
              <span className="text-5xl font-black tracking-tight text-white">{cur.chord}</span>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-sm font-extrabold">
                {cur.roman}
              </span>
              {cur.tagZh && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold">
                  {lang === 'zh' ? cur.tagZh : cur.tagEn}
                </span>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-white/8 border border-white/10 space-y-1.5">
              <div className="text-xs font-bold text-amber-300">
                {t('简谱旋律引导', 'Jianpu Guide')}: <span className="font-mono text-white text-sm ml-1">{cur.jianpu}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {lang === 'zh' ? chordObj.feelZh : chordObj.feelEn} — {lang === 'zh' ? chordObj.tipZh : chordObj.tipEn}
              </p>
            </div>

            <div className="text-xs text-slate-300 flex items-center justify-between p-2.5 rounded-xl bg-white/5">
              <span>{cur.sectionSummary}</span>
              <span className="shrink-0 ml-3 font-bold text-cyan-300">
                NEXT → {nextM.chord}
              </span>
            </div>
          </div>
        </div>

        {/* Clickable Chord Timeline Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {flatMeasures.map((m, mIdx) => (
            <button
              key={m.bar}
              onClick={() => {
                setIdx(mIdx);
                setBeat(0);
                if (!muted) guitarSynth.strumChord(findChordByName(m.chord).frets, { capo: song.capo });
              }}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                mIdx === idx
                  ? 'bg-[#FF2D55] text-white scale-105 shadow-md'
                  : mIdx < idx
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {m.chord}
            </button>
          ))}
        </div>

        {/* Scrubber & Transport */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={togglePlay}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF2D55] text-white text-sm font-bold shadow-md hover:opacity-95"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {playing ? t('暂停讲解', 'Pause') : t('开始实时讲解', 'Start Live Guide')}
            </button>
            <button
              onClick={() => {
                stop();
                setIdx(0);
                setBeat(0);
              }}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20"
              title={t('重头播放', 'Restart')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setMuted((m) => !m)}
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20"
            title={muted ? t('取消静音', 'Unmute') : t('静音', 'Mute')}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </section>
    </div>
  );
};
