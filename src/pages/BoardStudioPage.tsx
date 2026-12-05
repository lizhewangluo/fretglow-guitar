import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Camera,
  Sparkles,
  Share2,
  Check,
  X,
  Loader2,
  Clock,
  Eye,
  BookOpen,
  Music2,
  Wand2,
  MapPin,
  ListChecks,
  Play,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { compressPhotoForOcr, PUBLIC_WEB_BASE } from '../services/apiBase';
import {
  extractProblemsFromPhoto,
  fetchRecentBoardLessons,
  fetchSharedBoardLesson,
  generateBoardLesson,
  type ExtractedProblemItem,
} from '../services/boardLessonApi';
import { DEMO_BOARD_LESSONS } from '../data/boardLessonDemos';
import { BoardLessonPlayer } from '../components/BoardLessonPlayer';
import { IosSegmentedControl, IosSquircleIcon } from '../components/IosPrimitives';
import type { BoardLesson, BoardLessonSummary, BoardMode, BoardStyle } from '../types/boardLesson';

export const BoardStudioPage: React.FC = () => {
  const { id: routeLessonId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user, storeSettings, setStoreModalOpen } = useApp();

  const [mode, setMode] = useState<BoardMode>('guitar');
  const [preferredStyle, setPreferredStyle] = useState<BoardStyle>('chalk');
  const [promptText, setPromptText] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [photoSizeKB, setPhotoSizeKB] = useState<number>(0);
  const [generating, setGenerating] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedList, setExtractedList] = useState<ExtractedProblemItem[]>([]);
  const [batchLessons, setBatchLessons] = useState<Record<number, { lesson: BoardLesson; shareUrl: string; id?: string }>>({});
  const [activeGeneratingIdx, setActiveGeneratingIdx] = useState<number | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeLesson, setActiveLesson] = useState<BoardLesson>(DEMO_BOARD_LESSONS[0]);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [recentItems, setRecentItems] = useState<BoardLessonSummary[]>([]);
  const [loadingShared, setLoadingShared] = useState(false);
  const [storeQrUrl, setStoreQrUrl] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);

  // Load shared lesson if opened via /lesson/:id
  useEffect(() => {
    if (!routeLessonId) return;
    let alive = true;
    setLoadingShared(true);
    setErrorMsg(null);
    void fetchSharedBoardLesson(routeLessonId).then((res) => {
      if (!alive) return;
      setLoadingShared(false);
      if (res.ok && res.lesson) {
        setActiveLesson(res.lesson);
        setMode(res.lesson.mode);
        setPreferredStyle(res.lesson.recommendedStyle);
        setShareUrl(res.shareUrl || `${PUBLIC_WEB_BASE}/lesson/${routeLessonId}`);
      } else {
        setErrorMsg(res.error || '未找到该分享微课，已为你加载示范课程');
      }
    });
    return () => {
      alive = false;
    };
  }, [routeLessonId]);

  // Load recent cloud-generated lessons
  useEffect(() => {
    let alive = true;
    void fetchRecentBoardLessons().then((items) => {
      if (alive) setRecentItems(items);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Build store promo QR code for shared lesson cards
  useEffect(() => {
    if (storeSettings.qr_image_data_url) {
      setStoreQrUrl(storeSettings.qr_image_data_url);
      return;
    }
    let alive = true;
    void QRCode.toDataURL(storeSettings.qr_target_url || PUBLIC_WEB_BASE, {
      width: 180,
      margin: 1,
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((u) => {
        if (alive) setStoreQrUrl(u);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      alive = false;
    };
  }, [storeSettings]);

  const filteredDemos = useMemo(
    () => DEMO_BOARD_LESSONS.filter((d) => d.mode === mode),
    [mode]
  );

  const handleModeChange = (next: BoardMode) => {
    setMode(next);
    setPreferredStyle(next === 'guitar' ? 'chalk' : 'notebook');
    const firstDemo = DEMO_BOARD_LESSONS.find((d) => d.mode === next);
    if (firstDemo && !routeLessonId) {
      setActiveLesson(firstDemo);
      setShareUrl('');
    }
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setExtractedList([]);
    setBatchLessons({});
    try {
      const compressed = await compressPhotoForOcr(file, 1080, 0.72, 180_000);
      setPhotoPreview(compressed.dataUrl);
      setPhotoMime(compressed.mimeType);
      setPhotoSizeKB(compressed.sizeKB);
    } catch {
      setErrorMsg('读取照片失败，请重新拍照或选择图片');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExtractWorksheet = async () => {
    if (!photoPreview || extracting || generating) return;
    setExtracting(true);
    setErrorMsg(null);
    const res = await extractProblemsFromPhoto({
      mode,
      imageBase64: photoPreview,
      mimeType: photoMime,
      hintText: promptText.trim() || undefined,
    });
    setExtracting(false);
    if (res.ok && res.questions && res.questions.length > 0) {
      setExtractedList(res.questions);
      setBatchLessons({});
    } else {
      setErrorMsg(res.error || '整页拆题失败，请重试');
    }
  };

  const handleGenerateOneExtracted = async (item: ExtractedProblemItem): Promise<boolean> => {
    const cached = batchLessons[item.index];
    if (cached) {
      setActiveLesson(cached.lesson);
      setShareUrl(cached.shareUrl);
      window.setTimeout(() => playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return true;
    }
    setActiveGeneratingIdx(item.index);
    setErrorMsg(null);
    const res = await generateBoardLesson({
      mode,
      promptText: `【${item.label} · ${item.subject}】${item.text}`,
      imageBase64: item.hasFigure && photoPreview ? photoPreview : undefined,
      mimeType: item.hasFigure ? photoMime : undefined,
      preferredStyle,
      creatorName: user.loggedIn ? user.displayName : '佳茵琴友',
    });
    setActiveGeneratingIdx(null);
    if (res.ok && res.lesson) {
      const url = res.shareUrl || (res.id ? `${PUBLIC_WEB_BASE}/lesson/${res.id}` : '');
      setBatchLessons((prev) => ({ ...prev, [item.index]: { lesson: res.lesson!, shareUrl: url, id: res.id } }));
      setActiveLesson(res.lesson);
      setShareUrl(url);
      void fetchRecentBoardLessons().then(setRecentItems);
      window.setTimeout(() => playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      return true;
    }
    setErrorMsg(res.error || `${item.label} 生成失败，请重试`);
    return false;
  };

  const handleGenerateAllExtracted = async () => {
    if (batchRunning || extractedList.length === 0) return;
    setBatchRunning(true);
    for (const item of extractedList) {
      if (batchLessons[item.index]) continue;
      await handleGenerateOneExtracted(item);
    }
    setBatchRunning(false);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    if (!promptText.trim() && !photoPreview) {
      setErrorMsg(mode === 'guitar' ? '请拍照上传曲谱/乐理题，或输入你想听懂的吉他问题' : '请拍一张作业题目照片，或直接输入题干文字');
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    const res = await generateBoardLesson({
      mode,
      promptText: promptText.trim(),
      imageBase64: photoPreview || undefined,
      mimeType: photoMime,
      preferredStyle,
      creatorName: user.loggedIn ? user.displayName : '佳茵琴友',
    });
    setGenerating(false);

    if (res.ok && res.lesson) {
      setActiveLesson(res.lesson);
      const url = res.shareUrl || (res.id ? `${PUBLIC_WEB_BASE}/lesson/${res.id}` : '');
      setShareUrl(url);
      if (res.id) {
        navigate(`/lesson/${res.id}`, { replace: true });
      }
      void fetchRecentBoardLessons().then(setRecentItems);
      window.setTimeout(() => {
        playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      setErrorMsg(res.error || '生成失败，请重试');
    }
  };

  const handleCopyShare = async () => {
    const target = shareUrl || `${PUBLIC_WEB_BASE}/studio`;
    const copyPayload = `【${activeLesson.subject}动态板书讲解】${activeLesson.title}\n点开即看带语音黑板动画：${target}\n（佳茵乐器 · 指板光出品）`;
    try {
      await navigator.clipboard.writeText(copyPayload);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = copyPayload;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2400);
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto pb-10">
      {/* Studio Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <IosSquircleIcon bg="linear-gradient(135deg, #FA2D48 0%, #5856D6 100%)" size="sm">
              <Wand2 className="w-4 h-4" />
            </IosSquircleIcon>
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
              AI 动态板书讲题室
            </h1>
          </div>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            拍照或输入题目，15 秒生成「粉笔黑板 / 小学方格本」声画同步讲解视频，支持一键发微信给孩子看
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <IosSegmentedControl
        value={mode}
        onChange={handleModeChange}
        options={[
          { value: 'guitar', label: '🎸 吉他乐理 / 识谱' },
          { value: 'stem', label: '📐 数理化作业讲题' },
        ]}
      />

      {/* Capture / Prompt Card */}
      <form onSubmit={(e) => void handleGenerate(e)} className="ios-group p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-[var(--text-primary)]">
            {mode === 'guitar' ? '拍六线谱 / 和弦图，或提问乐理难点' : '拍一道小学 / 初中 / 高中数理化题目'}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickPhoto(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold inline-flex items-center gap-1.5 active:opacity-70 shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            {photoPreview ? '重拍 / 换图' : '拍照 / 选图'}
          </button>
        </div>

        {photoPreview && (
          <div className="space-y-2">
            <div className="relative rounded-[12px] overflow-hidden border border-[var(--border-subtle)] bg-black/5">
              <img src={photoPreview} alt="待讲解题目照片" className="w-full max-h-52 object-contain" />
              <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10.5px] font-mono">
                已极速压缩至 {photoSizeKB} KB
              </span>
              <button
                type="button"
                onClick={() => {
                  setPhotoPreview(null);
                  setPhotoSizeKB(0);
                  setExtractedList([]);
                  setBatchLessons({});
                }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white inline-flex items-center justify-center"
                aria-label="移除照片"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--bg-muted)] px-3 py-2">
              <span className="text-[11.5px] text-[var(--text-secondary)]">
                拍了一整页多道题？先 4 秒拆出全部题目，再点哪道讲哪道！
              </span>
              <button
                type="button"
                onClick={() => void handleExtractWorksheet()}
                disabled={extracting || generating}
                className="h-8 px-3 rounded-full bg-[#007AFF] text-white text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 active:opacity-80 disabled:opacity-60"
              >
                {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ListChecks className="w-3.5 h-3.5" />}
                {extracting ? '正在拆题…' : '整页拆多题'}
              </button>
            </div>
          </div>
        )}

        {/* Extracted Multi-Problem Playlist */}
        {extractedList.length > 0 && (
          <div className="rounded-[12px] border border-[#007AFF]/30 bg-[#007AFF]/5 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-[#007AFF]">
                本页已识别 {extractedList.length} 道题（点击任意一题 7 秒出板书讲解）
              </span>
              <button
                type="button"
                onClick={() => void handleGenerateAllExtracted()}
                disabled={batchRunning || activeGeneratingIdx !== null}
                className="h-7 px-2.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-55 shrink-0"
              >
                {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                {batchRunning ? '依次生成中…' : '一键全部生成'}
              </button>
            </div>
            <div className="space-y-1.5">
              {extractedList.map((item) => {
                const done = Boolean(batchLessons[item.index]);
                const busy = activeGeneratingIdx === item.index;
                return (
                  <div
                    key={item.index}
                    className="rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
                        {item.label} · {item.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-snug mt-0.5">
                        {item.text}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateOneExtracted(item)}
                      disabled={busy || (activeGeneratingIdx !== null && !done)}
                      className={`h-8 px-3 rounded-full text-[11.5px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                        done
                          ? 'bg-[#34C759]/15 text-[#34C759]'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      } disabled:opacity-50`}
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      {busy ? '生成中…' : done ? '✓ 点看视频' : '讲这道'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <textarea
          rows={3}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder={
            mode === 'guitar'
              ? '例：为什么 C 调的歌夹变调夹 2 品就变成 D 调？或者拍一张谱子让我拆解指法与节奏…'
              : '例：鸡兔同笼共 35 个头、94 只脚，求鸡兔各几只？或直接点右上角「拍照/选图」拍作业本…'
          }
          className="w-full p-3 ios-search-field text-[14px] leading-relaxed resize-none"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11.5px] text-[var(--text-muted)]">板书风格：</span>
            {(
              [
                ['chalk', '黑板'],
                ['notebook', '方格本'],
                ['whiteboard', '白板'],
                ['lab', '实验室'],
              ] as [BoardStyle, string][]
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                onClick={() => setPreferredStyle(st)}
                className={`px-2.5 h-7 rounded-full text-[11.5px] font-semibold ${
                  preferredStyle === st
                    ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={generating}
            className="h-10 px-5 rounded-[12px] bg-[var(--accent)] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 active:opacity-80 disabled:opacity-60 ml-auto"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'AI 验算并绘制板书中…' : '生成动态板书讲解'}
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-[10px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 px-3 py-2 text-[12.5px] font-medium text-[#FF3B30]">
            {errorMsg}
          </div>
        )}

        {/* Instant 1-Tap Demo Chips */}
        <div className="pt-1 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            0 秒试看示范微课（点一下立即播放）：
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredDemos.map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => {
                  setActiveLesson(demo);
                  setPreferredStyle(demo.recommendedStyle);
                  setShareUrl('');
                  if (routeLessonId) navigate('/studio', { replace: true });
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-all ${
                  activeLesson.id === demo.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/40'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {demo.mode === 'guitar' ? '🎸 ' : '📐 '}
                {demo.title}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Main Dynamic Board Video Player */}
      <div ref={playerRef} className="space-y-3">
        {loadingShared ? (
          <div className="ios-group p-8 text-center text-[13px] text-[var(--text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            正在从云端加载分享微课…
          </div>
        ) : (
          <BoardLessonPlayer lesson={activeLesson} initialStyle={preferredStyle} />
        )}

        {/* Share & Store Lead-Gen Strip */}
        <section className="ios-group p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {storeQrUrl && (
              <img
                src={storeQrUrl}
                alt="佳茵乐器二维码"
                className="w-14 h-14 rounded-[10px] border border-[var(--border-subtle)] bg-white p-1 shrink-0"
              />
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                {storeSettings.store_region || '河北省邢台市临城县 · 佳茵乐器'} · 公益助学
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                {shareUrl
                  ? '本节讲解已存至云端短链，转发微信给孩子或家长群打开即播'
                  : '拍照生成新题目后自动生成专属云端分享短链，支持转发微信复习'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShare()}
              className="h-9 px-3.5 rounded-full bg-[var(--accent)] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 active:opacity-80"
            >
              {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedShare ? '已复制分享文案' : '转发给孩子 / 家长'}
            </button>
            <button
              type="button"
              onClick={() => setStoreModalOpen(true)}
              className="h-9 px-3 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] text-[12px] font-semibold inline-flex items-center gap-1 active:opacity-75"
            >
              <MapPin className="w-3.5 h-3.5 text-[#34C759]" />
              门店验琴
            </button>
          </div>
        </section>
      </div>

      {/* Recent Cloud D1 Lessons */}
      {recentItems.length > 0 && (
        <div className="space-y-2">
          <div className="ios-section-header">云端最近生成的动态讲解（点击即看）</div>
          <section className="ios-group divide-y divide-[var(--ios-separator)] overflow-hidden">
            {recentItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/lesson/${item.id}`)}
                className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 active:bg-[var(--bg-muted)]/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IosSquircleIcon bg={item.mode === 'guitar' ? '#FA2D48' : '#007AFF'} size="sm">
                    {item.mode === 'guitar' ? <Music2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                  </IosSquircleIcon>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)] flex items-center gap-2">
                      <span>{item.subject}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Eye className="w-3 h-3" /> {item.views}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="w-3 h-3" /> {item.created_at.slice(5, 16).replace('T', ' ')}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-[12px] font-semibold text-[var(--accent)] shrink-0">回看</span>
              </button>
            ))}
          </section>
        </div>
      )}
    </div>
  );
};

export default BoardStudioPage;
