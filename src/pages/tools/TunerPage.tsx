import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  ChevronDown,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Radio,
} from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, midiToFreq } from '../../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../../audio/pitchDetector';

interface TuningPreset {
  id: string;
  name: string;
  descZh: string;
  descEn: string;
  strings: { num: number; label: string; octave: number; hintZh?: string; midi: number }[];
}

const TUNINGS: TuningPreset[] = [
  {
    id: 'standard',
    name: '标准调弦（EADGBE）',
    descZh: '95% 民谣、古典与电吉他都用这一套，拨响琴弦看刻度指针即可',
    descEn: 'Standard EADGBE tuning for acoustic, classical & electric',
    strings: [
      { num: 6, label: 'E', octave: 2, hintZh: '最粗', midi: 40 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'B', octave: 3, midi: 59 },
      { num: 1, label: 'E', octave: 4, hintZh: '最细', midi: 64 },
    ],
  },
  {
    id: 'drop-d',
    name: '降 D 调弦（Drop D）',
    descZh: '只把最粗的 6 弦拧松一个全音到 D，摇滚与指弹低音更厚重',
    descEn: 'Drop 6th string to D for deeper low end',
    strings: [
      { num: 6, label: 'D', octave: 2, hintZh: '最粗', midi: 38 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'B', octave: 3, midi: 59 },
      { num: 1, label: 'E', octave: 4, hintZh: '最细', midi: 64 },
    ],
  },
  {
    id: 'dadgad',
    name: '指弹特殊调弦（DADGAD）',
    descZh: '空弦一扫即是开阔清亮的指弹氛围音色',
    descEn: 'Open Celtic Dsus4 tuning for fingerstyle',
    strings: [
      { num: 6, label: 'D', octave: 2, hintZh: '最粗', midi: 38 },
      { num: 5, label: 'A', octave: 2, midi: 45 },
      { num: 4, label: 'D', octave: 3, midi: 50 },
      { num: 3, label: 'G', octave: 3, midi: 55 },
      { num: 2, label: 'A', octave: 3, midi: 57 },
      { num: 1, label: 'D', octave: 4, hintZh: '最细', midi: 62 },
    ],
  },
];

// 41 vernier ticks from -50c to +50c (every 2.5 cents, emphasized every 5 and 10 cents)
const VERNIER_TICKS = Array.from({ length: 41 }, (_, i) => {
  const cents = -50 + i * 2.5;
  const isZero = cents === 0;
  const isMajor = cents % 10 === 0;
  const isMid = !isMajor && cents % 5 === 0;
  const angleDeg = (cents / 50) * 68;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const edgeFade = 1 - Math.pow(Math.abs(cents) / 56, 2.2) * 0.55;
  return { cents, isZero, isMajor, isMid, angleDeg, rad, edgeFade };
});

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
  const needleGroupRef = useRef<SVGGElement | null>(null);
  const targetAngleRef = useRef(0);
  const smoothAngleRef = useRef(0);
  const velocityRef = useRef(0);
  const lastValidTsRef = useRef(0);
  const pendingStrIdxRef = useRef<{ idx: number; count: number }>({ idx: 0, count: 0 });

  const tuning = TUNINGS.find((x) => x.id === tuningId) ?? TUNINGS[0];
  const targetString = tuning.strings[selectedStrIdx] || tuning.strings[0];
  const targetFreq = midiToFreq(targetString.midi, a4);

  const autoModeRef = useRef(autoMode);
  const tuningRef = useRef(tuning);
  const a4Ref = useRef(a4);
  useEffect(() => {
    autoModeRef.current = autoMode;
  }, [autoMode]);
  useEffect(() => {
    tuningRef.current = tuning;
  }, [tuning]);
  useEffect(() => {
    a4Ref.current = a4;
    guitarSynth.setA4(a4);
    micRef.current?.setA4(a4);
  }, [a4]);

  useEffect(() => () => micRef.current?.stop(), []);

  // Raw cent offset relative to selected target string
  const rawTargetCents = reading
    ? Math.round(1200 * Math.log2(reading.frequency / targetFreq))
    : 0;
  const clampedCents = Math.max(-50, Math.min(50, rawTargetCents));
  const isInTune = reading !== null && Math.abs(rawTargetCents) <= 5;

  useEffect(() => {
    targetAngleRef.current = reading ? (clampedCents / 50) * 68 : 0;
  }, [reading, clampedCents]);

  // 60fps spring-damped physical needle + silence decay to idle
  useEffect(() => {
    let rafId = 0;
    const step = () => {
      const now = performance.now();
      if (listening && lastValidTsRef.current > 0 && now - lastValidTsRef.current > 1150) {
        lastValidTsRef.current = 0;
        targetAngleRef.current = 0;
        setReading(null);
      }

      const diff = targetAngleRef.current - smoothAngleRef.current;
      velocityRef.current = (velocityRef.current + diff * 0.22) * 0.68;
      smoothAngleRef.current += velocityRef.current;
      if (Math.abs(diff) < 0.04 && Math.abs(velocityRef.current) < 0.04) {
        smoothAngleRef.current = targetAngleRef.current;
        velocityRef.current = 0;
      }

      if (needleGroupRef.current) {
        needleGroupRef.current.setAttribute(
          'transform',
          `rotate(${smoothAngleRef.current.toFixed(2)} 160 152)`
        );
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [listening]);

  const toggleListening = async () => {
    if (listening) {
      micRef.current?.stop();
      setListening(false);
      setReading(null);
      lastValidTsRef.current = 0;
      targetAngleRef.current = 0;
      return;
    }
    try {
      setError(null);
      if (!micRef.current) micRef.current = new MicPitchListener();
      await micRef.current.start((r) => {
        if (r && r.clarity > 0.58) {
          lastValidTsRef.current = performance.now();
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
            // 2-frame debounce prevents single-frame octave harmonic flicker
            if (pendingStrIdxRef.current.idx === bestIdx) {
              pendingStrIdxRef.current.count += 1;
              if (pendingStrIdxRef.current.count >= 2) {
                setSelectedStrIdx(bestIdx);
              }
            } else {
              pendingStrIdxRef.current = { idx: bestIdx, count: 1 };
            }
          }
        }
      }, a4Ref.current);
      setListening(true);
    } catch {
      setError(
        t(
          '未获取麦克风权限，请在系统设置中允许录音（下方琴弦仍可直接点按听标准音）',
          'Microphone permission denied. Tap any string below for reference pitch.'
        )
      );
    }
  };

  const formattedCents = reading
    ? `${rawTargetCents > 0 ? '+' : ''}${rawTargetCents}¢`
    : '0¢';

  return (
    <div className="space-y-4 max-w-xl landscape-expand mx-auto">
      {/* Vernier-Caliper Precision Apple Music Tuner */}
      <section
        className="surface-card rounded-[24px] p-5 sm:p-6 text-center space-y-4 relative overflow-hidden transition-shadow duration-300"
        style={
          isInTune
            ? {
                boxShadow:
                  '0 14px 36px -10px rgba(52, 199, 89, 0.32), 0 0 0 1px rgba(52, 199, 89, 0.35)',
              }
            : undefined
        }
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full blur-3xl transition-opacity duration-500 ${
            isInTune
              ? 'bg-[#34C759]/22 opacity-100'
              : listening
                ? 'bg-[#007AFF]/14 opacity-100'
                : 'opacity-0'
          }`}
        />
        {/* Top Calibration Micro-Status Strip */}
        <div className="flex items-center justify-between text-[11px] font-readout text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                listening ? 'bg-[var(--accent)] animate-pulse' : 'bg-[var(--text-muted)]/40'
              }`}
            />
            {listening ? t('MIC LIVE', 'MIC LIVE') : t('STANDBY', 'STANDBY')}
          </span>
          <span>
            A4 = {a4} Hz · {autoMode ? t('AUTO', 'AUTO') : t('LOCK', 'LOCK')}
          </span>
        </div>

        <div className="landscape-instrument-split space-y-4">
          {/* Vernier Arc Gauge + Big Note Readout */}
          <div className="relative flex flex-col items-center">
            <svg
              viewBox="0 0 320 170"
              className="w-full max-w-[290px] sm:max-w-[320px] h-auto overflow-visible select-none"
              aria-label={t('吉他调音游标刻度表盘', 'Precision vernier tuner gauge')}
            >
            {/* Subtle recessed outer arc hairline */}
            <path
              d="M 48 152 A 112 112 0 0 1 272 152"
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />

            {/* Sweet-spot ±5c zone indicator */}
            <path
              d="M 146 39.8 A 112 112 0 0 1 174 39.8"
              fill="none"
              stroke={isInTune ? 'var(--color-ok)' : 'var(--border-subtle)'}
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* 41 Vernier Ticks (5-step hierarchy + outer fade) */}
            {VERNIER_TICKS.map((tk) => {
              const rOuter = 122;
              const len = tk.isZero ? 18 : tk.isMajor ? 14 : tk.isMid ? 9.5 : 5.5;
              const rInner = rOuter - len;
              const x1 = 160 + rInner * Math.cos(tk.rad);
              const y1 = 152 + rInner * Math.sin(tk.rad);
              const x2 = 160 + rOuter * Math.cos(tk.rad);
              const y2 = 152 + rOuter * Math.sin(tk.rad);
              const isNearReading =
                reading !== null && Math.abs(tk.cents - clampedCents) <= 2.5;
              const stroke = tk.isZero
                ? isInTune
                  ? 'var(--color-ok)'
                  : 'var(--text-primary)'
                : isNearReading
                  ? isInTune
                    ? 'var(--color-ok)'
                    : 'var(--accent)'
                  : 'var(--text-muted)';
              return (
                <line
                  key={tk.cents}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={tk.isZero ? 2.4 : tk.isMajor ? 1.8 : tk.isMid ? 1.2 : 0.9}
                  strokeLinecap="round"
                  opacity={tk.isZero || isNearReading ? 1 : tk.edgeFade}
                />
              );
            })}

            {/* Scale Numerals (-50 / -25 / 0 / +25 / +50) */}
            <text x="26" y="160" fontSize="10" className="fill-[var(--text-muted)] font-readout">
              -50¢
            </text>
            <text
              x="160"
              y="18"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill={isInTune ? 'var(--color-ok)' : 'var(--text-secondary)'}
              className="font-readout"
            >
              {isInTune ? t('0¢ · IN TUNE', '0¢ · IN TUNE') : '0¢'}
            </text>
            <text
              x="294"
              y="160"
              textAnchor="end"
              fontSize="10"
              className="fill-[var(--text-muted)] font-readout"
            >
              +50¢
            </text>

            {/* 60fps Damped Physical Needle (mutated smoothly via ref) */}
            <g ref={needleGroupRef} transform="rotate(0 160 152)">
              <line
                x1="160"
                y1="152"
                x2="160"
                y2="46"
                stroke={
                  !reading
                    ? 'var(--text-muted)'
                    : isInTune
                      ? 'var(--color-ok)'
                      : 'var(--accent)'
                }
                strokeWidth={reading ? 2.6 : 1.8}
                strokeLinecap="round"
                opacity={reading ? 1 : 0.45}
              />
              <circle
                cx="160"
                cy="152"
                r="6"
                fill="var(--bg-card)"
                stroke={
                  !reading
                    ? 'var(--text-muted)'
                    : isInTune
                      ? 'var(--color-ok)'
                      : 'var(--accent)'
                }
                strokeWidth="2.5"
              />
            </g>
          </svg>

            {/* Note + Octave Headline */}
            <div className="mt-1 flex items-baseline justify-center gap-1.5">
              <span
                className={`text-[40px] sm:text-[44px] leading-none font-bold tracking-tight font-readout ${
                  isInTune ? 'text-[var(--color-ok)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {reading ? reading.noteName : targetString.label}
              </span>
              <span className="text-[18px] font-semibold font-readout text-[var(--text-muted)]">
                {reading ? reading.octave : targetString.octave}
              </span>
            </div>
          </div>

          {/* Telemetry, Action Cue, Mic Button & 6 Reference Pegs */}
          <div className="space-y-3.5 text-center">
            {/* Precision 3-Column Instrument Telemetry */}
            <div className="grid grid-cols-3 gap-2 max-w-sm mx-auto text-center">
              <div className="rounded-[10px] bg-[var(--bg-soft)] py-1.5 px-2">
                <div className="text-[10px] text-[var(--text-muted)]">{t('目标弦', 'Target')}</div>
                <div className="text-[12.5px] font-semibold font-readout text-[var(--text-primary)]">
                  {targetString.num}弦 {targetFreq.toFixed(1)}Hz
                </div>
              </div>
              <div className="rounded-[10px] bg-[var(--bg-soft)] py-1.5 px-2">
                <div className="text-[10px] text-[var(--text-muted)]">{t('音分偏差', 'Cents')}</div>
                <div
                  className={`text-[12.5px] font-bold font-readout ${
                    !reading
                      ? 'text-[var(--text-muted)]'
                      : isInTune
                        ? 'text-[var(--color-ok)]'
                        : 'text-[var(--accent)]'
                  }`}
                >
                  {formattedCents}
                </div>
              </div>
              <div className="rounded-[10px] bg-[var(--bg-soft)] py-1.5 px-2">
                <div className="text-[10px] text-[var(--text-muted)]">{t('实测频率', 'Live')}</div>
                <div className="text-[12.5px] font-semibold font-readout text-[var(--text-primary)]">
                  {reading ? `${reading.frequency.toFixed(1)}Hz` : '--.-Hz'}
                </div>
              </div>
            </div>

            {/* Plain-Language Action Cue (Zero Emoji) */}
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] sm:text-[13px] font-semibold ${
                isInTune
                  ? 'bg-[var(--color-ok-soft)] text-[var(--color-ok)]'
                  : reading
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              {!listening ? (
                <>
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('点击下方按钮开启调音，拨响空弦即可识别', 'Tap Start below, then pluck any open string')}</span>
                </>
              ) : !reading ? (
                <>
                  <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
                  <span>{t('正在听声，请拨响一根空弦…', 'Listening… pluck an open string')}</span>
                </>
              ) : isInTune ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('音高精准，这根弦已调准', 'In tune — pitch locked')}</span>
                </>
              ) : rawTargetCents < 0 ? (
                <>
                  <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('音偏低 · 将对应弦钮稍微拧紧', 'Flat — tighten the tuning peg slightly')}</span>
                </>
              ) : (
                <>
                  <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('音偏高 · 将对应弦钮稍微拧松', 'Sharp — loosen the tuning peg slightly')}</span>
                </>
              )}
            </div>

            {/* Primary Mic Toggle */}
            <div>
              <button
                type="button"
                onClick={() => void toggleListening()}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-11 sm:h-12 rounded-full font-semibold text-[15px] transition active:scale-95 ${
                  listening
                    ? 'bg-[var(--text-primary)] text-[var(--bg-page)]'
                    : 'bg-[var(--accent)] text-white'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {listening ? t('停止调音', 'Stop Tuner') : t('开始麦克风调音', 'Start Mic Tuner')}
              </button>
            </div>

            {error && <p className="text-[12px] text-[var(--accent)] font-medium">{error}</p>}

            {/* 6 Interactive Reference String Pegs with Graduated String Gauge Lines */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
                {t('点按琴弦试听标准音（6 弦最粗 → 1 弦最细）', 'Tap any string for standard reference tone')}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {tuning.strings.map((s, idx) => {
                  const active = selectedStrIdx === idx;
                  const gaugeHeight = Math.max(1, 3.5 - idx * 0.48);
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        setSelectedStrIdx(idx);
                        guitarSynth.playNote(s.midi, { volume: 0.72 });
                      }}
                      className={`py-2 px-1 rounded-[12px] border flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                          : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent hover:border-[var(--border-subtle)]'
                      }`}
                    >
                      <span className="text-[10px] opacity-75 font-readout">{s.num}弦</span>
                      <span className="text-[14px] sm:text-[15px] font-bold font-readout leading-none">
                        {s.label}
                        <span className="text-[10px] opacity-75">{s.octave}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-5 rounded-full ${active ? 'bg-white/80' : 'bg-[var(--text-muted)]/45'}`}
                        style={{ height: `${gaugeHeight}px` }}
                      />
                      {s.hintZh ? (
                        <span className="text-[9px] opacity-75 leading-none">{s.hintZh}</span>
                      ) : (
                        <Volume2 className="w-3 h-3 opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Calibration & Alternate Tunings */}
      <section className="ios-group overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]/50 transition"
        >
          <span className="font-readout">
            {tuning.name} · {autoMode ? t('自动认弦', 'Auto') : t('手动锁弦', 'Manual')} · A={a4}Hz
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
        </button>

        {showMore && (
          <div className="p-4 pt-3 border-t border-[var(--ios-separator)] space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {TUNINGS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTuningId(p.id)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition ${
                    tuningId === p.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-page)]'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              {lang === 'zh' ? tuning.descZh : tuning.descEn}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAutoMode((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition ${
                  autoMode
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {autoMode ? t('模式：自动认弦', 'Mode: Auto') : t('模式：锁死当前弦', 'Mode: Manual')}
              </button>
              <button
                type="button"
                onClick={() => setA4((v) => (v === 440 ? 432 : v === 432 ? 442 : 440))}
                className="px-3 py-1.5 rounded-full bg-[var(--bg-soft)] text-[12px] font-semibold font-readout text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                基准音 A4 = {a4} Hz
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
