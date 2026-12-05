import React, { useEffect, useRef, useState } from 'react';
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
  Clapperboard,
  MapPin,
  ListChecks,
  Play,
  SlidersHorizontal,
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
import { INTERACTIVE_SHOWCASE_THEATERS } from '../data/interactiveTheaters';
import { InteractiveTheaterFrame } from '../components/InteractiveTheaterFrame';
import { IosSquircleIcon } from '../components/IosPrimitives';
import type { BoardLesson, BoardLessonSummary, BoardMode, BoardStyle } from '../types/boardLesson';

const SHOWCASE_SHORT_LABELS: Record<string, string> = {
  'theater-chicken-rabbit': '🐔 鸡兔同笼·抬脚魔法',
  'theater-meeting-cars': '🚗 双车相遇·公路沙盒',
  'theater-geo-altitude': '📐 斜边高·同色公式联动',
  'theater-guitar-anchor': '🎸 C→Am 保留指+真琴声',
};

export const BoardStudioPage: React.FC = () => {
  const { id: routeLessonId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user, storeSettings, setStoreModalOpen } = useApp();

  const [mode, setMode] = useState<BoardMode>('stem');
  const [preferredStyle, setPreferredStyle] = useState<BoardStyle>('lab');
  const [promptText, setPromptText] = useState('');
  const [showOptions, setShowOptions] = useState(false);

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [photoSizeKB, setPhotoSizeKB] = useState<number>(0);

  const [generating, setGenerating] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedList, setExtractedList] = useState<ExtractedProblemItem[]>([]);
  const [batchLessons, setBatchLessons] = useState<
    Record<number, { lesson: BoardLesson; shareUrl: string; id?: string }>
  >({});
  const [activeGeneratingIdx, setActiveGeneratingIdx] = useState<number | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Default immediately to the jaw-dropping 60fps Chicken-Rabbit whistle interactive theater
  const [activeLesson, setActiveLesson] = useState<BoardLesson>(INTERACTIVE_SHOWCASE_THEATERS[0]);
  const [lastAiRequest, setLastAiRequest] = useState<{
    mode: BoardMode;
    promptText?: string;
    imageBase64?: string;
    mimeType?: string;
    preferredStyle?: BoardStyle;
  } | null>(null);

  const [shareUrl, setShareUrl] = useState<string>('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [recentItems, setRecentItems] = useState<BoardLessonSummary[]>([]);
  const [loadingShared, setLoadingShared] = useState(false);
  const [storeQrUrl, setStoreQrUrl] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const theaterRef = useRef<HTMLDivElement | null>(null);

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
        setErrorMsg(res.error || '未找到该分享微剧场，已为你加载示范剧场');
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

  // Build store promo QR code for shared cards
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

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setExtractedList([]);
    setBatchLessons({});
    setShowOptions(true);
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

  const runAiDirector = async (req: {
    mode: BoardMode;
    promptText?: string;
    imageBase64?: string;
    mimeType?: string;
    preferredStyle?: BoardStyle;
  }) => {
    setGenerating(true);
    setErrorMsg(null);
    setLastAiRequest(req);
    const res = await generateBoardLesson({
      ...req,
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
        theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      return true;
    }
    setErrorMsg(res.error || 'AI 动画导演生成失败，请重试');
    return false;
  };

  const handleGenerateOneExtracted = async (item: ExtractedProblemItem): Promise<boolean> => {
    const cached = batchLessons[item.index];
    if (cached) {
      setActiveLesson(cached.lesson);
      setShareUrl(cached.shareUrl);
      window.setTimeout(() => theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return true;
    }
    setActiveGeneratingIdx(item.index);
    setErrorMsg(null);
    const req = {
      mode,
      promptText: `【${item.label} · ${item.subject}】${item.text}`,
      imageBase64: item.hasFigure && photoPreview ? photoPreview : undefined,
      mimeType: item.hasFigure ? photoMime : undefined,
      preferredStyle,
    };
    const res = await generateBoardLesson({
      ...req,
      creatorName: user.loggedIn ? user.displayName : '佳茵琴友',
    });
    setActiveGeneratingIdx(null);
    if (res.ok && res.lesson) {
      const url = res.shareUrl || (res.id ? `${PUBLIC_WEB_BASE}/lesson/${res.id}` : '');
      setLastAiRequest(req);
      setBatchLessons((prev) => ({ ...prev, [item.index]: { lesson: res.lesson!, shareUrl: url, id: res.id } }));
      setActiveLesson(res.lesson);
      setShareUrl(url);
      void fetchRecentBoardLessons().then(setRecentItems);
      window.setTimeout(() => theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      return true;
    }
    setErrorMsg(res.error || `${item.label} 导演失败，请重试`);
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

  const handleSubmitPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    const text = promptText.trim();
    if (!text && !photoPreview) {
      setErrorMsg('请先拍一道题目照片，或直接输入任何数理化 / 吉他问题');
      return;
    }
    // Auto-detect guitar mode if prompt clearly asks about guitar/chords/capo
    const autoMode: BoardMode =
      /吉他|和弦|变调夹|扫弦|指弹|六线谱|品丝|调弦|C调|G调|大横按|F和弦/i.test(text) ? 'guitar' : mode;
    if (autoMode !== mode) setMode(autoMode);

    await runAiDirector({
      mode: autoMode,
      promptText: text,
      imageBase64: photoPreview || undefined,
      mimeType: photoMime,
      preferredStyle,
    });
  };

  const handleCopyShare = async () => {
    const target = shareUrl || `${PUBLIC_WEB_BASE}/studio`;
    const copyPayload = `【${activeLesson.subject} · 60fps 互动动画讲题】${activeLesson.title}\n点开即看会动的物理动画+互动滑块：${target}\n（佳茵乐器 · 指板光出品）`;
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

  const isShowcase = INTERACTIVE_SHOWCASE_THEATERS.some((d) => d.id === activeLesson.id);

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-10">
      {/* Compact Cinema Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <IosSquircleIcon bg="linear-gradient(135deg, #FA2D48 0%, #5856D6 100%)" size="sm">
            <Clapperboard className="w-4 h-4" />
          </IosSquircleIcon>
          <div className="min-w-0">
            <h1 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[var(--text-primary)] truncate">
              AI 互动微剧场讲题室
            </h1>
            <p className="text-[11.5px] text-[var(--text-muted)] truncate">
              让题目真正动起来 · 60fps 物理动画 + 动手滑块 + 中文语音
            </p>
          </div>
        </div>
      </div>

      {/* Sleek Single-Row Quick Capture / Prompt Bar (Hero-Friendly, Zero Visual Clutter) */}
      <form onSubmit={(e) => void handleSubmitPrompt(e)} className="ios-group p-3 space-y-2.5">
        <div className="flex items-center gap-2">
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
            title="拍照或选作业照片"
            className="h-10 px-3 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:opacity-75"
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline">{photoPreview ? '换图' : '拍题'}</span>
          </button>

          <input
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="输入题目或拍题"
            className="flex-1 min-w-0 h-10 px-3 ios-search-field text-[13.5px]"
          />

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            title="学科与舞台配色"
            aria-label="展开学科与风格选项"
            className={`h-10 w-10 rounded-[12px] inline-flex items-center justify-center shrink-0 transition-colors ${
              showOptions ? 'bg-[var(--text-primary)] text-[var(--bg-card)]' : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="submit"
            disabled={generating}
            className="h-10 px-3.5 sm:px-4 rounded-[12px] bg-[var(--accent)] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:opacity-80 disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{generating ? '导演中…' : 'AI 导演'}</span>
          </button>
        </div>

        {/* Collapsible Mode & Stage Style Drawer */}
        {showOptions && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode('stem')}
                className={`px-2.5 h-7 rounded-full text-[11.5px] font-semibold ${
                  mode === 'stem'
                    ? 'bg-[#007AFF] text-white'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                }`}
              >
                📐 数理化作业
              </button>
              <button
                type="button"
                onClick={() => setMode('guitar')}
                className={`px-2.5 h-7 rounded-full text-[11.5px] font-semibold ${
                  mode === 'guitar'
                    ? 'bg-[#FA2D48] text-white'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                }`}
              >
                🎸 吉他乐理
              </button>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[11px] text-[var(--text-muted)] mr-0.5">舞台：</span>
              {(
                [
                  ['lab', '极光蓝'],
                  ['chalk', '黑板'],
                  ['notebook', '方格本'],
                  ['whiteboard', '白板'],
                ] as [BoardStyle, string][]
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPreferredStyle(st)}
                  className={`px-2.5 h-7 rounded-full text-[11px] font-semibold ${
                    preferredStyle === st
                      ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                      : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Photo Preview & Multi-Problem Extraction */}
        {photoPreview && (
          <div className="space-y-2 pt-1">
            <div className="relative rounded-[12px] overflow-hidden border border-[var(--border-subtle)] bg-black/5">
              <img src={photoPreview} alt="待讲解题目照片" className="w-full max-h-48 object-contain" />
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
                拍了一整页多道题？点右侧先拆出全部题目，逐题导演微剧场！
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
          <div className="rounded-[12px] border border-[#007AFF]/30 bg-[#007AFF]/5 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#007AFF]">
                本页已识别 {extractedList.length} 道题（点任意一题定制互动微剧场）
              </span>
              <button
                type="button"
                onClick={() => void handleGenerateAllExtracted()}
                disabled={batchRunning || activeGeneratingIdx !== null}
                className="h-7 px-2.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-55 shrink-0"
              >
                {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                {batchRunning ? '依次导演中…' : '一键全部导演'}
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
                        done ? 'bg-[#34C759]/15 text-[#34C759]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      } disabled:opacity-50`}
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      {busy ? '导演中…' : done ? '✓ 点看剧场' : '导演这题'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-[10px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 px-3 py-2 text-[12px] font-medium text-[#FF3B30]">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Instant 1-Tap 60fps Showcase Strip (Always 1 tap away) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {INTERACTIVE_SHOWCASE_THEATERS.map((demo) => {
          const active = activeLesson.id === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => {
                setActiveLesson(demo);
                setMode(demo.mode);
                setPreferredStyle(demo.recommendedStyle);
                setShareUrl('');
                setLastAiRequest(null);
                if (routeLessonId) navigate('/studio', { replace: true });
              }}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {SHOWCASE_SHORT_LABELS[demo.id || ''] || demo.title}
            </button>
          );
        })}
      </div>

      {/* Main 60fps Living Interactive Theater Stage */}
      <div ref={theaterRef} className="space-y-3">
        {loadingShared ? (
          <div className="ios-group p-10 text-center text-[13px] text-[var(--text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            正在从云端加载互动微剧场…
          </div>
        ) : generating ? (
          <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[#0D1526] text-white h-[420px] flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FA2D48]/20 border border-[#FA2D48]/40 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#FA2D48]" />
            </div>
            <div className="text-[16px] font-bold">AI 视觉导演正在为这道题编写 60fps 物理动画…</div>
            <p className="text-[12.5px] text-white/65 max-w-sm leading-relaxed">
              正在严格验算每一步数值、绘制可交互画布与同色公式联动，通常需要 10～25 秒，请稍候
            </p>
          </div>
        ) : (
          <InteractiveTheaterFrame
            lesson={activeLesson}
            regenerating={generating}
            onRegenerate={
              !isShowcase && lastAiRequest ? () => void runAiDirector(lastAiRequest) : undefined
            }
          />
        )}

        {/* Share & Store Lead-Gen Strip */}
        <section className="ios-group p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {storeQrUrl && (
              <img
                src={storeQrUrl}
                alt="佳茵乐器二维码"
                className="w-12 h-12 rounded-[10px] border border-[var(--border-subtle)] bg-white p-1 shrink-0"
              />
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                {storeSettings.store_region || '河北省邢台市临城县 · 佳茵乐器'} · 公益助学
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                {shareUrl
                  ? '本节互动微剧场已存云端短链，转发微信给孩子或家长群点开即玩'
                  : '拍题或提问生成后自动获得专属云端短链，转发微信随时复习'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShare()}
              className="h-9 px-3.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 active:opacity-80"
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
          <div className="ios-section-header">云端最近生成的互动微剧场（点击回看）</div>
          <section className="ios-group divide-y divide-[var(--ios-separator)] overflow-hidden">
            {recentItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/lesson/${item.id}`)}
                className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 active:bg-[var(--bg-muted)]/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IosSquircleIcon bg={item.mode === 'guitar' ? '#FA2D48' : '#007AFF'} size="sm">
                    {item.mode === 'guitar' ? <Music2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                  </IosSquircleIcon>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2">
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
                <span className="text-[12px] font-semibold text-[var(--accent)] shrink-0">观看</span>
              </button>
            ))}
          </section>
        </div>
      )}
    </div>
  );
};

export default BoardStudioPage;
