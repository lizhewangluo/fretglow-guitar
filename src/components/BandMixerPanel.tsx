import React, { useState } from 'react';
import { Sliders, Volume2, VolumeX, Headphones, Radio, Bluetooth, Check } from 'lucide-react';
import {
  BAND_MIXER_PRESETS,
  guitarSynth,
  type BandMixerState,
  type BandTrackId,
  type CountInVoiceMode,
} from '../audio/guitarSynth';

interface BandMixerPanelProps {
  mixer: BandMixerState;
  onChangeMixer: (next: BandMixerState) => void;
  splitClickChannel: boolean;
  onToggleSplitClick: (next: boolean) => void;
  countInVoice: CountInVoiceMode;
  onChangeCountInVoice: (next: CountInVoiceMode) => void;
  btLatencyMs: number;
  onChangeBtLatencyMs: (ms: number) => void;
  masterVol: number;
  onChangeMasterVol: (v: number) => void;
  t: (zh: string, en: string) => string;
}

const TRACK_META: Array<{
  id: BandTrackId;
  zh: string;
  en: string;
  color: string;
}> = [
  { id: 'guitar', zh: '吉他', en: 'Guitar', color: '#FA2D48' },
  { id: 'drums', zh: '鼓组', en: 'Drums', color: '#F59E0B' },
  { id: 'bass', zh: '贝斯', en: 'Bass', color: '#0EA5E9' },
  { id: 'keys', zh: '键盘', en: 'Keys', color: '#8B5CF6' },
  { id: 'melody', zh: '导奏', en: 'Lead', color: '#10B981' },
  { id: 'click', zh: '节拍', en: 'Click', color: '#64748B' },
];

export const BandMixerPanel: React.FC<BandMixerPanelProps> = ({
  mixer,
  onChangeMixer,
  splitClickChannel,
  onToggleSplitClick,
  countInVoice,
  onChangeCountInVoice,
  btLatencyMs,
  onChangeBtLatencyMs,
  masterVol,
  onChangeMasterVol,
  t,
}) => {
  const [pulseActive, setPulseActive] = useState(false);

  const anySolo = (Object.keys(mixer) as BandTrackId[]).some((k) => k !== 'click' && mixer[k].solo);

  const updateTrack = (id: BandTrackId, patch: Partial<BandMixerState[BandTrackId]>) => {
    onChangeMixer({
      ...mixer,
      [id]: { ...mixer[id], ...patch },
    });
  };

  const runBluetoothTestBeat = () => {
    guitarSynth.unlock();
    guitarSynth.playMetronomeClick('strong', 'wood', 0.85);
    window.setTimeout(() => {
      setPulseActive(true);
      window.setTimeout(() => setPulseActive(false), 180);
    }, btLatencyMs);
  };

  return (
    <div
      data-testid="band-mixer-panel"
      className="ios-group p-3.5 space-y-3 border border-[var(--accent)]/20"
    >
      {/* Header + Quick Scene Presets (Bandeng V9 Style) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
          <Sliders className="w-4 h-4 text-[var(--accent)]" />
          <span>{t('6 轨乐队分轨调音台', '6-Track Band Mixer')}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-readout text-[var(--text-muted)]">
          <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>{Math.round(masterVol * 100)}%</span>
          <input
            type="range"
            min={20}
            max={130}
            step={5}
            value={Math.round(masterVol * 100)}
            onChange={(e) => onChangeMasterVol(Number(e.target.value) / 100)}
            aria-label={t('总音量', 'Master volume')}
            className="w-16 accent-[var(--accent)]"
          />
        </div>
      </div>

      {/* 1-Tap Band Karaoke Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {BAND_MIXER_PRESETS.map((p) => {
          const isMatch =
            p.state.guitar.muted === mixer.guitar.muted &&
            p.state.guitar.solo === mixer.guitar.solo &&
            p.state.drums.muted === mixer.drums.muted &&
            p.state.keys.muted === mixer.keys.muted;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`mixer-preset-${p.id}`}
              onClick={() => onChangeMixer({
                guitar: { ...p.state.guitar },
                bass: { ...p.state.bass },
                drums: { ...p.state.drums },
                keys: { ...p.state.keys },
                melody: { ...p.state.melody },
                click: { ...p.state.click },
              })}
              className={`px-2.5 py-1.5 rounded-[10px] text-left border transition active:scale-95 ${
                isMatch
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-xs'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent)]/40'
              }`}
            >
              <div className="text-[11.5px] font-bold flex items-center justify-between gap-1">
                <span>{t(p.labelZh, p.labelEn)}</span>
                {isMatch && <Check className="w-3 h-3 shrink-0" />}
              </div>
              <div className={`text-[10px] truncate mt-0.5 ${isMatch ? 'text-white/85' : 'text-[var(--text-muted)]'}`}>
                {p.descZh}
              </div>
            </button>
          );
        })}
      </div>

      {/* 6 Independent Track Faders (Mute M / Solo S / Slider) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {TRACK_META.map((tr) => {
          const ch = mixer[tr.id];
          const silencedBySolo = tr.id !== 'click' && anySolo && !ch.solo;
          const isSilent = ch.muted || silencedBySolo;
          return (
            <div
              key={tr.id}
              data-testid={`mixer-track-${tr.id}`}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[11px] border transition ${
                isSilent
                  ? 'bg-[var(--bg-soft)]/55 border-[var(--border-subtle)] opacity-65'
                  : 'bg-[var(--bg-soft)] border-[var(--border-subtle)]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: isSilent ? '#94A3B8' : tr.color }}
              />
              <span className="w-8 text-[12px] font-bold text-[var(--text-primary)] shrink-0">
                {t(tr.zh, tr.en)}
              </span>

              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(ch.volume * 100)}
                onChange={(e) =>
                  updateTrack(tr.id, {
                    volume: Number(e.target.value) / 100,
                    muted: Number(e.target.value) === 0 ? true : false,
                  })
                }
                aria-label={`${tr.zh}音量`}
                className="flex-1 min-w-0 accent-[var(--accent)]"
              />

              <span className="w-7 text-right text-[10.5px] font-readout text-[var(--text-muted)] shrink-0">
                {isSilent ? '0%' : `${Math.round(ch.volume * 100)}%`}
              </span>

              <button
                type="button"
                data-testid={`mixer-mute-${tr.id}`}
                onClick={() => updateTrack(tr.id, { muted: !ch.muted })}
                title={t('静音', 'Mute')}
                className={`w-6 h-6 rounded-[7px] text-[10.5px] font-black inline-flex items-center justify-center shrink-0 transition ${
                  ch.muted
                    ? 'bg-rose-500 text-white'
                    : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {ch.muted ? <VolumeX className="w-3 h-3" /> : 'M'}
              </button>

              {tr.id !== 'click' ? (
                <button
                  type="button"
                  data-testid={`mixer-solo-${tr.id}`}
                  onClick={() => updateTrack(tr.id, { solo: !ch.solo, muted: false })}
                  title={t('独奏', 'Solo')}
                  className={`w-6 h-6 rounded-[7px] text-[10.5px] font-black inline-flex items-center justify-center shrink-0 transition ${
                    ch.solo
                      ? 'bg-amber-500 text-white'
                      : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  S
                </button>
              ) : (
                <span className="w-6 shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* Stage L/R Channel Split + Spoken Count-In + Bluetooth Latency Calibration */}
      <div className="pt-1 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* 1) L/R Stage Split Output */}
        <button
          type="button"
          data-testid="mixer-lr-split-btn"
          onClick={() => onToggleSplitClick(!splitClickChannel)}
          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[11px] border text-left transition ${
            splitClickChannel
              ? 'bg-sky-500/15 border-sky-500 text-sky-600 dark:text-sky-300'
              : 'bg-[var(--bg-soft)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold flex items-center gap-1">
              <Headphones className="w-3.5 h-3.5 shrink-0" />
              <span>{t('演出 L/R 分声道', 'L/R Stage Split')}</span>
            </div>
            <div className="text-[10px] opacity-80 truncate">
              {splitClickChannel
                ? t('左声道纯伴奏 · 右声道节拍', 'L=Band · R=Click')
                : t('关闭（双声道均衡）', 'Off (Stereo)')}
            </div>
          </div>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
              splitClickChannel ? 'bg-sky-500 text-white' : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
            }`}
          >
            {splitClickChannel ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* 2) Spoken Count-In Mode */}
        <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-[11px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
          <div className="text-[11.5px] font-bold text-[var(--text-secondary)] flex items-center gap-1 shrink-0">
            <Radio className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{t('预备拍', 'Count')}</span>
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'click', label: t('滴答', 'Clk') },
                { id: 'zh', label: t('中文数拍', '一二三四') },
                { id: 'en', label: '1-2-3-4' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`countin-voice-${opt.id}`}
                onClick={() => {
                  onChangeCountInVoice(opt.id);
                  guitarSynth.unlock();
                  guitarSynth.playSpokenCountIn(1, opt.id);
                }}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold transition ${
                  countInVoice === opt.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3) Bluetooth Latency Calibration (0-250ms) */}
        <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-[11px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
          <Bluetooth
            className={`w-3.5 h-3.5 shrink-0 transition ${
              pulseActive ? 'text-emerald-500 scale-125' : btLatencyMs > 0 ? 'text-sky-500' : 'text-[var(--text-muted)]'
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[10.5px] font-bold">
              <span className="text-[var(--text-secondary)]">{t('蓝牙延迟', 'BT Sync')}</span>
              <span className="font-readout text-[var(--accent)]">{btLatencyMs}ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={250}
              step={10}
              value={btLatencyMs}
              data-testid="bt-latency-slider"
              onChange={(e) => onChangeBtLatencyMs(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>
          <button
            type="button"
            onClick={runBluetoothTestBeat}
            className={`px-2 h-6 rounded-full text-[10px] font-bold shrink-0 transition ${
              pulseActive
                ? 'bg-emerald-500 text-white'
                : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {t('试拍', 'Ping')}
          </button>
        </div>
      </div>
    </div>
  );
};
