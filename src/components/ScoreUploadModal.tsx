import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Upload, Sparkles, Camera, FileText, FileAudio } from 'lucide-react';
import { useApp } from '../services/appState';
import { extractChordsFromMidiBuffer } from '../utils/midiParser';

const CHORD_REGEX = /\b([A-G][#b]?(?:maj7|m7b5|m7|dim7|dim|aug|sus2|sus4|add9|m|7|6|9|5)?(?:\/[A-G][#b]?)?)\b/g;

function extractChordsFromText(text: string): string[] {
  const matches = text.match(CHORD_REGEX) ?? [];
  return matches.slice(0, 32);
}

export const ScoreUploadModal: React.FC = () => {
  const navigate = useNavigate();
  const { t, uploadOpen, setUploadOpen, addCustomSong } = useApp();

  const [mode, setMode] = useState<'text' | 'file' | 'photo'>('text');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [songKey, setSongKey] = useState('C');
  const [bpm, setBpm] = useState(84);
  const [rawText, setRawText] = useState('C  G/B  Am  Em\nFmaj7  C  Dm7  G7');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [fileStatus, setFileStatus] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  if (!uploadOpen) return null;

  const parsedChords = extractChordsFromText(rawText);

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
        setBpm(res.bpm);
        setSongKey(res.estimatedKey);
        setFileStatus(t(`✅ MIDI 解析成功！自动识别 ${res.chords.length} 小节 · ${res.bpm} BPM`, `✅ MIDI parsed: ${res.chords.length} bars · ${res.bpm} BPM`));
      } else {
        const txt = await file.text();
        const chords = extractChordsFromText(txt);
        if (chords.length > 0) {
          setRawText(chords.join('  '));
          setFileStatus(t(`✅ 文本/ChordPro 解析成功！提取 ${chords.length} 个和弦`, `✅ Extracted ${chords.length} chords from file`));
        } else {
          setFileStatus(t('未在文件中发现标准和弦记号，可在下方手动微调', 'No chords detected — edit below manually'));
        }
      }
    } catch (err) {
      setFileStatus(err instanceof Error ? err.message : t('文件解析失败', 'Failed to parse file'));
    } finally {
      setParsing(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
    const inferredTitle = file.name.replace(/\.[^.]+$/, '');
    if (!title) setTitle(inferredTitle);

    setParsing(true);
    setFileStatus(null);
    try {
      // Read uploaded sheet photo as base64 and send to real /api/ocr-score (Gemini 3.8 Flash Vision)
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
      });
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
      const res = await fetch(`${apiBase}/api/ocr-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
          hintTitle: inferredTitle,
        }),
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
          if (payload.result.bpm) setBpm(payload.result.bpm);
          setRawText(payload.result.chords.join('  '));
          setFileStatus(t(`✅ AI 视觉识谱完成！已识别 ${payload.result.chords.length} 小节`, `✅ Gemini Vision OCR extracted ${payload.result.chords.length} bars!`));
          setParsing(false);
          return;
        }
      }
      // Graceful offline / local-preview fallback
      setFileStatus(t('当前为离线/本地预览模式，已填充示例进行，部署至 Cloudflare Pages 并配置 GEMINI_API_KEY 后自动启用真 AI 视觉识谱', 'Offline preview mode — deploy to Cloudflare Pages with GEMINI_API_KEY to activate live Vision OCR'));
      setRawText('C  G/B  Am  Em  Fmaj7  C  Dm7  G7');
    } catch {
      setFileStatus(t('本地预览未连接云端识谱接口，可在下方直接修改或粘贴和弦', 'Cloud OCR endpoint offline — edit chords manually below'));
      setRawText('C  G/B  Am  Em  Fmaj7  C  Dm7  G7');
    } finally {
      setParsing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chords = parsedChords.length > 0 ? parsedChords : ['C', 'G', 'Am', 'Fmaj7'];
    const created = addCustomSong({
      title: title.trim() || t('我的自定义吉他谱', 'My Custom Song'),
      artist: artist.trim() || t('自建曲谱', 'Uploaded Chart'),
      key: songKey,
      bpm,
      timeSig: '4/4',
      chords,
    });
    setUploadOpen(false);
    navigate(`/practice/${created.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={() => setUploadOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 sm:p-6 safe-bottom space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              {t('导入 / 拍谱 · 秒变可跟弹曲谱', 'Import Score / MIDI / Photo')}
            </h2>
          </div>
          <button onClick={() => setUploadOpen(false)} className="p-2 rounded-full bg-[var(--bg-soft)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Import Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--bg-soft)] text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`py-2 rounded-xl flex items-center justify-center gap-1 ${mode === 'text' ? 'bg-[var(--bg-card)] text-[var(--accent)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
          >
            <FileText className="w-3.5 h-3.5" />
            {t('和弦文本', 'Text')}
          </button>
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`py-2 rounded-xl flex items-center justify-center gap-1 ${mode === 'file' ? 'bg-[var(--bg-card)] text-cyan-600 shadow-xs' : 'text-[var(--text-secondary)]'}`}
          >
            <FileAudio className="w-3.5 h-3.5" />
            {t('MIDI/谱文件', 'MIDI/Txt')}
          </button>
          <button
            type="button"
            onClick={() => setMode('photo')}
            className={`py-2 rounded-xl flex items-center justify-center gap-1 ${mode === 'photo' ? 'bg-[var(--bg-card)] text-amber-600 shadow-xs' : 'text-[var(--text-secondary)]'}`}
          >
            <Camera className="w-3.5 h-3.5" />
            {t('拍谱 OCR', 'Photo')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('曲名（如：我的晴天）', 'Song title')}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-soft)] text-xs sm:text-sm font-semibold text-[var(--text-primary)]"
            />
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder={t('艺人/备注（选填）', 'Artist (optional)')}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-soft)] text-xs sm:text-sm font-semibold text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-soft)] font-bold">
              <span>{t('调性', 'Key')}</span>
              <select value={songKey} onChange={(e) => setSongKey(e.target.value)} className="bg-transparent text-[var(--accent)] font-extrabold">
                {['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em'].map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-soft)] font-bold">
              <span>BPM</span>
              <input
                type="number"
                min={45}
                max={180}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value) || 80)}
                className="w-16 text-right bg-transparent text-[var(--accent)] font-extrabold"
              />
            </label>
          </div>

          {mode === 'file' && (
            <label className="block p-5 rounded-2xl border-2 border-dashed border-cyan-500/35 hover:border-cyan-500 text-center cursor-pointer space-y-2 bg-cyan-500/5">
              <input
                type="file"
                accept=".mid,.midi,.txt,.cho,.chopro,.crd"
                onChange={(e) => void handleScoreFileChange(e)}
                className="hidden"
              />
              <FileAudio className="w-7 h-7 text-cyan-600 dark:text-cyan-400 mx-auto" />
              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                {t('点击选择标准 .mid / .midi / ChordPro (.cho) / .txt 曲谱文件', 'Choose .mid / .midi / .cho / .txt file')}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t('纯本地零上传解析，自动推断每小节和弦与 BPM！', '100% offline client-side MIDI & ChordPro parser!')}
              </div>
              {fileStatus && <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 pt-1">{fileStatus}</div>}
            </label>
          )}

          {mode === 'photo' && (
            <label className="block p-5 rounded-2xl border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--accent)] text-center cursor-pointer space-y-2">
              <input type="file" accept="image/*" onChange={(e) => void handlePhotoChange(e)} className="hidden" />
              {photoPreview ? (
                <div className="space-y-1.5">
                  <img src={photoPreview} alt="谱图预览" className="max-h-36 mx-auto rounded-xl object-contain" />
                  {fileStatus && <div className="text-[11px] font-bold text-amber-600 dark:text-amber-300">{fileStatus}</div>}
                </div>
              ) : (
                <>
                  <Camera className="w-7 h-7 text-[var(--accent)] mx-auto" />
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {t('点击拍照或选择手机里的吉他谱图片', 'Tap to choose or photograph a guitar chart')}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t('已预留云端 Gemini 视觉识谱接口，本地可即时校对提取的和弦', 'Cloud Gemini Vision OCR hook ready; review extracted chords below')}
                  </div>
                </>
              )}
            </label>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
              <span>{t('和弦走向（空格或换行分隔，支持带歌词粘贴）', 'Chord Progression (spaces/newlines)')}</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {parsing ? t('解析中…', 'Parsing...') : t(`已识别 ${parsedChords.length} 小节`, `${parsedChords.length} bars detected`)}
              </span>
            </div>
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[var(--bg-soft)] font-mono text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
            {parsedChords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {parsedChords.map((c, idx) => (
                  <span key={`${c}-${idx}`} className="px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-extrabold">
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 hover:opacity-95"
          >
            <Sparkles className="w-4 h-4" />
            {t('生成可跟弹曲谱并立即开始', 'Create Interactive Practice Chart')}
          </button>
        </form>
      </div>
    </div>
  );
};
