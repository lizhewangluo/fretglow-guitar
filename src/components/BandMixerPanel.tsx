import React, { useState } from 'react';
import {
  RotateCcw,
  FileMusic,
  Headphones,
  Radio,
  Bluetooth,
  ChevronDown,
  Volume2,
  Check,
} from 'lucide-react';
import {
  BAND_MIXER_PRESETS,
  cloneBandMixer,
  DEFAULT_BAND_MIXER,
  guitarSynth,
  type BandMixerState,
  type BandScoreTrackId,
  type BandTrackId,
  type CountInVoiceMode,
} from '../audio/guitarSynth';

interface BandMixerPanelProps {
  mixer: BandMixerState;
  onChangeMixer: (next: BandMixerState) => void;
  activeScoreTrack: BandScoreTrackId;
  onSelectScoreTrack: (track: BandScoreTrackId) => void;
  onClose?: () => void;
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

const BANDENG_TRACK_ROWS: Array<{
  id: BandTrackId;
  zh: string;
  en: string;
  scoreTrack?: BandScoreTrackId;
}> = [
  { id: 'melody', zh: '主旋律', en: 'Melody', scoreTrack: 'melody' },
  { id: 'guitar1', zh: '电吉他1', en: 'E.Guitar', scoreTrack: 'guitar1' },
  { id: 'guitar2', zh: '电吉他2', en: 'E.Guitar', scoreTrack: 'guitar2' },
  { id: 'drums', zh: '架子鼓', en: 'Drums', scoreTrack: 'drums' },
  { id: 'bass', zh: '贝斯', en: 'Bass', scoreTrack: 'bass' },
  { id: 'keys', zh: '钢琴', en: 'Piano', scoreTrack: 'keys' },
  { id: 'click', zh: '节拍器', en: 'Click' },
];

export const BandMixerPanel: React.FC<BandMixerPanelProps> = ({
  mixer,
  onChangeMixer,
  activeScoreTrack,
  onSelectScoreTrack,
  onClose,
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
  const [stageToolsOpen, setStageToolsOpen] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);

  const anySolo = (Object.keys(mixer) as BandTrackId[]).some((k) => k !== 'click' && mixer[k]?.solo);

  const updateTrack = (id: BandTrackId, patch: Partial<BandMixerState[BandTrackId]>) => {
    onChangeMixer({
      ...mixer,
      [id]: { ...mixer[id], ...patch },
    });
  };

  const handleResetMixer = () => {
    onChangeMixer(cloneBandMixer(DEFAULT_BAND_MIXER));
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
      className="relative shrink-0 z-20 flex flex-col bg-white"
    >
      {/* Dedicated Non-Overlapping White Action Strip Above the Dark Rounded Sheet (Never Obscures Score Notes!) */}
      <div className="flex items-center justify-end gap-2 px-3 pt-1.5 pb-2 bg-white border-t border-[#F0F1F4]">
        <button
          type="button"
          data-testid="mixer-reset-btn"
          onClick={handleResetMixer}
          className="h-7 px-3.5 rounded-full bg-[#3A3C42] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('重置', 'Reset')}</span>
        </button>
        {onClose && (
          <button
            type="button"
            data-testid="mixer-close-btn"
            onClick={onClose}
            className="h-7 px-4 rounded-full bg-[#5F6F73] text-white text-[11.5px] font-semibold inline-flex items-center justify-center shadow-sm active:scale-95 transition"
          >
            {t('关闭', 'Close')}
          </button>
        )}
      </div>

      {/* Dark Charcoal Rounded Bottom-Sheet Multi-Track Mixer */}
      <div className="relative bg-[#25262B] text-white rounded-t-[20px] shadow-[0_-6px_22px_rgba(0,0,0,0.32)] border-t border-white/10 max-h-[45dvh] overflow-y-auto overscroll-contain">
        <div className="px-4 pt-3 pb-4 divide-y divide-white/[0.06]">
          {BANDENG_TRACK_ROWS.map((tr) => {
            const ch = mixer[tr.id] ?? DEFAULT_BAND_MIXER[tr.id];
            const silencedBySolo = tr.id !== 'click' && anySolo && !ch.solo;
            const isSilent = ch.muted || silencedBySolo;
            const pct = isSilent ? 0 : Math.round(ch.volume * 100);
            const isViewingThisScore = Boolean(tr.scoreTrack && activeScoreTrack === tr.scoreTrack);

            return (
              <div
                key={tr.id}
                data-testid={`mixer-track-${tr.id}`}
                className="py-2.5 first:pt-1 space-y-1.5"
              >
                {/* Row Top: Chinese Name + Yellow Score Badge (Tap to switch top white sheet!) + English Subtitle */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (tr.scoreTrack) onSelectScoreTrack(tr.scoreTrack);
                        }}
                        className="text-[14px] font-semibold text-white leading-tight text-left hover:text-[#F5A623] transition"
                      >
                        {t(tr.zh, tr.en)}
                      </button>

                      {tr.scoreTrack && (
                        <button
                          type="button"
                          data-testid={`mixer-score-btn-${tr.scoreTrack}`}
                          onClick={() => onSelectScoreTrack(tr.scoreTrack!)}
                          title={t(`切换到${tr.zh}乐谱`, `View ${tr.en} score`)}
                          className={`inline-flex items-center gap-1 h-[19px] px-1.5 rounded-[5px] text-[10px] font-black transition active:scale-95 ${
                            isViewingThisScore
                              ? 'bg-[#FFAE2B] text-[#18181B] ring-2 ring-white/90 shadow-xs'
                              : 'bg-[#F5A623] text-[#18181B] opacity-90 hover:opacity-100'
                          }`}
                        >
                          <FileMusic className="w-3 h-3 stroke-[2.4]" />
                          {isViewingThisScore && <span>{t('看谱', 'Score')}</span>}
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8E929B] leading-tight mt-0.5">
                      {tr.en}
                    </div>
                  </div>

                  {/* Subtle active status readout */}
                  <span className="text-[10.5px] font-readout text-[#8E929B] shrink-0">
                    {isSilent ? t('已静音', 'Muted') : `${pct}%`}
                  </span>
                </div>

                {/* Row Bottom: Teal Bandeng Fader Slider + Right `静音` & `独奏` Pill Buttons */}
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateTrack(tr.id, {
                        volume: val / 100,
                        muted: val === 0,
                      });
                    }}
                    aria-label={`${tr.zh}音量`}
                    style={{
                      background: `linear-gradient(to right, ${
                        isSilent ? '#64748B' : '#58B8B3'
                      } 0%, ${isSilent ? '#64748B' : '#58B8B3'} ${pct}%, #3E4149 ${pct}%, #3E4149 100%)`,
                    }}
                    className="bandeng-slider flex-1 min-w-0"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid={`mixer-mute-${tr.id}`}
                      onClick={() => updateTrack(tr.id, { muted: !ch.muted })}
                      className={`h-[28px] w-[50px] rounded-full text-[11.5px] font-semibold inline-flex items-center justify-center transition active:scale-95 ${
                        ch.muted
                          ? 'bg-[#EF4444] text-white'
                          : 'bg-[#484B53] text-[#E5E7EB] hover:bg-[#565A64]'
                      }`}
                    >
                      {t('静音', 'Mute')}
                    </button>

                    {tr.id !== 'click' ? (
                      <button
                        type="button"
                        data-testid={`mixer-solo-${tr.id}`}
                        onClick={() => updateTrack(tr.id, { solo: !ch.solo, muted: false })}
                        className={`h-[28px] w-[50px] rounded-full text-[11.5px] font-semibold inline-flex items-center justify-center transition active:scale-95 ${
                          ch.solo
                            ? 'bg-[#F5A623] text-[#18181B] font-bold'
                            : 'bg-[#484B53] text-[#E5E7EB] hover:bg-[#565A64]'
                        }`}
                      >
                        {t('独奏', 'Solo')}
                      </button>
                    ) : (
                      <span aria-hidden="true" className="w-[50px] shrink-0" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Collapsible Pro Stage Tools Drawer Footer (1-Tap Presets + L/R Split + Spoken Count-In + BT Sync) */}
        <div className="border-t border-white/10 bg-[#1F2025] px-4 py-2">
          <button
            type="button"
            data-testid="mixer-pro-tools-toggle"
            onClick={() => setStageToolsOpen((v) => !v)}
            className="w-full flex items-center justify-between text-[11.5px] font-semibold text-[#B4B8C2] py-1"
          >
            <span>
              {t('快捷分轨预设 · L/R 分声道 · 预备拍 · 蓝牙延迟', 'Presets · L/R Split · Count-In · BT Sync')}
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform ${stageToolsOpen ? 'rotate-180' : ''}`} />
          </button>

          {stageToolsOpen && (
            <div className="pt-2 pb-1 space-y-2.5">
              {/* 1-Tap Presets */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {BAND_MIXER_PRESETS.map((p) => {
                  const isMatch =
                    p.state.guitar1.muted === mixer.guitar1.muted &&
                    p.state.guitar2.muted === mixer.guitar2.muted &&
                    p.state.guitar1.solo === mixer.guitar1.solo &&
                    p.state.drums.muted === mixer.drums.muted;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`mixer-preset-${p.id}`}
                      onClick={() => onChangeMixer(cloneBandMixer(p.state))}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold shrink-0 inline-flex items-center gap-1 transition active:scale-95 ${
                        isMatch
                          ? 'bg-[#58B8B3] text-[#111317]'
                          : 'bg-[#34363E] text-[#E5E7EB]'
                      }`}
                    >
                      {isMatch && <Check className="w-3 h-3" />}
                      <span>{t(p.labelZh, p.labelEn)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Master Vol + L/R Split + Spoken Count-In + BT Latency */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {/* L/R Stage Split */}
                <button
                  type="button"
                  data-testid="mixer-lr-split-btn"
                  onClick={() => onToggleSplitClick(!splitClickChannel)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-left transition ${
                    splitClickChannel
                      ? 'bg-[#58B8B3]/20 border-[#58B8B3] text-[#8CE6E0]'
                      : 'bg-[#2B2D34] border-white/10 text-[#D4D4D8]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold flex items-center gap-1.5">
                      <Headphones className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('演出 L/R 分声道', 'L/R Stage Split')}</span>
                    </div>
                    <div className="text-[10px] opacity-75 truncate">
                      {splitClickChannel ? t('左伴奏 · 右节拍', 'L=Band · R=Click') : t('双声道均衡', 'Stereo')}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                      splitClickChannel ? 'bg-[#58B8B3] text-[#111317]' : 'bg-[#3E4149] text-[#A1A1AA]'
                    }`}
                  >
                    {splitClickChannel ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Spoken Count-In */}
                <div className="flex items-center justify-between gap-1.5 px-3 py-2 rounded-[10px] bg-[#2B2D34] border border-white/10">
                  <div className="text-[11.5px] font-bold text-[#D4D4D8] flex items-center gap-1 shrink-0">
                    <Radio className="w-3.5 h-3.5 text-[#F5A623]" />
                    <span>{t('预备拍', 'Count')}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'click', label: t('滴答', 'Clk') },
                        { id: 'zh', label: t('中文', '一二三四') },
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
                            ? 'bg-[#F5A623] text-[#18181B]'
                            : 'bg-[#3E4149] text-[#D4D4D8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bluetooth Latency Calibration */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[#2B2D34] border border-white/10">
                  <Bluetooth
                    className={`w-3.5 h-3.5 shrink-0 ${
                      pulseActive ? 'text-emerald-400 scale-125' : btLatencyMs > 0 ? 'text-[#58B8B3]' : 'text-[#8E929B]'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold">
                      <span className="text-[#D4D4D8]">{t('蓝牙延迟', 'BT Sync')}</span>
                      <span className="font-readout text-[#F5A623]">{btLatencyMs}ms</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={250}
                      step={10}
                      value={btLatencyMs}
                      data-testid="bt-latency-slider"
                      onChange={(e) => onChangeBtLatencyMs(Number(e.target.value))}
                      className="w-full accent-[#58B8B3]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={runBluetoothTestBeat}
                    className={`px-2 h-6 rounded-full text-[10px] font-bold shrink-0 ${
                      pulseActive ? 'bg-emerald-500 text-white' : 'bg-[#484B53] text-white'
                    }`}
                  >
                    {t('试拍', 'Ping')}
                  </button>
                </div>

                {/* Master Volume */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-[#2B2D34] border border-white/10">
                  <Volume2 className="w-3.5 h-3.5 text-[#58B8B3] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold">
                      <span className="text-[#D4D4D8]">{t('总输出音量', 'Master')}</span>
                      <span className="font-readout text-[#58B8B3]">{Math.round(masterVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={130}
                      step={5}
                      value={Math.round(masterVol * 100)}
                      onChange={(e) => onChangeMasterVol(Number(e.target.value) / 100)}
                      className="w-full accent-[#58B8B3]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        {/* Subtle Bottom Fade Mask so scrolled tracks never appear harshly sliced by the footer */}
        <div
          aria-hidden="true"
          className="pointer-events-none sticky bottom-0 left-0 right-0 h-5 bg-gradient-to-t from-[#25262B] to-transparent"
        />
      </div>
    </div>
  );
};
