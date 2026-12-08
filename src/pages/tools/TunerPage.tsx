import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, ChevronDown } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, midiToFreq } from '../../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../../audio/pitchDetector';

interface TuningPreset {
  id: string;
  name: string;
  descZh: string;
  descEn: string;
  strings: { num: number; label: string; hintZh?: string; midi: number }[];
}

const TUNINGS: TuningPreset[] = [
  {
    id: 'standard',
    name: '标准调弦（通用）',
    descZh: '95% 民谣、古典与电吉他都用这一套，拨响琴弦看指针即可',
    descEn: 'Standard EADGBE tuning for acoustic, classical & electric',
    strings: [
      { num: 6, label: 'E', hintZh: '最粗', midi: 40 },
      { num: 5, label: 'A', midi: 45 },
      { num: 4, label: 'D', midi: 50 },
      { num: 3, label: 'G', midi: 55 },
      { num: 2, label: 'B', midi: 59 },
      { num: 1, label: 'E', hintZh: '最细', midi: 64 },
    ],
  },
  {
    id: 'drop-d',
    name: '降 D 调弦（Drop D）',
    descZh: '只把最粗的 6 弦拧松一点到 D，摇滚与指弹低音更厚重',
    descEn: 'Drop 6th string to D for deeper low end',
    strings: [
      { num: 6, label: 'D', hintZh: '最粗', midi: 38 },
      { num: 5, label: 'A', midi: 45 },
      { num: 4, label: 'D', midi: 50 },
      { num: 3, label: 'G', midi: 55 },
      { num: 2, label: 'B', midi: 59 },
      { num: 1, label: 'E', hintZh: '最细', midi: 64 },
    ],
  },
  {
    id: 'dadgad',
    name: '指弹特殊调弦（DADGAD）',
    descZh: '空弦一扫就是开阔好听的指弹氛围音色',
    descEn: 'Open Celtic Dsus4 tuning for fingerstyle',
    strings: [
      { num: 6, label: 'D', hintZh: '最粗', midi: 38 },
      { num: 5, label: 'A', midi: 45 },
      { num: 4, label: 'D', midi: 50 },
      { num: 3, label: 'G', midi: 55 },
      { num: 2, label: 'A', midi: 57 },
      { num: 1, label: 'D', hintZh: '最细', midi: 62 },
    ],
  },
];

export const TunerPage: React.FC = () => {
  const { lang, t } = useApp();
  const [tuningId, setTuningId] = useState('standard');
  const [a4, setA4] = useState(440);
  const [autoMode, setAutoMode] = useState(true);
  const [showMore, setShowMore] = useState(false);
  const [selectedStrIdx, setSelectedStrIdx] = useState<number>(0);
  const [listening, setListening] = useState(false);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [error, setError] = useState<string | null>(null);

  const micRef = useRef<MicPitchListener | null>(null);
  const tuning = TUNINGS.find((x) => x.id === tuningId) ?? TUNINGS[0];

  const autoModeRef = useRef(autoMode);
  const tuningRef = useRef(tuning);
  const a4Ref = useRef(a4);
  useEffect(() => { autoModeRef.current = autoMode; }, [autoMode]);
  useEffect(() => { tuningRef.current = tuning; }, [tuning]);
  useEffect(() => {
    a4Ref.current = a4;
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
          if (autoModeRef.current) {
            const curStrings = tuningRef.current.strings;
            let bestIdx = 0;
            let bestDiff = 999;
            curStrings.forEach((s, idx) => {
              const d = Math.abs(r.midi - s.midi);
              if (d < bestDiff) {
                bestDiff = d;
                bestIdx = idx;
              }
            });
            setSelectedStrIdx(bestIdx);
          }
        }
      }, a4Ref.current);
      setListening(true);
    } catch {
      setError(
        t(
          '没拿到麦克风权限，请在手机设置里允许录音（现在仍可点下方琴弦先听标准音）',
          'Microphone permission denied. Tap any string below to hear reference tones.'
        )
      );
    }
  };

  const targetString = tuning.strings[selectedStrIdx] || tuning.strings[0];
  const targetFreq = midiToFreq(targetString.midi, a4);

  // Always measure cents relative to the target string pitch (never falsely declare a whole-step flat/sharp wrong note "in tune")
  const rawTargetCents = reading
    ? Math.round(1200 * Math.log2(reading.frequency / targetFreq))
    : 0;
  const displayCents = Math.max(-50, Math.min(50, rawTargetCents));
  const isInTune = reading !== null && Math.abs(rawTargetCents) <= 5;
  const needleAngle = (displayCents / 50) * 65;

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      {/* Main Clean Apple-Grade Gauge Card */}
      <section className="surface-card rounded-3xl p-5 sm:p-6 text-center space-y-5">
        {/* Semicircle SVG Needle Gauge */}
        <div className="relative flex flex-col items-center">
          <svg width="280" height="148" viewBox="0 0 280 148" className="max-w-full">
            <path
              d="M 36 126 A 104 104 0 0 1 244 126"
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              className="stroke-slate-200 dark:stroke-slate-700"
            />
            <path
              d="M 126 23 A 104 104 0 0 1 154 23"
              fill="none"
              stroke="#10B981"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <text x="12" y="144" fontSize="11" fontWeight="700" className="fill-slate-400">
              {t('偏低(拧紧)', 'Flat')}
            </text>
            <text x="140" y="15" textAnchor="middle" fontSize="11" fontWeight="800" fill="#10B981">
              {t('准', 'IN TUNE')}
            </text>
            <text x="268" y="144" textAnchor="end" fontSize="11" fontWeight="700" className="fill-slate-400">
              {t('偏高(拧松)', 'Sharp')}
            </text>
            <g transform={`rotate(${needleAngle} 140 126)`} className="transition-transform duration-100">
              <line
                x1="140"
                y1="126"
                x2="140"
                y2="34"
                stroke={isInTune ? '#10B981' : '#FF2D55'}
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="140" cy="126" r="8" fill={isInTune ? '#10B981' : '#FF2D55'} />
            </g>
          </svg>

          <div className="mt-2 space-y-2">
            <div className={`text-4xl font-black tracking-tight ${isInTune ? 'text-emerald-500' : 'text-[var(--text-primary)]'}`}>
              {reading ? reading.noteName : `${targetString.num}弦 · ${targetString.label}`}
            </div>

            {/* Huge Unmistakable Plain-Chinese Action Instruction */}
            <div
              className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-[13.5px] font-extrabold ${
                isInTune
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : reading
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              {!listening
                ? t('点下方红色按钮，拨响琴弦就能调准', 'Tap Start below, then pluck any string')
                : !reading
                  ? t('正在听声，请拨响一根空弦…', 'Listening… pluck an open string')
                  : isInTune
                    ? t('✅ 刚合适！这根弦调准啦', '✅ Perfectly in tune!')
                    : displayCents < 0
                      ? t('⬆️ 音偏低 → 把对应弦钮拧紧一点', '⬆️ Flat — tighten the tuning peg')
                      : t('⬇️ 音偏高 → 把对应弦钮拧松一点', '⬇️ Sharp — loosen the tuning peg')}
            </div>
          </div>
        </div>

        {/* Primary Big Mic Toggle */}
        <button
          type="button"
          onClick={() => void toggleListening()}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full font-extrabold text-[15px] shadow-md transition-all active:scale-95 ${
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
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="text-[12px] font-semibold text-[var(--text-muted)]">
            {t('点任意琴弦，先听标准原声（6 弦最粗，1 弦最细）', 'Tap any string to hear its standard pitch')}
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
            {tuning.strings.map((s, idx) => {
              const active = selectedStrIdx === idx;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setSelectedStrIdx(idx);
                    guitarSynth.playNote(s.midi, { volume: 0.72 });
                  }}
                  className={`py-2.5 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                      : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent hover:border-[var(--accent)]/40'
                  }`}
                >
                  <span className="text-[10px] opacity-80 font-bold">{s.num}弦</span>
                  <span className="text-[15px] font-black leading-tight">{s.label}</span>
                  {s.hintZh ? (
                    <span className="text-[9px] opacity-75">{s.hintZh}</span>
                  ) : (
                    <Volume2 className="w-3 h-3 opacity-65 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Collapsible Advanced Options (Special Tunings / Manual Lock / A4) */}
      <section className="ios-group overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-[13.5px] font-semibold text-[var(--text-secondary)] active:bg-[var(--ios-fill)]"
        >
          <span>
            {tuning.name} · {autoMode ? t('自动认弦', 'Auto') : t('锁死当前弦', 'Manual')}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
        </button>

        {showMore && (
          <div className="p-4 pt-2 border-t border-[var(--ios-separator)] space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {TUNINGS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTuningId(p.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                    tuningId === p.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-card)] border-transparent'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] border-transparent'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)]">{lang === 'zh' ? tuning.descZh : tuning.descEn}</p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAutoMode((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                  autoMode ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {autoMode ? t('当前：自动认弦', 'Mode: Auto') : t('当前：锁死当前弦', 'Mode: Manual')}
              </button>
              <button
                type="button"
                onClick={() => setA4((v) => (v === 440 ? 432 : v === 432 ? 442 : 440))}
                className="px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-xs font-bold text-[var(--text-secondary)]"
              >
                基准音 A={a4}Hz
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
