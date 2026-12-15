import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  ShieldCheck,
  Volume2,
  RotateCcw,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../services/appState';
import { findChordByName } from '../../data/chords';
import { stringFretToMidi, STRING_LABELS } from '../../data/musicTheory';
import { guitarSynth, midiToFreq } from '../../audio/guitarSynth';
import { MicPitchListener, type PitchReading } from '../../audio/pitchDetector';
import { ChordDiagram } from '../../components/ChordDiagram';

type StrStatus = 'idle' | 'listening' | 'pass' | 'buzz' | 'mute';

const CHECKUP_CHORDS = ['C', 'Am', 'G', 'Em', 'D', 'Fmaj7'] as const;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

function midiToNoteLabel(midi: number): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export const CheckupPage: React.FC = () => {
  const { t, recordCheckupPass, setStoreModalOpen } = useApp();
  const [chordName, setChordName] = useState<string>('C');
  const chord = findChordByName(chordName);

  const activeIndices = chord.frets
    .map((f, idx) => (f >= 0 ? idx : -1))
    .filter((i) => i >= 0);

  const [statuses, setStatuses] = useState<StrStatus[]>([
    'idle',
    'idle',
    'idle',
    'idle',
    'idle',
    'idle',
  ]);
  const [stepPos, setStepPos] = useState(0);
  const [listening, setListening] = useState(false);
  const [liveReading, setLiveReading] = useState<PitchReading | null>(null);
  const [diagTip, setDiagTip] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

  const micRef = useRef<MicPitchListener | null>(null);
  const stepPosRef = useRef(0);
  const demoTimersRef = useRef<number[]>([]);

  const clearDemoTimers = () => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  };

  const reset = (newChord?: string) => {
    clearDemoTimers();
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

  useEffect(
    () => () => {
      clearDemoTimers();
      micRef.current?.stop();
    },
    []
  );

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
          `第 ${6 - sIdx} 弦出现轻微打品：把指尖移到金属品丝后方 2mm 处，可省力约 60% 消除滋滋杂音。`,
          `String ${6 - sIdx} buzzed: move fingertip 2mm behind the metal fret wire.`
        )
      );
      return;
    }
    if (result === 'mute') {
      setDiagTip(
        t(
          `第 ${6 - sIdx} 弦发闷成哑音：检查上方手指指腹是否碰到此弦，将指尖垂直立起 90° 并留出虎口空隙。`,
          `String ${6 - sIdx} is muted: arch fingertips at 90° and open a thumb gap underneath.`
        )
      );
      return;
    }

    setDiagTip(
      t(
        `第 ${6 - sIdx} 弦清脆饱满，请继续慢拨下一根弦…`,
        `String ${6 - sIdx} rings clean — pluck the next string…`
      )
    );
    const nextPos = stepPosRef.current + 1;
    if (nextPos >= activeIndices.length) {
      micRef.current?.stop();
      setListening(false);
      setFinished(true);
      recordCheckupPass();
      setDiagTip(
        t(
          `${chordName} 和弦全弦清脆通关，好音色肌肉记忆已记录。`,
          `All strings clean on ${chordName}. Practice checkup logged.`
        )
      );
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
      setStatuses((prev) => prev.map((s) => (s === 'listening' ? 'idle' : s)));
      return;
    }
    reset();
    try {
      if (!micRef.current) micRef.current = new MicPitchListener();
      let lastHitAt = 0;
      await micRef.current.start((reading, rawRms) => {
        const now = performance.now();
        if (now - lastHitAt < 520) return;
        const idxNow = activeIndices[stepPosRef.current];
        if (idxNow === undefined) return;
        const targetMidi = stringFretToMidi(idxNow, chord.frets[idxNow]);
        const targetHz = midiToFreq(targetMidi);

        if (reading) {
          setLiveReading(reading);
          const diffCents = Math.abs(1200 * Math.log2(reading.frequency / targetHz));
          if (diffCents <= 45 && reading.clarity >= 0.72) {
            lastHitAt = now;
            advanceString(idxNow, 'pass');
          } else if (diffCents <= 45 && reading.clarity >= 0.45) {
            lastHitAt = now;
            advanceString(idxNow, 'buzz');
          }
        } else if (rawRms > 0.065) {
          lastHitAt = now;
          advanceString(idxNow, 'mute');
        }
      });
      setStatuses((prev) => {
        const n = [...prev];
        n[activeIndices[0]] = 'listening';
        return n;
      });
      setListening(true);
    } catch {
      setStatuses(['idle', 'idle', 'idle', 'idle', 'idle', 'idle']);
      setDiagTip(
        t(
          '未获取麦克风权限，可先点击「哑音 vs 清脆示范」试听逐弦对比。',
          'Mic blocked — try the Buzz vs Clean audio demo below.'
        )
      );
    }
  };

  const runInteractiveDemo = () => {
    reset();
    guitarSynth.unlock();
    setDemoRunning(true);
    const list = [...activeIndices];
    list.forEach((sIdx, i) => {
      const isLast = i === list.length - 1;
      const t1 = window.setTimeout(() => {
        setStepPos(i);
        stepPosRef.current = i;
        if (isLast) {
          guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { muted: true, volume: 0.7 });
          setStatuses((prev) => {
            const n = [...prev];
            n[sIdx] = 'mute';
            return n;
          });
          setDiagTip(
            t(
              '1 弦被指腹碰闷发哑音 — 正在示范将食指立起成 90° 拱桥…',
              '1st string muted by finger pad — demonstrating 90° arched fingertip…'
            )
          );
          const t2 = window.setTimeout(() => {
            guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { muted: false, volume: 0.72 });
            setStatuses((prev) => {
              const n = [...prev];
              n[sIdx] = 'pass';
              return n;
            });
            setFinished(true);
            setDemoRunning(false);
            setDiagTip(
              t(
                '修正后瞬间清脆，随后整体扫弦检验全弦绿灯。',
                'Crystal clear after adjustment — strumming full chord to verify.'
              )
            );
            const t3 = window.setTimeout(
              () => guitarSynth.strumChord(chord.frets, { volume: 0.58 }),
              450
            );
            demoTimersRef.current.push(t3);
          }, 1250);
          demoTimersRef.current.push(t2);
        } else {
          guitarSynth.playStringFret(sIdx, chord.frets[sIdx], { volume: 0.65 });
          setStatuses((prev) => {
            const n = [...prev];
            n[sIdx] = 'pass';
            return n;
          });
        }
      }, i * 620);
      demoTimersRef.current.push(t1);
    });
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <section className="surface-card rounded-[20px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--color-ok)] shrink-0" />
              {t('10 秒逐弦声音体检', '10-Second String Checkup')}
            </h1>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-1 leading-relaxed">
              {t(
                '按好下方和弦，从粗到细逐根慢拨——麦克风实时揪出打品与哑音弦，全绿通关再练歌。',
                'Hold the chord and pluck string by string — catches fret buzz and mutes in real time.'
              )}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-semibold font-readout px-2.5 py-1 rounded-full bg-[var(--color-ok-soft)] text-[var(--color-ok)]">
            EP.12
          </span>
        </div>

        {/* Chord Selector */}
        <div className="flex flex-wrap gap-1.5">
          {CHECKUP_CHORDS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => reset(c)}
              className={`px-3.5 py-1.5 rounded-[10px] text-[12.5px] font-bold font-readout transition ${
                chordName === c
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] hover:bg-[var(--ios-fill)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Diagram + 6-String Scorecard */}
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

          <div className="sm:col-span-6 space-y-2">
            <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              {t('6 弦听诊仪表（点击单弦可听标准清脆原声）', '6-String Scorecard (tap to audition)')}
            </div>
            <div className="space-y-1.5">
              {chord.frets.map((f, sIdx) => {
                const st = statuses[sIdx];
                const mutedByChord = f < 0;
                const badge = mutedByChord
                  ? { txt: t('不拨', 'Skip'), cls: 'bg-[var(--bg-card)] text-[var(--text-muted)]' }
                  : st === 'pass'
                    ? { txt: t('清脆通关', 'Clean'), cls: 'bg-[var(--color-ok-soft)] text-[var(--color-ok)]' }
                    : st === 'buzz'
                      ? { txt: t('轻微打品', 'Buzz'), cls: 'bg-[var(--color-warn-soft)] text-[var(--color-warn)]' }
                      : st === 'mute'
                        ? { txt: t('哑音碰弦', 'Muted'), cls: 'bg-[var(--accent-soft)] text-[var(--accent)]' }
                        : st === 'listening'
                          ? { txt: t('请拨此弦', 'Pluck now'), cls: 'bg-[var(--accent)] text-white animate-pulse' }
                          : { txt: t('待检测', 'Pending'), cls: 'bg-[var(--bg-card)] text-[var(--text-muted)]' };
                return (
                  <button
                    key={sIdx}
                    type="button"
                    disabled={mutedByChord}
                    onClick={() => guitarSynth.playStringFret(sIdx, f)}
                    className={`w-full px-3 py-2 rounded-[11px] bg-[var(--bg-soft)] flex items-center justify-between text-[12px] font-semibold transition ${
                      mutedByChord ? 'opacity-45' : 'hover:bg-[var(--ios-fill)]'
                    }`}
                  >
                    <span className="font-readout text-[var(--text-primary)]">
                      {STRING_LABELS[sIdx]} · {mutedByChord ? '×' : f === 0 ? t('空弦', 'Open') : `${f}品`}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>
                      {st === 'pass' && <CheckCircle2 className="w-3 h-3" />}
                      {st === 'buzz' && <AlertTriangle className="w-3 h-3" />}
                      {st === 'mute' && <XCircle className="w-3 h-3" />}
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
          <div
            className={`p-3 rounded-[12px] text-[12.5px] font-medium leading-relaxed border ${
              finished
                ? 'bg-[var(--color-ok-soft)] text-[var(--color-ok)] border-[var(--color-ok)]/25'
                : 'bg-[var(--color-warn-soft)] text-[var(--color-warn)] border-[var(--color-warn)]/25'
            }`}
          >
            {diagTip}
          </div>
        )}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => void startMicCheckup()}
            className={`inline-flex items-center gap-2 px-5 h-11 rounded-full text-[13px] font-semibold transition active:scale-95 ${
              listening
                ? 'bg-[var(--text-primary)] text-[var(--bg-page)]'
                : 'bg-[var(--accent)] text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="font-readout">
              {listening
                ? `${t('听诊中', 'Listening')} · ${liveReading ? `${liveReading.noteName}${liveReading.octave}` : midiToNoteLabel(currentTargetMidi)}`
                : t('开始麦克风逐弦体检', 'Start Mic Checkup')}
            </span>
          </button>

          <button
            type="button"
            onClick={runInteractiveDemo}
            disabled={demoRunning}
            className="inline-flex items-center gap-1.5 px-4 h-11 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] text-[13px] font-semibold border border-[var(--border-subtle)] hover:bg-[var(--ios-fill)] disabled:opacity-55 transition"
          >
            <Volume2 className="w-4 h-4 text-[var(--accent)]" />
            {demoRunning ? t('演示中…', 'Running…') : t('哑音 vs 清脆示范', 'Buzz vs Clean Demo')}
          </button>

          <button
            type="button"
            onClick={() => reset()}
            aria-label={t('重置体检', 'Reset checkup')}
            className="w-11 h-11 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)] transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Restrained 3-Point Clean Tone Reference Card */}
      <section className="surface-card rounded-[20px] p-5 space-y-3">
        <h2 className="text-[14px] font-bold text-[var(--text-primary)]">
          {t('好音色三字口诀（EP.12 要点）', '3-Rule Clean Tone Reference')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
          <div className="p-3 rounded-[12px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
            <div className="font-bold text-[var(--text-primary)] font-readout">
              01 · {t('靠品丝 2mm', 'Hug Fret 2mm')}
            </div>
            <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
              {t('指尖紧靠金属品丝后方约 2mm，按压力度可降 60%，立消滋滋打品。', 'Land 2mm behind the metal fret to cut required pressure by 60%.')}
            </p>
          </div>
          <div className="p-3 rounded-[12px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
            <div className="font-bold text-[var(--text-primary)] font-readout">
              02 · {t('立指尖 90°', 'Arch Tip 90°')}
            </div>
            <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
              {t('左手指甲修短至 ≤1mm，第一关节垂直立起，给下方空弦留出通道。', 'Keep left nails ≤1mm and arch vertically so open strings ring free.')}
            </p>
          </div>
          <div className="p-3 rounded-[12px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
            <div className="font-bold text-[var(--text-primary)] font-readout">
              03 · {t('留虎口空隙', 'Thumb O-Gap')}
            </div>
            <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
              {t('告别死握琴颈，大拇指轻顶琴颈背面中线，小手也能顺畅跨品。', 'Rest thumb on neck midline with an O-gap under the palm.')}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
          <span>
            {t(
              '若按在 2mm 处仍严重打品，可能是弦距偏高或琴颈微弯。',
              'Still buzzing at 2mm? Your neck relief or string action may need setup.'
            )}
          </span>
          <button
            type="button"
            onClick={() => setStoreModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
          >
            <MapPin className="w-3.5 h-3.5" />
            {t('临城免费验琴', 'Free Setup Check')}
          </button>
        </div>
      </section>
    </div>
  );
};
