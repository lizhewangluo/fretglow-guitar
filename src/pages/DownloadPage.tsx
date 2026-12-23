import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Download,
  Smartphone,
  Share2,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  ShieldCheck,
  Volume2,
  QrCode,
  Layers,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS } from '../data/songs';
import { PUBLIC_WEB_BASE } from '../services/apiBase';
import { IosSquircleIcon } from '../components/IosPrimitives';

interface DownloadManifest {
  version: string;
  updatedAt: string;
  apk?: { path: string; fileName: string; sizeBytes: number; sha256?: string };
  ipa?: { path: string; fileName: string; sizeBytes: number; sha256?: string };
}

const DEFAULT_MANIFEST: DownloadManifest = {
  version: 'v3.1.0',
  updatedAt: '2026-12-23 15:45',
  apk: {
    path: '/downloads/FretGlow-v3.1.0-Android.apk',
    fileName: '指板光_FretGlow_v3.1.0.apk',
    sizeBytes: 6512935,
  },
  ipa: {
    path: '/downloads/FretGlow-v3.1.0-iOS.ipa',
    fileName: '指板光_FretGlow_v3.1.0_iOS.ipa',
    sizeBytes: 4047758,
  },
};

function formatMB(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DownloadPage: React.FC = () => {
  const { t, storeSettings } = useApp();
  const navigate = useNavigate();

  const [manifest, setManifest] = useState<DownloadManifest>(DEFAULT_MANIFEST);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [inAppAlert, setInAppAlert] = useState(false);

  const envInfo = useMemo(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isWeChat = /MicroMessenger/i.test(ua);
    const isQQ = /\bQQ\/|\bMQQBrowser/i.test(ua) && !isWeChat;
    const isIOS =
      /iPhone|iPad|iPod/i.test(ua) ||
      (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    return { isWeChat, isQQ, isIOS, isAndroid };
  }, []);

  const officialBase = PUBLIC_WEB_BASE;
  const downloadPageUrl = `${officialBase}/download`;

  useEffect(() => {
    let active = true;
    fetch('/downloads/version.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DownloadManifest | null) => {
        if (active && data && data.version) {
          setManifest({
            ...DEFAULT_MANIFEST,
            ...data,
            apk: data.apk ? { ...DEFAULT_MANIFEST.apk!, ...data.apk } : DEFAULT_MANIFEST.apk,
            ipa: data.ipa ? { ...DEFAULT_MANIFEST.ipa!, ...data.ipa } : DEFAULT_MANIFEST.ipa,
          });
        }
      })
      .catch(() => {});

    void QRCode.toDataURL(downloadPageUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [downloadPageUrl]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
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
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2200);
  };

  // Intercept direct APK/IPA taps inside WeChat / QQ where downloads are blocked
  const handlePackageClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (envInfo.isWeChat || envInfo.isQQ) {
      e.preventDefault();
      setInAppAlert(true);
      void copyText('dl', downloadPageUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const androidCard = (
    <section className="ios-group p-4 sm:p-5 flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <IosSquircleIcon bg="#15803D" size="md">
            <Smartphone className="w-4 h-4" />
          </IosSquircleIcon>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                {t('Android 安卓客户端', 'Android App (.apk)')}
              </h2>
              {envInfo.isAndroid && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--color-ok-soft)] text-[var(--color-ok)] text-[10.5px] font-semibold">
                  当前设备推荐
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--text-muted)] font-readout mt-0.5">
              {manifest.version} · {formatMB(manifest.apk?.sizeBytes)} · Android 9+
            </p>
          </div>
        </div>

        <a
          href={`${manifest.apk?.path || '/downloads/FretGlow-Android.apk'}?v=${encodeURIComponent(manifest.version)}`}
          download={manifest.apk?.fileName || `指板光_FretGlow_${manifest.version}.apk`}
          onClick={handlePackageClick}
          className="w-full h-11 rounded-[11px] bg-[var(--color-ok)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 active:opacity-80"
        >
          <Download className="w-4 h-4" />
          {t('下载安卓 APK 安装包', 'Download Android APK')}
        </a>
      </div>

      <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
        安装提示：下载后在手机「文件管理 → Download」点击安装；如系统提示外部来源应用，允许本次安装即可（纯绿色无广告，小米/华为/OPPO/vivo 通用）。
      </p>
    </section>
  );

  const iosCard = (
    <section className="ios-group p-4 sm:p-5 flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <IosSquircleIcon bg="#18181B" size="md">
            <Share2 className="w-4 h-4" />
          </IosSquircleIcon>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                {t('iPhone / iPad 安装', 'iPhone / iPad')}
              </h2>
              {envInfo.isIOS && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--color-info-soft)] text-[var(--color-info)] text-[10.5px] font-semibold">
                  当前设备推荐
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--text-muted)] font-readout mt-0.5">
              {manifest.version} · {formatMB(manifest.ipa?.sizeBytes)} · iOS 静音键穿透发声
            </p>
          </div>
        </div>

        <div className="rounded-[12px] bg-[var(--bg-soft)] p-3 space-y-2">
          <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
            方式一：Safari 添加到主屏幕（推荐 · 永不掉签）
          </div>
          <ol className="text-[12px] leading-relaxed text-[var(--text-secondary)] space-y-1 list-decimal list-inside">
            <li>
              用 iPhone 自带 <strong>Safari</strong> 打开{' '}
              <span className="font-readout text-[var(--accent)]">app.031988.xyz</span>
            </li>
            <li>
              点底部工具栏 <strong>「分享」</strong> → 选择 <strong>「添加到主屏幕」</strong>
            </li>
          </ol>
          <button
            type="button"
            onClick={() => void copyText('safari', officialBase)}
            className="w-full h-9 rounded-[9px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-70"
          >
            {copiedKey === 'safari' ? (
              <Check className="w-3.5 h-3.5 text-[var(--color-ok)]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedKey === 'safari'
              ? '已复制网址，请去 Safari 粘贴打开'
              : `复制官网链接（${officialBase.replace('https://', '')}）`}
          </button>
        </div>
      </div>

      <details className="rounded-[12px] bg-[var(--bg-soft)] p-3 text-[12px]">
        <summary className="font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
          高阶自签通道（iOS IPA · <span className="font-readout">{formatMB(manifest.ipa?.sizeBytes)}</span>）
        </summary>
        <div className="pt-2.5 space-y-2">
          <a
            href={`${manifest.ipa?.path || '/downloads/FretGlow-iOS.ipa'}?v=${encodeURIComponent(manifest.version)}`}
            download={manifest.ipa?.fileName || `指板光_FretGlow_${manifest.version}_iOS.ipa`}
            onClick={handlePackageClick}
            className="w-full h-9 rounded-[9px] bg-[var(--text-primary)] text-[var(--bg-page)] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
          >
            <Download className="w-4 h-4" />
            下载未签名 iOS IPA
          </a>
          <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            供熟悉爱思助手、Sideloadly、AltStore 或巨魔工具的进阶用户自签安装。
          </p>
        </div>
      </details>
    </section>
  );

  return (
    <div className="space-y-4 max-w-3xl mx-auto pb-8">
      {(envInfo.isWeChat || envInfo.isQQ || inAppAlert) && (
        <div className="rounded-[14px] bg-[var(--color-warn-soft)] border border-[var(--color-warn)]/30 p-3.5 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[var(--color-warn)] shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed text-[var(--text-primary)]">
            <div className="font-bold text-[var(--color-warn)]">微信 / QQ 内无法直接下载安装包</div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              已自动复制下载链接。请点击右上角 <strong>「⋯」</strong> → <strong>「在默认浏览器中打开」</strong>（苹果选 Safari），即可直接下载安装或畅享网页版。
            </p>
          </div>
        </div>
      )}

      {/* Brand Hero */}
      <section
        className="ios-group p-5 sm:p-6 text-center space-y-3.5 relative overflow-hidden"
        style={{
          backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(250,45,72,0.11) 0%, transparent 65%)',
        }}
      >
        <div className="relative inline-flex">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-[24px] bg-[#FA2D48]/22 blur-xl"
          />
          <img
            src="/pwa-192.png"
            alt="指板光 FretGlow"
            className="relative w-[72px] h-[72px] mx-auto rounded-[18px] shadow-lg border border-white/40"
          />
        </div>
        <div className="space-y-1">
          <h1 className="text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
            {t('指板光 · FretGlow', 'FretGlow Guitar')}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {storeSettings.store_region || '河北省邢台市临城县 · 佳茵乐器'} · 教研出品
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] font-semibold font-readout">
            {manifest.version} 国内直连版
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-ok-soft)] text-[var(--color-ok)] text-[11.5px] font-semibold">
            <Volume2 className="w-3 h-3" />
            三琴原声物理引擎
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[11.5px] font-semibold">
            <ShieldCheck className="w-3 h-3" />
            公测全免 · 零广告
          </span>
        </div>

        <div className="max-w-sm mx-auto pt-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full h-11 rounded-[11px] bg-[var(--accent)] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
          >
            <ExternalLink className="w-4 h-4" />
            {t('立即打开网页版练琴', 'Open Web App')}
          </button>
        </div>
      </section>

      {/* Responsive 2-Column Platform Cards (OS-prioritized) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {envInfo.isIOS ? (
          <>
            {iosCard}
            {androidCard}
          </>
        ) : (
          <>
            {androidCard}
            {iosCard}
          </>
        )}
      </div>

      {/* Release Highlights + QR Share 2-Column on Desktop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="ios-group p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--text-primary)]">
              <Layers className="w-4 h-4 text-[var(--accent)]" />
              <span className="font-readout">{manifest.version} 核心能力</span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-full">
              全量满配
            </span>
          </div>
          <ul className="text-[12.5px] leading-relaxed text-[var(--text-secondary)] space-y-1.5">
            <li>
              • <strong>{CURATED_SONGS.length} 首完整交互曲谱</strong>：全部 28–44 小节多段落编配 + 60fps 滚动 6 线 TAB 谱红线跟弹
            </li>
            <li>
              • <strong>6 轨乐队调音台 + 多乐器谱 + 联机合奏</strong>：支持吉他/鼓/贝斯/键盘分轨消音、L/R 演出分声道、蓝牙延迟校准、贝斯/鼓谱、演出歌单与乐队扫码同步
            </li>
            <li>
              • <strong>21 骨骼 3D 真人手型 + 离线智能扒谱</strong>：支持 iPhone MOV/MP4 视频本地抽音轨扒谱、45° 琴头视角与 iOS 原生麦克风调音
            </li>
            <li>
              • <strong>一站式伴学体系</strong>：同一账号互通 AI 分步白板讲题与《词海擂台》英语/速算闯关
            </li>
            <li>
              • <strong>云端跨设备同步</strong>：邮箱验证码安全登录，网页、安卓、iOS 练琴轨迹实时同步
            </li>
          </ul>
        </section>

        <section className="ios-group p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--text-primary)]">
            <QrCode className="w-4 h-4 text-[var(--accent)]" />
            <span>分享给琴友 / 门店扫码下载</span>
          </div>
          <div className="flex items-center gap-4">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt="下载页二维码"
                className="w-24 h-24 rounded-[10px] border border-[var(--border-subtle)] bg-white p-1 shrink-0"
              />
            ) : (
              <div className="w-24 h-24 rounded-[10px] bg-[var(--bg-muted)] shrink-0" />
            )}
            <div className="space-y-2 min-w-0 flex-1">
              <div className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                手机扫码直达本下载页，支持安卓 APK、iPhone 桌面版 / IPA 与免安装网页版。
              </div>
              <div className="text-[11.5px] font-readout text-[var(--text-muted)] truncate">
                {downloadPageUrl}
              </div>
              <button
                type="button"
                onClick={() => void copyText('dl', downloadPageUrl)}
                className="px-3.5 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold inline-flex items-center gap-1.5 active:opacity-70"
              >
                {copiedKey === 'dl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'dl' ? '已复制下载网址' : '复制下载网址'}
              </button>
            </div>
          </div>
          {manifest.updatedAt && (
            <p className="text-[11px] text-[var(--text-muted)] text-right font-readout">
              更新于：{manifest.updatedAt}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
