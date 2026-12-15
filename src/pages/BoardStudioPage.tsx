import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Camera,
  Share2,
  Check,
  X,
  Loader2,
  Clock,
  Eye,
  BookOpen,
  Music2,
  MapPin,
  ListChecks,
  Play,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  Wand2,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { requestGuestAuth } from '../services/guestTrial';
import { prepareHomeworkPhotoPair, PUBLIC_WEB_BASE } from '../services/apiBase';
import {
  extractProblemsFromPhoto,
  fetchRecentBoardLessons,
  fetchSharedBoardLesson,
  generateBoardLesson,
  type ExtractedProblemItem,
} from '../services/boardLessonApi';
import { INTERACTIVE_SHOWCASE_THEATERS } from '../data/interactiveTheaters';
import { ClearTutorBoard } from '../components/ClearTutorBoard';
import { IosSegmentedControl, IosSquircleIcon } from '../components/IosPrimitives';
import type { BoardLesson, BoardLessonSummary, BoardMode, FollowUpPayload } from '../types/boardLesson';

const SHOWCASE_SHORT_LABELS: Record<string, string> = {
  'theater-chicken-rabbit': '鸡兔同笼',
  'theater-meeting-cars': '相遇问题',
  'theater-geo-altitude': '斜边高',
  'theater-math-parabola': '二次函数',
  'theater-physics-circuit': '串联电路',
  'theater-chem-kmno4': '化学配平',
  'theater-guitar-anchor': 'C→Am 换和弦',
};

export const BoardStudioPage: React.FC = () => {
  const { id: routeLessonId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, storeSettings, setStoreModalOpen } = useApp();

  const urlModeParam = searchParams.get('mode');
  const [mode, setMode] = useState<BoardMode>(() => (urlModeParam === 'stem' ? 'stem' : 'guitar'));

  useEffect(() => {
    if (routeLessonId) return;
    if (urlModeParam === 'stem') {
      setMode('stem');
      setActiveLesson(INTERACTIVE_SHOWCASE_THEATERS[0]);
    } else if (urlModeParam === 'guitar') {
      setMode('guitar');
      setActiveLesson(
        INTERACTIVE_SHOWCASE_THEATERS.find((l) => l.mode === 'guitar') ||
          INTERACTIVE_SHOWCASE_THEATERS[0]
      );
    }
  }, [urlModeParam, routeLessonId]);
  const [promptText, setPromptText] = useState('');

  const [rawPhotoPreview, setRawPhotoPreview] = useState<string | null>(null);
  const [rawPhotoSizeKB, setRawPhotoSizeKB] = useState<number>(0);
  const [enhancedPhotoPreview, setEnhancedPhotoPreview] = useState<string | null>(null);
  const [enhancedPhotoSizeKB, setEnhancedPhotoSizeKB] = useState<number>(0);
  const [useEnhancedScan, setUseEnhancedScan] = useState<boolean>(true);
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');

  const photoPreview = useEnhancedScan ? enhancedPhotoPreview || rawPhotoPreview : rawPhotoPreview;
  const photoSizeKB = useEnhancedScan ? enhancedPhotoSizeKB || rawPhotoSizeKB : rawPhotoSizeKB;

  const [generating, setGenerating] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedList, setExtractedList] = useState<ExtractedProblemItem[]>([]);
  const [batchLessons, setBatchLessons] = useState<
    Record<number, { lesson: BoardLesson; shareUrl: string; id?: string }>
  >({});
  const [activeGeneratingIdx, setActiveGeneratingIdx] = useState<number | null>(null);
  const [activeExtractedIdx, setActiveExtractedIdx] = useState<number | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeLesson, setActiveLesson] = useState<BoardLesson>(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('mode');
      if (p === 'stem') return INTERACTIVE_SHOWCASE_THEATERS[0];
    } catch {
      /* ignore */
    }
    return (
      INTERACTIVE_SHOWCASE_THEATERS.find((l) => l.mode === 'guitar') || INTERACTIVE_SHOWCASE_THEATERS[0]
    );
  });
  const [lastAiRequest, setLastAiRequest] = useState<{
    mode: BoardMode;
    promptText?: string;
    imageBase64?: string;
    mimeType?: string;
  } | null>(null);

  const [shareUrl, setShareUrl] = useState<string>('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [recentItems, setRecentItems] = useState<BoardLessonSummary[]>([]);
  const [loadingShared, setLoadingShared] = useState(false);
  const [storeQrUrl, setStoreQrUrl] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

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
        setShareUrl(res.shareUrl || `${PUBLIC_WEB_BASE}/lesson/${routeLessonId}`);
      } else {
        setErrorMsg(res.error || '未找到该讲题记录，已为您加载示范题目');
      }
    });
    return () => {
      alive = false;
    };
  }, [routeLessonId]);

  useEffect(() => {
    let alive = true;
    void fetchRecentBoardLessons().then((items) => {
      if (alive) setRecentItems(items);
    });
    return () => {
      alive = false;
    };
  }, []);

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
    setActiveExtractedIdx(null);
    try {
      const pair = await prepareHomeworkPhotoPair(file, 1080, 0.74, 185_000);
      setRawPhotoPreview(pair.rawDataUrl);
      setRawPhotoSizeKB(pair.rawSizeKB);
      setEnhancedPhotoPreview(pair.enhancedDataUrl);
      setEnhancedPhotoSizeKB(pair.enhancedSizeKB);
      setUseEnhancedScan(mode === 'stem');
      setPhotoMime(pair.mimeType);
    } catch {
      setErrorMsg('读取照片失败，请重新拍照或选择图片');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleExtractWorksheet = async () => {
    if (!user.loggedIn) {
      requestGuestAuth('已为您免费开放 7 节互动黑板样板课！10 秒 QQ 邮箱注册后，即可拍照拆解孩子专属作业题。');
      return;
    }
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
      setActiveExtractedIdx(null);
    } else {
      setErrorMsg(res.error || '整页拆题失败，请重试');
    }
  };

  const runAiTutor = async (req: {
    mode: BoardMode;
    promptText?: string;
    imageBase64?: string;
    mimeType?: string;
    simpler?: boolean;
    followUp?: FollowUpPayload;
  }) => {
    if (!user.loggedIn) {
      requestGuestAuth('已为您免费开放 7 节互动黑板样板课！10 秒 QQ 邮箱注册后，即可拍照生成专属分步板书讲解。');
      return false;
    }
    setGenerating(true);
    setErrorMsg(null);
    setLastAiRequest({
      mode: req.mode,
      promptText: req.promptText,
      imageBase64: req.imageBase64,
      mimeType: req.mimeType,
    });
    const res = await generateBoardLesson({
      ...req,
      preferredStyle: 'whiteboard',
      creatorName: user.loggedIn ? user.displayName : '佳茵琴友',
    });
    setGenerating(false);

    if (res.ok && res.lesson) {
      setActiveLesson(res.lesson);
      const url = res.shareUrl || (res.id ? `${PUBLIC_WEB_BASE}/lesson/${res.id}` : '');
      setShareUrl(url);
      if (activeExtractedIdx !== null && (req.followUp || req.simpler)) {
        setBatchLessons((prev) => ({
          ...prev,
          [activeExtractedIdx]: { lesson: res.lesson!, shareUrl: url, id: res.id },
        }));
      }
      if (res.id) {
        navigate(`/lesson/${res.id}`, { replace: true });
      }
      void fetchRecentBoardLessons().then(setRecentItems);
      window.setTimeout(() => {
        boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      return true;
    }
    setErrorMsg(res.error || 'AI 讲题暂时繁忙，请点重试');
    return false;
  };

  const handleAskSimpler = () => {
    if (generating) return;
    const req = lastAiRequest || {
      mode: activeLesson.mode,
      promptText: activeLesson.problemStatement || activeLesson.title,
    };
    void runAiTutor({ ...req, simpler: true });
  };

  const handleFollowUp = (question: string) => {
    const cleanQ = question.trim();
    if (generating || !cleanQ) return;
    const baseReq = lastAiRequest || {
      mode: activeLesson.mode,
      promptText: activeLesson.problemStatement || activeLesson.title,
    };
    const previousSteps = (activeLesson.tutorGuide?.steps || []).map((s, idx) => ({
      stepNo: s.stepNo || idx + 1,
      title: s.title,
      formula: s.formula,
      plainExplain: s.plainExplain,
    }));
    void runAiTutor({
      ...baseReq,
      simpler: false,
      followUp: {
        question: cleanQ,
        previousProblem: activeLesson.problemStatement || baseReq.promptText || activeLesson.title,
        previousAnswer: activeLesson.finalAnswer || '',
        previousSteps,
      },
    });
  };

  const handleGenerateOneExtracted = async (item: ExtractedProblemItem): Promise<boolean> => {
    const cached = batchLessons[item.index];
    if (cached) {
      setActiveExtractedIdx(item.index);
      setActiveLesson(cached.lesson);
      setShareUrl(cached.shareUrl);
      setLastAiRequest({
        mode,
        promptText: `【${item.label} · ${item.subject}】${item.text}`,
        imageBase64: item.hasFigure && photoPreview ? photoPreview : undefined,
        mimeType: item.hasFigure ? photoMime : undefined,
      });
      window.setTimeout(() => boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return true;
    }
    if (!user.loggedIn) {
      requestGuestAuth('10 秒 QQ 邮箱免费注册后，即可批量生成整张作业试卷的分步黑板精讲。');
      return false;
    }
    setActiveGeneratingIdx(item.index);
    setErrorMsg(null);
    const req = {
      mode,
      promptText: `【${item.label} · ${item.subject}】${item.text}`,
      imageBase64: item.hasFigure && photoPreview ? photoPreview : undefined,
      mimeType: item.hasFigure ? photoMime : undefined,
    };
    const res = await generateBoardLesson({
      ...req,
      preferredStyle: 'whiteboard',
      creatorName: user.loggedIn ? user.displayName : '佳茵琴友',
    });
    setActiveGeneratingIdx(null);
    if (res.ok && res.lesson) {
      const url = res.shareUrl || (res.id ? `${PUBLIC_WEB_BASE}/lesson/${res.id}` : '');
      setLastAiRequest(req);
      setActiveExtractedIdx(item.index);
      setBatchLessons((prev) => ({ ...prev, [item.index]: { lesson: res.lesson!, shareUrl: url, id: res.id } }));
      setActiveLesson(res.lesson);
      setShareUrl(url);
      void fetchRecentBoardLessons().then(setRecentItems);
      window.setTimeout(() => boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      return true;
    }
    setErrorMsg(res.error || `${item.label} 讲解失败，请重试`);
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
      setErrorMsg('请先拍一道题目照片，或直接打字输入任何作业题 / 吉他问题');
      return;
    }
    const autoMode: BoardMode =
      /吉他|和弦|变调夹|扫弦|指弹|六线谱|品丝|调弦|C调|G调|大横按|F和弦/i.test(text) ? 'guitar' : mode;
    if (autoMode !== mode) setMode(autoMode);

    setActiveExtractedIdx(null);
    await runAiTutor({
      mode: autoMode,
      promptText: text,
      imageBase64: photoPreview || undefined,
      mimeType: photoMime,
      simpler: false,
    });
  };

  const handleCopyShare = async () => {
    const target = shareUrl || `${PUBLIC_WEB_BASE}/studio`;
    const copyPayload = `【${activeLesson.subject} · 名师白板分步精讲】${activeLesson.title}\n1-2-3-4 步大白话讲透，点开就能给孩子看：${target}\n（佳茵乐器 · 指板光公益助学）`;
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
    <div className="space-y-4 max-w-4xl mx-auto pb-10">
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <IosSquircleIcon bg="linear-gradient(135deg, #007AFF 0%, #5856D6 100%)" size="sm">
            <GraduationCap className="w-4 h-4" />
          </IosSquircleIcon>
          <div className="min-w-0">
            <h1 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[var(--text-primary)] truncate">
              AI 白板讲题
            </h1>
            <p className="text-[12px] leading-snug text-[var(--text-muted)]">
              吉他技巧 / 数理化全学科作业 · 拍照或输入题目，分步图文拆解
            </p>
          </div>
        </div>
      </div>

      {/* Super Clear Prompt + Photo Card */}
      <form onSubmit={(e) => void handleSubmitPrompt(e)} className="ios-group p-3.5 space-y-2.5">
        <div className="max-w-xs">
          <IosSegmentedControl<BoardMode>
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'guitar', label: '吉他技巧精讲' },
              { value: 'stem', label: '数理化作业精讲' },
            ]}
          />
        </div>

        <textarea
          rows={2}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              if (!generating) e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            mode === 'guitar'
              ? '输入吉他问题，例如：C调夹2品是什么调？新手 C 和弦换 G 和弦怎么练？'
              : '输入或粘贴题目，例如：一个长方形周长24厘米，长比宽多2厘米，求面积'
          }
          className="w-full min-w-0 px-3 py-2.5 ios-search-field text-[14px] leading-relaxed resize-none"
        />

        <div className="flex items-center justify-between gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handlePickPhoto(e)}
            className="hidden"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickPhoto(e)}
            className="hidden"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              title="直接调用手机后置相机拍照"
              className="h-10 px-3 rounded-[12px] bg-[#007AFF]/12 text-[#007AFF] text-[13px] font-bold inline-flex items-center gap-1.5 active:opacity-75"
            >
              <Camera className="w-4 h-4" />
              <span>拍照</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="从相册选择照片"
              className="h-10 px-3 rounded-[12px] bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[13px] font-bold inline-flex items-center gap-1 active:opacity-75"
            >
              <span>{photoPreview ? '重选图' : '相册'}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="h-10 px-5 rounded-[11px] bg-[var(--accent)] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 active:opacity-80 disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{generating ? '写板书中…' : '开始讲题'}</span>
          </button>
        </div>

        {/* Photo Preview & Multi-Problem Extraction */}
        {photoPreview && (
          <div className="space-y-2 pt-1">
            <div className="relative rounded-[12px] overflow-hidden border border-[var(--border-subtle)] bg-black/5">
              <img src={photoPreview} alt="待讲解题目照片" className="w-full max-h-48 object-contain" />
              <div className="absolute bottom-2 left-2 flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-black/70 text-white text-[10.5px] font-readout">
                  {useEnhancedScan ? '扫描增白' : '原图'} · {photoSizeKB} KB
                </span>
                {enhancedPhotoPreview && rawPhotoPreview && enhancedPhotoPreview !== rawPhotoPreview && (
                  <button
                    type="button"
                    onClick={() => setUseEnhancedScan((v) => !v)}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 shadow-sm active:scale-95 transition ${
                      useEnhancedScan ? 'bg-[#34C759] text-white' : 'bg-white/90 text-[#111827]'
                    }`}
                  >
                    <Wand2 className="w-3 h-3" />
                    {useEnhancedScan ? '切回原图' : '开启去阴影增白'}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setRawPhotoPreview(null);
                  setRawPhotoSizeKB(0);
                  setEnhancedPhotoPreview(null);
                  setEnhancedPhotoSizeKB(0);
                  setExtractedList([]);
                  setBatchLessons({});
                  setActiveExtractedIdx(null);
                }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white inline-flex items-center justify-center"
                aria-label="移除照片"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--bg-muted)] px-3 py-2">
              <span className="text-[12px] text-[var(--text-secondary)]">
                拍了一整页多道题？点右侧先拆出所有题目，点哪题讲哪题！
              </span>
              <button
                type="button"
                onClick={() => void handleExtractWorksheet()}
                disabled={extracting || generating}
                className="h-8 px-3 rounded-full bg-[#007AFF] text-white text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 active:opacity-80 disabled:opacity-60"
              >
                {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ListChecks className="w-3.5 h-3.5" />}
                {extracting ? '拆题中…' : '整页拆多题'}
              </button>
            </div>
          </div>
        )}

        {/* Extracted Multi-Problem List */}
        {extractedList.length > 0 && (
          <div className="rounded-[12px] border border-[#007AFF]/30 bg-[#007AFF]/5 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#007AFF]">
                本页共识别 {extractedList.length} 道题（点任意一题立刻分步讲解）
              </span>
              <button
                type="button"
                onClick={() => void handleGenerateAllExtracted()}
                disabled={batchRunning || activeGeneratingIdx !== null}
                className="h-7 px-2.5 rounded-full bg-[#007AFF] text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-55 shrink-0"
              >
                {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                {batchRunning ? '依次讲解中…' : '全部依次讲'}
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
                      <div className="text-[11.5px] text-[var(--text-muted)] line-clamp-2 leading-snug mt-0.5">
                        {item.text}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateOneExtracted(item)}
                      disabled={busy || (activeGeneratingIdx !== null && !done)}
                      className={`h-8 px-3 rounded-full text-[11.5px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                        done ? 'bg-[#34C759]/15 text-[#15803D]' : 'bg-[#007AFF]/12 text-[#007AFF]'
                      } disabled:opacity-50`}
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      {busy ? '讲解中…' : done ? '✓ 查看讲解' : '讲这道题'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-[10px] bg-[#FF3B30]/10 border border-[#FF3B30]/25 px-3 py-2 text-[12.5px] font-medium text-[#FF3B30]">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Instant 1-Tap Demo Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span className="text-[11.5px] font-semibold text-[var(--text-muted)] shrink-0 mr-0.5">经典示范：</span>
        {INTERACTIVE_SHOWCASE_THEATERS.map((demo) => {
          const active = activeLesson.id === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => {
                setActiveLesson(demo);
                setMode(demo.mode);
                setShareUrl('');
                setLastAiRequest(null);
                setActiveExtractedIdx(null);
                if (routeLessonId) navigate('/studio', { replace: true });
              }}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[#007AFF] text-white shadow-sm'
                  : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {SHOWCASE_SHORT_LABELS[demo.id || ''] || demo.title}
            </button>
          );
        })}
      </div>

      {/* Main Clear Step-by-Step Tutor Whiteboard */}
      <div ref={boardRef} className="space-y-3.5">
        {/* Multi-Problem Quick Pager Strip */}
        {extractedList.length > 0 && !loadingShared && (() => {
          const currentPos = extractedList.findIndex((q) => q.index === activeExtractedIdx);
          const prevItem = currentPos > 0 ? extractedList[currentPos - 1] : null;
          const nextItem =
            currentPos >= 0 && currentPos < extractedList.length - 1
              ? extractedList[currentPos + 1]
              : currentPos < 0
                ? extractedList[0]
                : null;
          const pagerBusy = generating || activeGeneratingIdx !== null;
          return (
            <div className="ios-group px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!prevItem || pagerBusy}
                onClick={() => prevItem && void handleGenerateOneExtracted(prevItem)}
                className="h-8 px-2.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-primary)] text-[12px] font-bold inline-flex items-center gap-0.5 shrink-0 disabled:opacity-40 active:scale-95"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>上一题</span>
              </button>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {extractedList.map((item) => {
                  const isCurrent = item.index === activeExtractedIdx;
                  const isDone = Boolean(batchLessons[item.index]);
                  const isBusy = activeGeneratingIdx === item.index;
                  return (
                    <button
                      key={`pager-${item.index}`}
                      type="button"
                      disabled={pagerBusy && !isDone}
                      onClick={() => void handleGenerateOneExtracted(item)}
                      className={`h-7 px-2.5 rounded-full text-[11.5px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition ${
                        isCurrent
                          ? 'bg-[#007AFF] text-white shadow-sm'
                          : isDone
                            ? 'bg-[#34C759]/15 text-[#15803D] dark:text-[#34D399]'
                            : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                      } disabled:opacity-50`}
                    >
                      {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      <span>{item.label}</span>
                      {isDone && !isCurrent ? <span>✓</span> : null}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!nextItem || pagerBusy}
                onClick={() => nextItem && void handleGenerateOneExtracted(nextItem)}
                className="h-8 px-2.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[12px] font-bold inline-flex items-center gap-0.5 shrink-0 disabled:opacity-40 active:scale-95"
              >
                <span>下一题</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {loadingShared ? (
          <div className="ios-group p-10 text-center text-[13.5px] text-[var(--text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#007AFF]" />
            正在打开云端分步讲解…
          </div>
        ) : generating ? (
          <div className="ios-group p-10 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#007AFF]" />
            </div>
            <div className="text-[16px] font-bold text-[var(--text-primary)]">
              名师正在仔细验算并整理 1-2-3-4 步白板讲解…
            </div>
            <p className="text-[13px] text-[var(--text-muted)] max-w-sm leading-relaxed">
              正在提炼已知条件、画清图解、写出每步大白话说明与代回验算，约 4～8 秒就好
            </p>
          </div>
        ) : (
          <ClearTutorBoard
            lesson={activeLesson}
            busy={generating}
            onAskSimpler={handleAskSimpler}
            onFollowUp={handleFollowUp}
            onRegenerate={lastAiRequest ? () => void runAiTutor(lastAiRequest) : undefined}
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
                  ? '这道题的分步白板已保存为云端短链，直接发微信给孩子随时复习'
                  : '拍题或提问后自动生成云端短链，发微信给孩子或家长群点开即看'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShare()}
              className="h-9 px-3.5 rounded-full bg-[#007AFF] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 active:opacity-80"
            >
              {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedShare ? '已复制分享链接' : '发给孩子 / 家长'}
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
          <div className="ios-section-header">最近讲过的题目（点击直接回看）</div>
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
                <span className="text-[12px] font-semibold text-[#007AFF] shrink-0">查看</span>
              </button>
            ))}
          </section>
        </div>
      )}
    </div>
  );
};

export default BoardStudioPage;
