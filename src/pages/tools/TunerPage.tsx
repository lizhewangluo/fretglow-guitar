import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mic, MicOff, Volume2 } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, midiToFreq } from '../../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../../audio/pitchDetector';

interface TuningPreset {
  id: string;
  name: string;
  descZh: string;
  descEn: string;
  strings: { num: number; label: string; midi: number }[];
}

const TUNINGS: TuningPreset[] = [
  {
    id: 'standard',
    name: '标准 EADGBE',
    descZh: '95% 民谣、古典与电吉他通用标准调弦',
    descEn: 'Standard tuning for acoustic, classical & electric',
    strings: [
      { num: 6, label: 'E2', midi: 40 },
      { num: 5, label: 'A2', midi: 45 },
      { num: 4, label: 'D3', midi: 50 },
      { num: 3, label: 'G3', midi: 55 },
      { num: 2, label: 'B3', midi: 59 },
      { num: 1, label: 'E4', midi: 64 },
    ],
  },
  {
    id: 'drop-d',
    name: 'Drop D (DADGBE)',
    descZh: '仅把 6 弦拧松一个全音，摇滚与指弹厚重低音',
    descEn: 'Drop 6th string to D for deep rock & fingerstyle resonance',
    strings: [
      { num: 6, label: 'D2', midi: 38 },
      { num: 5, label: 'A2', midi: 45 },
      { num: 4, label: 'D3', midi: 50 },
      { num: 3, label: 'G3', midi: 55 },
      { num: 2, label: 'B3', midi: 59 },
      { num: 1, label: 'E4', midi: 64 },
    ],
  },
  {
    id: 'dadgad',
    name: 'DADGAD (电影配乐)',
    descZh: 'EP.28 空弦一扫即出辽阔奇幻电影配乐 Dsus4！',
    descEn: 'Open Celtic Dsus4 tuning — instant film-score resonance',
    strings: [
      { num: 6, label: 'D2', midi: 38 },
      { num: 5, label: 'A2', midi: 45 },
      { num: 4, label: 'D3', midi: 50 },
      { num: 3, label: 'G3', midi: 55 },
      { num: 2, label: 'A3', midi: 57 },
      { num: 1, label: 'D4', midi: 62 },
    ],
  },
];

export const TunerPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t } = useApp();
  const [tuningId, setTuningId] = useState('standard');
  const [a4, setA4] = useState(440);
  const [autoMode, setAutoMode] = useState(true);
  const [selectedStrIdx, setSelectedStrIdx] = useState<number>(0);
  const [listening, setListening] = useState(false);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [error, setError] = useState<string | null>(null);

  const micRef = useRef<MicPitchListener | null>(null);
  const tuning = TUNINGS.find((x) => x.id === tuningId) ?? TUNINGS[0];

  useEffect(() => {
    guitarSynth.setA4(a4);
  }, [a4]);

  useEffect(() => () => micRef.current?.stop(), []);

  const toggleListening = async () => {
    if (listening) {
      micRef.current?.stop();
      setListening(false);
      setReading(null);
      return;
    }
    try {
      setError(null);
      if (!micRef.current) micRef.current = new MicPitchListener();
      await micRef.current.start((r) => {
        if (r && r.clarity > 0.55) {
          setReading(r);
          if (autoMode) {
            // Find closest string in current preset
            let bestIdx = 0;
            let bestDiff = 999;
            tuning.strings.forEach((s, idx) => {
              const d = Math.abs(r.midi - s.midi);
              if (d < bestDiff) {
                bestDiff = d;
                bestIdx = idx;
              }
            });
            setSelectedStrIdx(bestIdx);
          }
        }
      }, a4);
      setListening(true);
    } catch {
      setError(t('无法获取麦克风权限，请检查手机或浏览器设置（仍可点下方琴弦按钮听基准音调弦）', 'Microphone denied. You can still tap any string below to tune by ear.'));
    }
  };

  const targetString = tuning.strings[selectedStrIdx];
  const targetFreq = midiToFreq(targetString.midi, a4);

  // Calculate cents deviation relative to target string when manual, or detected note when auto
  const displayCents = reading
    ? autoMode
      ? reading.cents
      : Math.max(-50, Math.min(50, Math.round(1200 * Math.log2(reading.frequency / targetFreq))))
    : 0;

  const isInTune = reading !== null && Math.abs(displayCents) <= 5;
  const needleAngle = (displayCents / 50) * 65;

  return (
    <div className="space-y-5 max-w-xl mx-auto">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setA4((v) => (v === 440 ? 432 : v === 432 ? 442 : 440))}
            className="px-2.5 py-1 rounded-full surface-card text-xs font-extrabold text-[var(--text-secondary)]"
          >
            A={a4}Hz
          </button>
          <button
            onClick={() => setAutoMode((v) => !v)}
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
              autoMode
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            {autoMode ? 'AUTO' : t('手动锁弦', 'MANUAL')}
          </button>
        </div>
      </div>

      {/* Tuning Preset Selector */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TUNINGS.map((p) => (
          <button
            key={p.id}
            onClick={() => setTuningId(p.id)}
            className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold border ${
              tuningId === p.id
                ? 'bg-[var(--text-primary)] text-[var(--bg-card)] border-transparent'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* Main Precision Gauge Card */}
      <section className="surface-card rounded-3xl p-6 text-center space-y-5">
        <p className="text-xs text-[var(--text-muted)]">
          {lang === 'zh' ? tuning.descZh : tuning.descEn}
        </p>

        {/* Semicircle SVG Needle Gauge */}
        <div className="relative flex flex-col items-center">
          <svg width="260" height="145" viewBox="0 0 260 145">
            <path d="M 26 130 A 104 104 0 0 1 234 130" fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-slate-200 dark:stroke-slate-700" />
            {/* Green in-tune sweet zone */}
            <path d="M 116 27 A 104 104 0 0 1 144 27" fill="none" stroke="#10B981" strokeWidth="12" strokeLinecap="round" />
            <text x="26" y="142" fontSize="11" fontWeight="700" className="fill-slate-400">♭ {t('偏低', 'Flat')}</text>
            <text x="130" y="18" textAnchor="middle" fontSize="11" fontWeight="800" fill="#10B981">0¢</text>
            <text x="234" y="142" textAnchor="end" fontSize="11" fontWeight="700" className="fill-slate-400">{t('偏高', 'Sharp')} ♯</text>
            {/* Dynamic Needle */}
            <g transform={`rotate(${needleAngle} 130 130)`} className="transition-transform duration-100">
              <line x1="130" y1="130" x2="130" y2="38" stroke={isInTune ? '#10B981' : '#FF2D55'} strokeWidth="4" strokeLinecap="round" />
              <circle cx="130" cy="130" r="8" fill={isInTune ? '#10B981' : '#FF2D55'} />
            </g>
          </svg>

          <div className="-mt-4 space-y-1">
            <div className={`text-5xl font-black tracking-tight ${isInTune ? 'text-emerald-500' : 'text-[var(--text-primary)]'}`}>
              {reading ? `${reading.noteName}${reading.octave}` : targetString.label}
            </div>
            <div className="text-xs font-bold text-[var(--text-secondary)]">
              {reading
                ? `${reading.frequency.toFixed(1)} Hz · ${displayCents > 0 ? `+${displayCents}` : displayCents}¢`
                : `${t('目标频率', 'Target')}: ${targetFreq.toFixed(1)} Hz`}
            </div>
            <div className={`text-xs font-extrabold pt-1 ${isInTune ? 'text-emerald-500' : reading ? 'text-amber-500' : 'text-[var(--text-muted)]'}`}>
              {!listening
                ? t('点击下方按钮开启麦克风拾音，或点击琴弦听基准音', 'Tap below to listen or click a string for reference pitch')
                : !reading
                  ? t('请拨响一根空弦…', 'Pluck an open string...')
                  : isInTune
                    ? t('✅ 音准完美！', '✅ Perfectly in Tune!')
                    : displayCents < 0
                      ? t('⬆ 偏低，请把对应弦钮稍微拧紧', '⬆ Flat — tighten tuning peg')
                      : t('⬇ 偏高，请把对应弦钮稍微拧松', '⬇ Sharp — loosen tuning peg')}
            </div>
          </div>
        </div>

        {/* Start/Stop Mic Button */}
        <button
          onClick={() => void toggleListening()}
          className={`inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-extrabold text-sm shadow-md transition-all ${
            listening
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
              : 'bg-[var(--accent)] text-white hover:opacity-95'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {listening ? t('停止调音', 'Stop Tuner') : t('开始麦克风调音', 'Start Mic Tuner')}
        </button>

        {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

        {/* 6 Interactive Reference String Pegs */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">
            {t('点击任意琴弦播放标准物理建模参考音（同步切为目标弦）', 'Tap any string peg to hear reference tone')}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {tuning.strings.map((s, idx) => {
              const active = selectedStrIdx === idx;
              return (
                <button
                  key={s.num}
                  onClick={() => {
                    setSelectedStrIdx(idx);
                    guitarSynth.playNote(s.midi, { volume: 0.72 });
                  }}
                  className={`py-3 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm scale-105'
                      : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent hover:border-[var(--accent)]/40'
                  }`}
                >
                  <span className="text-[10px] opacity-75 font-bold">{s.num}弦</span>
                  <span className="text-sm font-black">{s.label}</span>
                  <Volume2 className="w-3 h-3 opacity-75" />
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
