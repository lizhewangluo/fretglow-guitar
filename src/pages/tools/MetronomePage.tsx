import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Pause, Minus, Plus, Hand } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, type MetronomeTone } from '../../audio/guitarSynth';

const TEMPO_PRESETS = [
  { name: 'Largo', bpm: 50 },
  { name: 'Adagio', bpm: 68 },
  { name: 'Andante', bpm: 84 },
  { name: 'Moderato', bpm: 102 },
  { name: 'Allegro', bpm: 124 },
  { name: 'Vivace', bpm: 148 },
  { name: 'Presto', bpm: 172 },
];

export const MetronomePage: React.FC = () => {
  const navigate = useNavigate();
  const { t, logPractice } = useApp();

  const [bpm, setBpm] = useState(90);
  const [meter, setMeter] = useState<'2/4' | '3/4' | '4/4' | '6/8'>('4/4');
  const [subdiv, setSubdiv] = useState<'1' | '2' | '3' | '4' | 'backbeat'>('1');
  const [tone, setTone] = useState<MetronomeTone>('wood');
  const [volume, setVolume] = useState(0.8);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const [subTick, setSubTick] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const tapTimesRef = useRef<number[]>([]);
  const loggedRef = useRef(false);

  const beatsPerBar = meter === '2/4' ? 2 : meter === '3/4' ? 3 : meter === '6/8' ? 6 : 4;
  const subCount = subdiv === '2' ? 2 : subdiv === '3' ? 3 : subdiv === '4' ? 4 : 1;

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    const stepMs = (60 / bpm / subCount) * 1000;
    let b = 0;
    let s = 0;

    const fire = (beatIdx: number, subIdx: number) => {
      if (subdiv === 'backbeat') {
        // EP.18 Human Clock: only click on beats 2 & 4 (indices 1 & 3)
        if (beatIdx === 1 || beatIdx === 3) {
          guitarSynth.playMetronomeClick('strong', tone, volume);
        }
      } else if (subIdx === 0) {
        guitarSynth.playMetronomeClick(beatIdx === 0 ? 'strong' : 'normal', tone, volume);
      } else {
        guitarSynth.playMetronomeClick('sub', tone, volume);
      }
      setBeat(beatIdx);
      setSubTick(subIdx);
    };

    fire(0, 0);
    const id = window.setInterval(() => {
      s++;
      if (s >= subCount) {
        s = 0;
        b = (b + 1) % beatsPerBar;
      }
      fire(b, s);
    }, stepMs);

    const secId = window.setInterval(() => {
      setElapsedSec((prev) => {
        const n = prev + 1;
        if (n === 60 && !loggedRef.current) {
          loggedRef.current = true;
          logPractice('rhythm', 1);
        }
        return n;
      });
    }, 1000);

    return () => {
      window.clearInterval(id);
      window.clearInterval(secId);
    };
  }, [playing, bpm, beatsPerBar, subCount, subdiv, tone, volume]);

  const handleTapTempo = () => {
    const now = performance.now();
    const list = tapTimesRef.current.filter((ts) => now - ts < 2500);
    list.push(now);
    tapTimesRef.current = list.slice(-5);
    guitarSynth.playMetronomeClick('sub', tone, 0.5);
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avgMs = sum / (list.length - 1);
      const calcBpm = Math.max(40, Math.min(220, Math.round(60000 / avgMs)));
      setBpm(calcBpm);
    }
  };

  const gearAngle = ((beat * subCount + subTick) / (beatsPerBar * subCount)) * 360;
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-5 max-w-xl mx-auto">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>
        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full surface-card text-[var(--text-secondary)]">
          ⏱ {mm}:{ss}
        </span>
      </div>

      {/* V4.5 Rotating Rhythm Gear Visualizer */}
      <section className="surface-card rounded-3xl p-6 text-center space-y-5">
        <div className="flex flex-col items-center">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg width="176" height="176" viewBox="0 0 176 176">
              <circle cx="88" cy="88" r="70" fill="none" strokeWidth="8" className="stroke-slate-200 dark:stroke-slate-700" />
              {/* Gear Teeth Nodes */}
              {Array.from({ length: beatsPerBar }).map((_, b) => {
                const rad = ((b / beatsPerBar) * 360 - 90) * (Math.PI / 180);
                const x = 88 + Math.cos(rad) * 70;
                const y = 88 + Math.sin(rad) * 70;
                const active = playing && beat === b;
                const isBackbeatTarget = subdiv === 'backbeat' && (b === 1 || b === 3);
                return (
                  <g key={b}>
                    <circle
                      cx={x}
                      cy={y}
                      r={active ? 15 : 11}
                      fill={
                        active
                          ? b === 0
                            ? '#FF2D55'
                            : '#06B6D4'
                          : isBackbeatTarget
                            ? '#F59E0B'
                            : '#64748B'
                      }
                      className="transition-all duration-75"
                    />
                    <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                      {b + 1}
                    </text>
                  </g>
                );
              })}
              {/* Rotating Arm */}
              <g transform={`rotate(${gearAngle} 88 88)`} className="transition-transform duration-100">
                <line x1="88" y1="88" x2="88" y2="28" stroke="#FF2D55" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
                <circle cx="88" cy="88" r="6" fill="#FF2D55" />
              </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-4xl font-black tabular-nums text-[var(--text-primary)]">{bpm}</span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">BPM</span>
            </div>
          </div>
        </div>

        {/* BPM Slider & Stepper */}
        <div className="flex items-center gap-3">
          <button onClick={() => setBpm((b) => Math.max(40, b - 1))} className="p-2.5 rounded-full bg-[var(--bg-soft)]">
            <Minus className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={40}
            max={220}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="flex-1 accent-[#FF2D55]"
          />
          <button onClick={() => setBpm((b) => Math.min(220, b + 1))} className="p-2.5 rounded-full bg-[var(--bg-soft)]">
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 7 Classical Tempo Presets */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {TEMPO_PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => setBpm(p.bpm)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                Math.abs(bpm - p.bpm) <= 4
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] border-transparent'
              }`}
            >
              {p.name} {p.bpm}
            </button>
          ))}
        </div>

        {/* Play & Tap Tempo */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {playing ? t('停止', 'Stop') : t('开始节拍', 'Start')}
          </button>
          <button
            onClick={handleTapTempo}
            className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-sm font-extrabold text-[var(--text-primary)] active:scale-95 transition-transform"
          >
            <Hand className="w-4 h-4 text-amber-500" />
            {t('敲击测速', 'Tap Tempo')}
          </button>
        </div>

        {/* Meter, Subdivision (including EP.18 Backbeat 2&4!), Tone & Volume */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border-subtle)] text-left text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('拍号', 'Meter')}</span>
            <select
              value={meter}
              onChange={(e) => setMeter(e.target.value as typeof meter)}
              className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
            >
              <option value="2/4">2/4</option>
              <option value="3/4">3/4</option>
              <option value="4/4">4/4</option>
              <option value="6/8">6/8</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('细分 / 模式', 'Subdivision')}</span>
            <select
              value={subdiv}
              onChange={(e) => setSubdiv(e.target.value as typeof subdiv)}
              className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
            >
              <option value="1">♩ {t('四分', 'Quarter')}</option>
              <option value="2">♫ {t('八分', '8th')}</option>
              <option value="3">3 {t('三连音', 'Triplet')}</option>
              <option value="4">♬ {t('十六分', '16th')}</option>
              <option value="backbeat">🔥 {t('2·4 反拍法', 'Backbeat 2&4')}</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('音色', 'Tone')}</span>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as MetronomeTone)}
              className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
            >
              <option value="wood">{t('木鱼木块', 'Woodblock')}</option>
              <option value="beep">{t('清脆哔声', 'Digital Beep')}</option>
              <option value="rim">{t('原声鼓边', 'Rim Click')}</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold text-[var(--text-muted)]">
          <span>{t('音量', 'Vol')} {Math.round(volume * 100)}%</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="flex-1 accent-[#FF2D55]"
          />
        </div>
      </section>
    </div>
  );
};
