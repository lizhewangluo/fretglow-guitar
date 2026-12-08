import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Minus, Plus, Hand, ChevronDown } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, type MetronomeTone } from '../../audio/guitarSynth';

const SIMPLE_PRESETS = [
  { labelZh: '🐢 慢练', labelEn: 'Slow', bpm: 60 },
  { labelZh: '🎵 民谣', labelEn: 'Folk', bpm: 80 },
  { labelZh: '🎸 流行', labelEn: 'Pop', bpm: 100 },
  { labelZh: '🔥 欢快', labelEn: 'Fast', bpm: 120 },
];

export const MetronomePage: React.FC = () => {
  const { lang, t, logPractice } = useApp();

  const [bpm, setBpm] = useState(80);
  const [meter, setMeter] = useState<'2/4' | '3/4' | '4/4' | '6/8'>('4/4');
  const [subdiv, setSubdiv] = useState<'1' | '2' | '3' | '4' | 'backbeat'>('1');
  const [tone, setTone] = useState<MetronomeTone>('wood');
  const [volume, setVolume] = useState(0.8);
  const [playing, setPlaying] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [beat, setBeat] = useState(0);
  const [subTick, setSubTick] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const tapTimesRef = useRef<number[]>([]);
  const loggedRef = useRef(false);
  const bpmRef = useRef(bpm);
  const toneRef = useRef(tone);
  const volumeRef = useRef(volume);
  const subdivRef = useRef(subdiv);
  const beatsPerBarRef = useRef(4);
  const subCountRef = useRef(1);

  const beatsPerBar = meter === '2/4' ? 2 : meter === '3/4' ? 3 : meter === '6/8' ? 6 : 4;
  const subCount = subdiv === '2' ? 2 : subdiv === '3' ? 3 : subdiv === '4' ? 4 : 1;

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { toneRef.current = tone; }, [tone]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { subdivRef.current = subdiv; subCountRef.current = subCount; }, [subdiv, subCount]);
  useEffect(() => { beatsPerBarRef.current = beatsPerBar; }, [beatsPerBar]);

  useEffect(() => {
    if (!playing) return;
    guitarSynth.unlock();
    let b = 0;
    let s = 0;
    let tickTimer: number | null = null;
    let cancelled = false;

    const fire = (beatIdx: number, subIdx: number) => {
      const curSubdiv = subdivRef.current;
      const curTone = toneRef.current;
      const curVol = volumeRef.current;
      if (curSubdiv === 'backbeat') {
        if (beatIdx === 1 || beatIdx === 3) {
          guitarSynth.playMetronomeClick('strong', curTone, curVol);
        }
      } else if (subIdx === 0) {
        guitarSynth.playMetronomeClick(beatIdx === 0 ? 'strong' : 'normal', curTone, curVol);
      } else {
        guitarSynth.playMetronomeClick('sub', curTone, curVol);
      }
      setBeat(beatIdx);
      setSubTick(subIdx);
    };

    const scheduleNext = () => {
      if (cancelled) return;
      const stepMs = Math.max(60, (60 / Math.max(40, bpmRef.current) / Math.max(1, subCountRef.current)) * 1000);
      tickTimer = window.setTimeout(() => {
        if (cancelled) return;
        s += 1;
        if (s >= subCountRef.current) {
          s = 0;
          b = (b + 1) % beatsPerBarRef.current;
        }
        fire(b, s);
        scheduleNext();
      }, stepMs);
    };

    fire(0, 0);
    scheduleNext();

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
      cancelled = true;
      if (tickTimer !== null) window.clearTimeout(tickTimer);
      window.clearInterval(secId);
    };
  }, [playing, logPractice]);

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
      const calcBpm = Math.max(40, Math.min(200, Math.round(60000 / avgMs)));
      setBpm(calcBpm);
    }
  };

  const gearAngle = ((beat * subCount + subTick) / (beatsPerBar * subCount)) * 360;
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <section className="surface-card rounded-3xl p-5 sm:p-6 text-center space-y-5">
        <div className="flex flex-col items-center">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg width="176" height="176" viewBox="0 0 176 176">
              <circle cx="88" cy="88" r="70" fill="none" strokeWidth="8" className="stroke-slate-200 dark:stroke-slate-700" />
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
                      fill={active ? (b === 0 ? '#FF2D55' : '#06B6D4') : isBackbeatTarget ? '#F59E0B' : '#64748B'}
                      className="transition-all duration-75"
                    />
                    <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                      {b + 1}
                    </text>
                  </g>
                );
              })}
              <g transform={`rotate(${gearAngle} 88 88)`} className="transition-transform duration-100">
                <line x1="88" y1="88" x2="88" y2="28" stroke="#FF2D55" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
                <circle cx="88" cy="88" r="6" fill="#FF2D55" />
              </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-4xl font-black tabular-nums text-[var(--text-primary)]">{bpm}</span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {t('拍/分钟', 'BPM')}
              </span>
            </div>
          </div>
        </div>

        {/* Speed Slider & Stepper */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setBpm((b) => Math.max(40, b - 2))}
            aria-label="减慢速度"
            className="p-2.5 rounded-full bg-[var(--bg-soft)] active:scale-90"
          >
            <Minus className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={40}
            max={200}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="flex-1 accent-[#FF2D55]"
          />
          <button
            type="button"
            onClick={() => setBpm((b) => Math.min(200, b + 2))}
            aria-label="加快速度"
            className="p-2.5 rounded-full bg-[var(--bg-soft)] active:scale-90"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Plain-Chinese Everyday Speed Presets */}
        <div className="grid grid-cols-4 gap-1.5">
          {SIMPLE_PRESETS.map((p) => (
            <button
              key={p.bpm}
              type="button"
              onClick={() => setBpm(p.bpm)}
              className={`py-2 rounded-2xl text-[12px] font-bold border transition-colors ${
                Math.abs(bpm - p.bpm) <= 4
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] border-transparent'
              }`}
            >
              <div>{lang === 'zh' ? p.labelZh : p.labelEn}</div>
              <div className="text-[10.5px] opacity-80">{p.bpm}</div>
            </button>
          ))}
        </div>

        {/* Primary Play & Tap Tempo */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[var(--accent)] text-white text-[15px] font-extrabold shadow-md active:scale-95 transition-transform"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {playing ? t('停止', 'Stop') : t('开始节拍', 'Start')}
          </button>
          <button
            type="button"
            onClick={handleTapTempo}
            className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[14px] font-bold text-[var(--text-primary)] active:scale-95 transition-transform"
          >
            <Hand className="w-4 h-4 text-amber-500" />
            {t('连点测速', 'Tap BPM')}
          </button>
        </div>
      </section>

      {/* Collapsible Meter / Subdivision / Tone Settings */}
      <section className="ios-group overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-[13.5px] font-semibold text-[var(--text-secondary)] active:bg-[var(--ios-fill)]"
        >
          <span>
            {t(`拍号 ${meter} · 音量 ${Math.round(volume * 100)}% · 计时 ${mm}:${ss}`, `Meter ${meter} · Vol ${Math.round(volume * 100)}% · ${mm}:${ss}`)}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
        </button>

        {showMore && (
          <div className="p-4 pt-2 border-t border-[var(--ios-separator)] space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('拍号', 'Meter')}</span>
                <select
                  value={meter}
                  onChange={(e) => setMeter(e.target.value as typeof meter)}
                  className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
                >
                  <option value="2/4">2/4 拍</option>
                  <option value="3/4">3/4 拍</option>
                  <option value="4/4">4/4 拍</option>
                  <option value="6/8">6/8 拍</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('节奏细分', 'Subdivision')}</span>
                <select
                  value={subdiv}
                  onChange={(e) => setSubdiv(e.target.value as typeof subdiv)}
                  className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
                >
                  <option value="1">{t('每拍 1 响', 'Quarter')}</option>
                  <option value="2">{t('每拍 2 响', '8th')}</option>
                  <option value="3">{t('三连音', 'Triplet')}</option>
                  <option value="4">{t('每拍 4 响', '16th')}</option>
                  <option value="backbeat">{t('2·4 反拍练习', 'Backbeat 2&4')}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">{t('滴答音色', 'Tone')}</span>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as MetronomeTone)}
                  className="w-full p-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
                >
                  <option value="wood">{t('木块声', 'Wood')}</option>
                  <option value="beep">{t('清脆声', 'Beep')}</option>
                  <option value="rim">{t('鼓边声', 'Rim')}</option>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-3 font-bold text-[var(--text-muted)]">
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
          </div>
        )}
      </section>
    </div>
  );
};
