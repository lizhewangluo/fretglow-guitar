import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Camera, FileAudio, AudioWaveform } from 'lucide-react';
import { useApp } from '../services/appState';
import { requestGuestAuth } from '../services/guestTrial';
import { extractChordsFromMidiBuffer } from '../utils/midiParser';
import { compressPhotoForOcr, getApiBase } from '../services/apiBase';
import { IosSegmentedControl, IosSheetGrabber } from './IosPrimitives';
import { degreeTokenToChord } from '../utils/musicDegree';

const CHORD_REGEX = /\b([A-G][#b]?(?:maj7|m7b5|m7|dim7|dim|aug|sus2|sus4|add9|m|7|6|9|5)?(?:\/[A-G][#b]?)?)\b/g;
const BRACKET_CHORDPRO_REGEX = /\[([^\]]+)\]([^[\r\n]*)/g;
const DEGREE_TOKEN_REGEX = /(?:^|[\s|｜,，])([#b]?[1-7](?:maj7|m7b5|ø7|m7|dim7|dim|aug|sus2|sus4|add9|m|7|6|9|5)?(?:\/[#b]?[1-7])?)(?=$|[\s|｜,，])/g;

function extractChordsFromText(text: string): string[] {
  const matches = text.match(CHORD_REGEX) ?? [];
  return matches.slice(0, 128);
}

/** Parse chords + optional bar-aligned lyrics from ChordPro `[C]歌词` / `[1]歌词`, degree chart, or chord chart */
function parseScoreInput(text: string, songKey: string): { chords: string[]; lyrics: string[] } {
  // 1) ChordPro bracket notation: `[C]长亭外 [Fmaj7]古道边` or `[1]长亭外 [4]古道边`
  const bracketMatches = Array.from(text.matchAll(BRACKET_CHORDPRO_REGEX));
  if (bracketMatches.length > 0) {
    const chords: string[] = [];
    const lyrics: string[] = [];
    for (const m of bracketMatches) {
      const token = m[1].trim();
      const lyr = (m[2] ?? '').trim();
      const fromDeg = degreeTokenToChord(token, songKey);
      const chordHit = fromDeg || token.match(CHORD_REGEX)?.[0];
      if (chordHit) {
        chords.push(chordHit);
        lyrics.push(lyr);
      }
      if (chords.length >= 128) break;
    }
    if (chords.length > 0) return { chords, lyrics };
  }

  // 2) Standard letter chord tokens
  const letterChords = extractChordsFromText(text);
  if (letterChords.length > 0) {
    return { chords: letterChords, lyrics: [] };
  }

  // 3) Plain Arabic degree sequence: `1 5/7 6m 3m 4 1 2m7 57`
  const degChords: string[] = [];
  for (const m of text.matchAll(DEGREE_TOKEN_REGEX)) {
    const conv = degreeTokenToChord(m[1], songKey);
    if (conv) degChords.push(conv);
    if (degChords.length >= 128) break;
  }
  return { chords: degChords, lyrics: [] };
}

export const ScoreUploadModal: React.FC = () => {
  const navigate = useNavigate();
  const { t, user, uploadOpen, setUploadOpen, addCustomSong } = useApp();

  const [mode, setMode] = useState<'text' | 'file' | 'photo'>('text');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [songKey, setSongKey] = useState('C');
  const [bpmText, setBpmText] = useState('84');
  const [rawText, setRawText] = useState('[1]长亭外，古道边，  [4maj7]芳草碧连天\n[1]晚风拂柳笛声残，  [57]夕阳山外山');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [fileStatus, setFileStatus] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  // Revoke object URL on replacement or unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  useEffect(() => {
    if (!uploadOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !parsing) setUploadOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [uploadOpen, parsing, setUploadOpen]);

  if (!uploadOpen) return null;

  const parsedScore = parseScoreInput(rawText, songKey);
  const parsedChords = parsedScore.chords;
  const parsedLyrics = parsedScore.lyrics;

  const handleScoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
    const lower = file.name.toLowerCase();
    setParsing(true);
    setFileStatus(null);
    try {
      if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
        const buf = await file.arrayBuffer();
        const res = extractChordsFromMidiBuffer(buf);
        setRawText(res.chords.join('  '));
        setBpmText(String(res.bpm));
        setSongKey(res.estimatedKey);
        setFileStatus(
          t(
            `MIDI 解析完成：识别 ${res.chords.length} 小节 · ${res.bpm} BPM`,
            `MIDI parsed: ${res.chords.length} bars · ${res.bpm} BPM`
          )
        );
      } else {
        const txt = await file.text();
        const chords = extractChordsFromText(txt);
        if (chords.length > 0) {
          setRawText(chords.join('  '));
          setFileStatus(
            t(`文本解析完成：提取 ${chords.length} 个和弦`, `Extracted ${chords.length} chords`)
          );
        } else {
          setFileStatus(
            t('未在文件中发现标准和弦记号，可在下方手动微调', 'No chords detected — edit below manually')
          );
        }
      }
    } catch (err) {
      setFileStatus(err instanceof Error ? err.message : t('文件解析失败', 'Failed to parse file'));
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user.loggedIn) {
      requestGuestAuth('10 秒免费 QQ 邮箱注册后，即可使用 AI 拍照识谱并生成发光指板跟弹。');
      e.target.value = '';
      return;
    }
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
    const inferredTitle = file.name.replace(/\.[^.]+$/, '');
    if (!title) setTitle(inferredTitle);

    setParsing(true);
    setFileStatus(null);
    try {
      const { dataUrl, mimeType } = await compressPhotoForOcr(file);
      const apiBase = getApiBase();
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 28_000) : null;
      const authTok = (() => {
        try {
          return (localStorage.getItem('jiayin_unified_token_v1') || '').trim();
        } catch {
          return '';
        }
      })();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authTok) headers.Authorization = `Bearer ${authTok}`;
      const res = await fetch(`${apiBase}/api/ocr-score`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          hintTitle: inferredTitle,
        }),
        signal: controller?.signal,
      }).finally(() => {
        if (timer !== null) window.clearTimeout(timer);
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          ok?: boolean;
          result?: { title?: string; artist?: string; key?: string; bpm?: number; chords?: string[] };
        };
        if (payload.ok && payload.result && Array.isArray(payload.result.chords) && payload.result.chords.length > 0) {
          if (payload.result.title) setTitle(payload.result.title);
          if (payload.result.artist) setArtist(payload.result.artist);
          if (payload.result.key) setSongKey(payload.result.key);
          if (payload.result.bpm) setBpmText(String(payload.result.bpm));
          setRawText(payload.result.chords.join('  '));
          setFileStatus(
            t(
              `AI 识谱完成：已识别 ${payload.result.chords.length} 小节`,
              `Vision OCR extracted ${payload.result.chords.length} bars`
            )
          );
          setParsing(false);
          e.target.value = '';
          return;
        }
      }
      setFileStatus(
        t(
          '暂未识别出清晰和弦，请拉近重拍或在下方直接编辑和弦',
          'Could not extract chords clearly — retake photo or edit manually below'
        )
      );
    } catch {
      setFileStatus(
        t('云端识谱请求超时或网络较慢，请重试或直接粘贴和弦', 'Cloud OCR timed out — retry or paste chords below')
      );
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsing) return;
    const numericBpm = Number(bpmText);
    const safeBpm = Number.isFinite(numericBpm) ? Math.max(45, Math.min(180, Math.round(numericBpm))) : 84;
    const chords = parsedChords.length > 0 ? parsedChords : ['C', 'G', 'Am', 'Fmaj7'];
    const created = addCustomSong({
      title: title.trim() || t('我的自定义吉他谱', 'My Custom Song'),
      artist: artist.trim() || t('自建曲谱', 'Uploaded Chart'),
      key: songKey,
      bpm: safeBpm,
      timeSig: '4/4',
      chords,
      lyrics: parsedLyrics.some((l) => l.length > 0) ? parsedLyrics : undefined,
    });
    setUploadOpen(false);
    navigate(`/practice/${created.id}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="score-upload-title"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={() => {
        if (!parsing) setUploadOpen(false);
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-[24px] sm:rounded-[20px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
      >
        <IosSheetGrabber />
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={parsing}
            onClick={() => setUploadOpen(false)}
            className="text-[14.5px] font-medium text-[var(--accent)] active:opacity-50 disabled:opacity-40"
          >
            {t('取消', 'Cancel')}
          </button>
          <h2 id="score-upload-title" className="text-[16.5px] font-semibold text-[var(--text-primary)]">
            {t('导入与拍谱', 'Import Chart')}
          </h2>
          <span className="w-10" />
        </div>

        <IosSegmentedControl
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'text', label: t('和弦文本', 'Text') },
            { value: 'file', label: t('MIDI / 文件', 'MIDI / Txt') },
            { value: 'photo', label: t('AI 拍谱', 'Photo OCR') },
          ]}
        />

        <button
          type="button"
          onClick={() => {
            setUploadOpen(false);
            navigate('/tools/transcribe');
          }}
          className="w-full px-3.5 py-2.5 rounded-[14px] text-left text-white flex items-center gap-3 active:scale-[0.99] transition"
          style={{
            background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 58%, #EC4899 100%)',
          }}
        >
          <span className="w-8 h-8 rounded-[10px] bg-white/20 inline-flex items-center justify-center shrink-0">
            <AudioWaveform className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold">
              {t('有 MP3 歌曲或视频？打开智能扒谱工作台 →', 'Have MP3/Audio? Open Guitar Transcriber →')}
            </div>
            <div className="text-[11px] text-white/85 truncate">
              {t('自动识和弦与六线谱 · 0.5× 变速不变调 · 免费离线', 'Auto Chords & 6-Line TAB · 0.5× pitch-locked')}
            </div>
          </div>
        </button>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('曲名（如：我的晴天）', 'Song title')}
              className="min-w-0 h-10 px-3.5 ios-search-field text-[14px]"
            />
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder={t('艺人/备注（选填）', 'Artist (optional)')}
              className="min-w-0 h-10 px-3.5 ios-search-field text-[14px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
            <label className="flex items-center justify-between px-3 h-10 rounded-[10px] bg-[var(--bg-soft)] font-semibold">
              <span className="text-[var(--text-secondary)]">{t('调性', 'Key')}</span>
              <select
                value={songKey}
                onChange={(e) => setSongKey(e.target.value)}
                className="bg-transparent text-[var(--accent)] font-bold font-readout focus:outline-none"
              >
                {['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em'].map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between px-3 h-10 rounded-[10px] bg-[var(--bg-soft)] font-semibold">
              <span className="text-[var(--text-secondary)]">BPM</span>
              <input
                type="number"
                inputMode="numeric"
                min={45}
                max={180}
                value={bpmText}
                onChange={(e) => setBpmText(e.target.value)}
                onBlur={() => {
                  const n = Number(bpmText);
                  setBpmText(String(Number.isFinite(n) && n > 0 ? Math.max(45, Math.min(180, Math.round(n))) : 84));
                }}
                className="w-16 text-right bg-transparent text-[var(--accent)] font-bold font-readout focus:outline-none"
              />
            </label>
          </div>

          {mode === 'file' && (
            <label className="block p-5 rounded-[14px] border border-dashed border-[var(--border-subtle)] hover:border-[var(--accent)] text-center cursor-pointer space-y-2 bg-[var(--bg-soft)]/50 transition">
              <input
                type="file"
                accept=".mid,.midi,.txt,.cho,.chopro,.crd"
                onChange={(e) => void handleScoreFileChange(e)}
                className="hidden"
              />
              <FileAudio className="w-7 h-7 text-[var(--accent)] mx-auto" />
              <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                {t('点击选择标准 .mid / .midi / ChordPro (.cho) / .txt 文件', 'Choose .mid / .midi / .cho / .txt file')}
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)]">
                {t('纯本地零上传解析，自动推断每小节和弦与 BPM', '100% client-side MIDI & ChordPro parser')}
              </div>
              {fileStatus && <div className="text-[12px] font-semibold text-[var(--color-ok)] pt-1">{fileStatus}</div>}
            </label>
          )}

          {mode === 'photo' && (
            <div className="p-4 rounded-[14px] border border-dashed border-[var(--border-subtle)] text-center space-y-3 bg-[var(--bg-soft)]/40">
              {photoPreview ? (
                <div className="space-y-1.5">
                  <img src={photoPreview} alt="谱图预览" className="max-h-36 mx-auto rounded-[10px] object-contain" />
                  {fileStatus && <div className="text-[11.5px] font-semibold text-[var(--color-warn)]">{fileStatus}</div>}
                </div>
              ) : (
                <Camera className="w-7 h-7 text-[var(--accent)] mx-auto" />
              )}
              <div className="flex items-center justify-center gap-2">
                <label className="h-9 px-3.5 rounded-[10px] bg-[var(--accent)] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:opacity-80">
                  <Camera className="w-3.5 h-3.5" /> {t('拍照识谱', 'Camera')}
                  <input type="file" accept="image/*" capture="environment" onChange={(e) => void handlePhotoChange(e)} className="hidden" />
                </label>
                <label className="h-9 px-3.5 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:opacity-80">
                  {t('从相册选图', 'Library')}
                  <input type="file" accept="image/*" onChange={(e) => void handlePhotoChange(e)} className="hidden" />
                </label>
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)]">
                {t('拍摄纸质谱或导入谱图，AI 自动提取和弦进行', 'Capture or import a guitar chart for AI chord extraction')}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--text-secondary)]">
              <span>{t('级数 / 和弦 + 歌词（支持 [1]歌词 或 [C]歌词 或纯级数）', 'Degrees / Chords + Lyrics ([1] or [C])')}</span>
              <span className="text-[var(--color-ok)] font-readout">
                {parsing ? t('解析中…', 'Parsing…') : t(`已识别 ${parsedChords.length} 小节`, `${parsedChords.length} bars`)}
              </span>
            </div>
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full p-3 ios-search-field font-readout text-[13px]"
            />
            {parsedChords.length > 0 && (
              <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1.5 pt-1">
                {parsedChords.map((c, idx) => (
                  <span
                    key={`${c}-${idx}`}
                    className="px-2 py-0.5 rounded-[7px] bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-bold font-readout"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={parsing}
            className="w-full h-11 rounded-full bg-[var(--accent)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] disabled:opacity-50 transition"
          >
            <Play className="w-4 h-4 fill-current" />
            {parsing ? t('正在解析曲谱…', 'Parsing Chart…') : t('生成可跟弹曲谱并开始', 'Create & Play Along')}
          </button>
        </form>
      </div>
    </div>
  );
};
