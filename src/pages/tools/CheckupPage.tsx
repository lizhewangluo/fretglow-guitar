import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mic, MicOff, ShieldCheck, Volume2, RotateCcw, MapPin } from 'lucide-react';
import { useApp } from '../../services/appState';
import { findChordByName } from '../../data/chords';
import { stringFretToMidi, STRING_LABELS } from '../../data/musicTheory';
import { guitarSynth } from '../../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../../audio/pitchDetector';
import { ChordDiagram } from '../../components/ChordDiagram';

type StrStatus = 'idle' | 'listening' | 'pass' | 'buzz' | 'mute';

const CHECKUP_CHORDS = ['C', 'Am', 'G', 'Em', 'D', 'Fmaj7'] as const;

/**
 * Jiayin Signature Exclusive Tool:
 * EP.12 10-Second Green String-by-String Checkup (逐弦绿色体检)
 */
export const CheckupPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, recordCheckupPass, setStoreModalOpen } = useApp();
  const [chordName, setChordName] = useState<string>('C');
  const chord = findChordByName(chordName);

  const activeIndices = chord.frets
    .map((f, idx) => (f >= 0 ? idx : -1))
    .filter((i) => i >= 0);

  const [statuses, setStatuses] = useState<StrStatus[]>(['idle', 'idle', 'idle', 'idle', 'idle', 'idle']);
  const [stepPos, setStepPos] = useState(0); // index inside activeIndices
  const [listening, setListening] = useState(false);
  const [liveReading, setLiveReading] = useState<PitchReading | null>(null);
  const [diagTip, setDiagTip] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

  const micRef = useRef<MicPitchListener | null>(null);
  const stepPosRef = useRef(0);

  const reset = (newChord?: string) => {
    micRef.current?.stop();
    setListening(false);
    setDemoRunning(false);
    if (newChord) setChordName(newChord);
    setStatuses(['idle', 'idle', 'idle', 'idle', 'idle', 'idle']);
    setStepPos(0);
    stepPosRef.current = 0;
    setDiagTip(null);
    setFinished(false);
    setLiveReading(null);
  };

  useEffect(() => () => micRef.current?.stop(), []);

  const currentStringIdx = activeIndices[stepPos] ?? activeIndices[0];
  const currentTargetMidi = stringFretToMidi(currentStringIdx, chord.frets[currentStringIdx]);

  const advanceString = (sIdx: number, result: 'pass' | 'buzz' | 'mute') => {
    setStatuses((prev) => {
      const next = [...prev];
      next[sIdx] = result;
      return next;
    });

    if (result === 'buzz') {
      setDiagTip(
        t(
          `第 ${6 - sIdx} 弦出现轻微打品！👉 第 1 招「靠品丝」：把指尖往金属品丝后方 2mm 轻挪，立刻省力 60% 消除滋滋杂音。`,
          `String ${6 - sIdx} buzzed! 👉 Move fingertip 2mm behind the metal fret wire.`
        )
      );
      return;
    }
    if (result === 'mute') {
      setDiagTip(
        t(
          `第 ${6 - sIdx} 弦发闷成哑音！👉 第 2 招「立指尖」：检查上方手指是否塌平碰到了这根弦，把指尖立成 90° 拱桥 + 虎口留 O 型空隙！`,
          `String ${6 - sIdx} is muted! 👉 Arch fingertips at 90° and open a thumb O-gap underneath.`
        )
      );
      return;
    }

    setDiagTip(t(`✅ 第 ${6 - sIdx} 弦清脆饱满！请继续拨下一根弦…`, `✅ String ${6 - sIdx} rings clean! Next string...`));
    const nextPos = stepPosRef.current + 1;
    if (nextPos >= activeIndices.length) {
      micRef.current?.stop();
      setListening(false);
      setFinished(true);
      recordCheckupPass();
      setDiagTip(t(`🎉 太棒了！${chordName} 和弦全弦绿灯通关，好音色肌肉记忆 +1！`, `🎉 All strings green on ${chordName}!`));
    } else {
      stepPosRef.current = nextPos;
      setStepPos(nextPos);
      setStatuses((prev) => {
        const next = [...prev];
        next[activeIndices[nextPos]] = 'listening';
        return next;
      });
    }
  };

  const startMicCheckup = async () => {
    if (listening) {
      micRef.current?.stop();
      setListening(false);
      return;
    }
    reset();
    try {
      if (!micRef.current) micRef.current = new MicPitchListener();
      setStatuses((prev) => {
        const n = [...prev];
        n[activeIndices[0]] = 'listening';
        return n;
      });
      let lastHitAt = 0;
      await micRef.current.start((reading, rawRms) => {
        const now = performance.now();
        if (now - lastHitAt < 520) return;
        const idxNow = activeIndices[stepPosRef.current];
        if (idxNow === undefined) return;
        const targetMidi = stringFretToMidi(idxNow, chord.frets[idxNow]);

        if (reading) {
          setLiveReading(reading);
          const diffSemi = Math.abs(reading.midi - targetMidi);
          if (diffSemi <= 1 && reading.clarity >= 0.72) {
            lastHitAt = now;
            advanceString(idxNow, 'pass');
          } else if (diffSemi <= 1 && reading.clarity >= 0.45) {
            lastHitAt = now;
            advanceString(idxNow, 'buzz');
          }
        } else if (rawRms > 0.065) {
          // Loud percussive thud without clear pitch => muted string!
          lastHitAt = now;
          advanceString(idxNow, 'mute');
        }
      });
      setListening(true);
    } catch {
      setDiagTip(t('未获取麦克风权限，可点击「真声听诊演示」体验 EP.12 逐弦对比教学！', 'Mic blocked — try the interactive audio checkup demo below!'));
    }
  };

  /** Audio-Visual Demo matching EP.12 exactly: plays each string, flags string 1 mute -> fixes to green! */
  const runInteractiveDemo = () => {
    reset();
    guitarSynth.unlock();
    setDemoRunning(true);
    const list = [...activeIndices];
    list.forEach((sIdx, i) => {
      const isLast = i === list.length - 1;
      window.setTimeout(() => {
        setStepPos(i);
        stepPosRef.current = i;
        if (isLast) {
          // Demonstrate muted 1st string first
          guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { muted: true, volume: 0.7 });
          setStatuses((prev) => { const n = [...prev]; n[sIdx] = 'mute'; return n; });
          setDiagTip(t('🔴 听到了吗？1 弦被食指指腹碰闷了！马上立起食指成 90° 拱桥…', '🔴 Hear that muted 1st string? Arch index finger to 90°...'));
          window.setTimeout(() => {
            guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { muted: false, volume: 0.72 });
            setStatuses((prev) => { const n = [...prev]; n[sIdx] = 'pass'; return n; });
            setFinished(true);
            setDemoRunning(false);
            setDiagTip(t('🟢 瞬间清脆！再整体扫一遍检验全弦绿灯！', '🟢 Crystal clear! Now strum all strings cleanly!'));
            window.setTimeout(() => guitarSynth.strumChord(chord.frets, { volume: 0.58 }), 450);
          }, 1250);
        } else {
          guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { volume: 0.65 });
          setStatuses((prev) => { const n = [...prev]; n[sIdx] = 'pass'; return n; });
        }
      }, i * 620);
    });
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>
        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
          EP.12 {t('同款王牌功能', 'Signature Tool')}
        </span>
      </div>

      {/* Header & Chord Picker */}
      <section className="surface-card rounded-3xl p-5 space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-500" />
            {t('10 秒逐弦绿色体检', '10-Second Green String Checkup')}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            {t(
              '按好下方和弦，从粗到细一根根慢拨——麦克风实时揪出打品与哑音弦，全绿通关再练歌！',
              'Hold the chord and pluck one string at a time — our mic catches buzzes and mutes instantly!'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {CHECKUP_CHORDS.map((c) => (
            <button
              key={c}
              onClick={() => reset(c)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border ${
                chordName === c
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Diagram + 6-String Green Scorecard */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center pt-1">
          <div className="sm:col-span-6 flex flex-col items-center">
            <ChordDiagram
              name={chord.name}
              frets={chord.frets}
              fingers={chord.fingers}
              barre={chord.barre}
              highlightString={listening || demoRunning ? currentStringIdx : undefined}
              stringStatus={statuses}
              size="lg"
              showTitle
            />
          </div>

          <div className="sm:col-span-6 space-y-2.5">
            <div className="text-xs font-bold text-[var(--text-muted)]">
              {t('6 弦听诊仪表板（点击单弦可听标准清脆原声）', '6-String Scorecard (tap to hear clean reference)')}
            </div>
            <div className="space-y-1.5">
              {chord.frets.map((f, sIdx) => {
                const st = statuses[sIdx];
                const mutedByChord = f < 0;
                const badge = mutedByChord
                  ? { txt: t('不拨', 'Skip'), cls: 'bg-slate-200 dark:bg-slate-700 text-slate-500' }
                  : st === 'pass'
                    ? { txt: t('🟢 清脆通关', '🟢 Clean'), cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }
                    : st === 'buzz'
                      ? { txt: t('🟡 轻微打品', '🟡 Buzz'), cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' }
                      : st === 'mute'
                        ? { txt: t('🔴 哑音碰弦', '🔴 Muted'), cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' }
                        : st === 'listening'
                          ? { txt: t('🎤 请拨此弦', '🎤 Pluck now'), cls: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 animate-pulse' }
                          : { txt: t('待检测', 'Pending'), cls: 'bg-[var(--bg-card)] text-[var(--text-muted)]' };
                return (
                  <button
                    key={sIdx}
                    disabled={mutedByChord}
                    onClick={() => guitarSynth.playStringFret(sIdx, f)}
                    className={`w-full px-3 py-2 rounded-xl bg-[var(--bg-soft)] flex items-center justify-between text-xs font-bold ${mutedByChord ? 'opacity-45' : 'hover:ring-1 hover:ring-[var(--accent)]/40'}`}
                  >
                    <span>
                      {STRING_LABELS[sIdx]} · {mutedByChord ? '×' : f === 0 ? t('空弦', 'Open') : `${f}品`}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${badge.cls}`}>
                      {badge.txt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Diagnostic Banner */}
        {diagTip && (
          <div className={`p-3.5 rounded-2xl text-xs sm:text-sm font-bold leading-relaxed ${finished ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30' : 'bg-amber-500/12 text-amber-900 dark:text-amber-200 border border-amber-500/25'}`}>
            {diagTip}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            onClick={() => void startMicCheckup()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-md hover:bg-emerald-500"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening
              ? `${t('正在听诊', 'Listening')} (${liveReading ? liveReading.noteName : `MIDI ${currentTargetMidi}`})`
              : t('开始麦克风逐弦体检', 'Start Mic Checkup')}
          </button>

          <button
            onClick={runInteractiveDemo}
            disabled={demoRunning}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] text-xs sm:text-sm font-bold border border-[var(--border-subtle)] hover:border-[var(--accent)]"
          >
            <Volume2 className="w-4 h-4 text-[var(--accent)]" />
            {demoRunning ? t('听诊演示中…', 'Demo Running...') : t('哑音 vs 清脆示范', 'Buzz vs Clean Demo')}
          </button>

          <button onClick={() => reset()} className="p-3 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* EP.12 Saveable 3-Word Micro-Fix Cheat Card */}
      <section className="surface-card rounded-3xl p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
          ✨ {t('好音色 3 字口诀速查卡（EP.12 精华）', '3-Word Clean Tone Cheat Card')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20">
            <div className="font-extrabold text-cyan-700 dark:text-cyan-300">1. {t('靠品丝 · 2mm', 'Hug Fret · 2mm')}</div>
            <p className="mt-1 text-[var(--text-secondary)]">{t('按在金属品丝后方 2mm，按压力度直降 60%，立消滋滋打品。', 'Land 2mm behind the metal fret to cut force by 60%.')}</p>
          </div>
          <div className="p-3 rounded-2xl bg-violet-500/10 border border-violet-500/20">
            <div className="font-extrabold text-violet-700 dark:text-violet-300">2. {t('立指尖 · 90°拱桥', 'Arch Tip · 90°')}</div>
            <p className="mt-1 text-[var(--text-secondary)]">{t('左手指甲修短至 ≤1mm，指尖垂直立起给下方空弦留出通道。', 'Trim nails ≤1mm and arch fingertips vertically over open strings.')}</p>
          </div>
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
            <div className="font-extrabold text-amber-700 dark:text-amber-300">3. {t('留虎口 · O型空隙', 'Thumb O-Gap')}</div>
            <p className="mt-1 text-[var(--text-secondary)]">{t('告别棒球棒式死握！大拇指顶琴颈背面中线，小手也能轻松跨品。', 'Rest thumb on neck midline with an O-gap under the palm.')}</p>
          </div>
        </div>

        {/* Gentle, Helpful Local Action Checkup Link */}
        <div className="pt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>{t('如果按 2mm 依然严重打品，可能是吉他弦距过高或琴颈微弯。', 'Still buzzing at 2mm? Your guitar neck relief or action may need a quick setup.')}</span>
          <button
            onClick={() => setStoreModalOpen(true)}
            className="shrink-0 ml-2 inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
          >
            <MapPin className="w-3.5 h-3.5" />
            {t('临城免费验琴', 'Free Setup Check')}
          </button>
        </div>
      </section>
    </div>
  );
};
