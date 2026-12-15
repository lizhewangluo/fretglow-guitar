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
  Sparkles,
  Volume2,
  QrCode,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { PUBLIC_WEB_BASE } from '../services/apiBase';
import { IosSquircleIcon } from '../components/IosPrimitives';

interface DownloadManifest {
  version: string;
  updatedAt: string;
  apk?: { path: string; fileName: string; sizeBytes: number; sha256?: string };
  ipa?: { path: string; fileName: string; sizeBytes: number; sha256?: string };
}

const DEFAULT_MANIFEST: DownloadManifest = {
  version: 'v2.6.1',
  updatedAt: '2026-12-16 00:03',
  apk: {
    path: '/downloads/FretGlow-Android.apk',
    fileName: '指板光_FretGlow_v2.6.1.apk',
    sizeBytes: 5414997,
  },
  ipa: {
    path: '/downloads/FretGlow-iOS.ipa',
    fileName: '指板光_FretGlow_v2.6.1_iOS.ipa',
    sizeBytes: 2923504,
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

  const envInfo = useMemo(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isWeChat = /MicroMessenger/i.test(ua);
    const isQQ = /\bQQ\/|\bMQQBrowser/i.test(ua) && !isWeChat;
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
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
      .catch(() => {
        /* fallback to default manifest */
      });

    void QRCode.toDataURL(downloadPageUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        /* ignore */
      });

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

  const androidCard = (
    <section className="ios-group p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <IosSquircleIcon bg="#34C759" size="md">
            <Smartphone className="w-4 h-4" />
          </IosSquircleIcon>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                {t('Android 安卓客户端', 'Android App (.apk)')}
              </h2>
              {envInfo.isAndroid && (
                <span className="px-2 py-0.5 rounded-full bg-[#34C759]/15 text-[#34C759] text-[10px] font-bold">
                  当前设备推荐
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              {manifest.version} · {formatMB(manifest.apk?.sizeBytes)} · 小米/红米/华为/OPPO/vivo 通用
            </p>
          </div>
        </div>
      </div>

      <a
        href={manifest.apk?.path || '/downloads/FretGlow-Android.apk'}
        download={manifest.apk?.fileName || '指板光_FretGlow_v2.3.apk'}
        className="w-full h-11 rounded-[12px] bg-[#34C759] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 active:opacity-80"
      >
        <Download className="w-4 h-4" />
        {t('立即下载安卓 APK 安装包', 'Download Android APK')}
      </a>

      <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
        安装提示：下载后在手机「文件管理 → Download」点击安装；如系统提示“未知/外部来源应用”，勾选允许本次安装即可（纯绿色无广告，兼容 Android 9+）。
      </p>
    </section>
  );

  const iosCard = (
    <section className="ios-group p-4 space-y-3.5">
      <div className="flex items-center gap-3">
        <IosSquircleIcon bg="#007AFF" size="md">
          <Share2 className="w-4 h-4" />
        </IosSquircleIcon>
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
              {t('iPhone / iPad 安装', 'iPhone / iPad')}
            </h2>
            {envInfo.isIOS && (
              <span className="px-2 py-0.5 rounded-full bg-[#007AFF]/15 text-[#007AFF] text-[10px] font-bold">
                当前设备推荐
              </span>
            )}
          </div>
          <p className="text-[12px] text-[var(--text-muted)]">
            {manifest.version} · {formatMB(manifest.ipa?.sizeBytes)} · iOS 原生界面 + 静音键穿透发声
          </p>
        </div>
      </div>

      {/* Way 1: Zero-signing Safari Add to Home Screen */}
      <div className="rounded-[12px] bg-[var(--bg-muted)] p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-[var(--text-primary)]">
            方式一：10 秒免签名桌面版（推荐 · 永不掉签）
          </span>
        </div>
        <ol className="text-[12px] leading-relaxed text-[var(--text-secondary)] space-y-1 list-decimal list-inside">
          <li>
            用 iPhone 自带 <strong>Safari 浏览器</strong>打开 <span className="font-mono text-[var(--accent)]">app.031988.xyz</span>
          </li>
          <li>
            点击底部工具栏中间的 <strong>「分享」图标</strong>（带向上箭头的方框）
          </li>
          <li>
            向上滑选择 <strong>「添加到主屏幕」</strong>，桌面即出现全屏原生《指板光》App！
          </li>
        </ol>
        <button
          type="button"
          onClick={() => void copyText('safari', officialBase)}
          className="w-full h-9 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-70"
        >
          {copiedKey === 'safari' ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedKey === 'safari' ? '已复制官网链接，请去 Safari 粘贴打开' : `复制官网链接（${officialBase.replace('https://', '')}）`}
        </button>
      </div>

      {/* Way 2: Native IPA tucked into collapsible developer/sideload section */}
      <details className="rounded-[12px] bg-[var(--bg-soft)] p-3 text-[12px]">
        <summary className="font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
          高阶用户 / 自签安装通道（iOS 未签名 IPA，{formatMB(manifest.ipa?.sizeBytes)}）
        </summary>
        <div className="pt-2.5 space-y-2">
          <a
            href={manifest.ipa?.path || '/downloads/FretGlow-iOS.ipa'}
            download={manifest.ipa?.fileName || '指板光_FretGlow_v2.4_iOS.ipa'}
            className="w-full h-10 rounded-[10px] bg-[#007AFF] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
          >
            <Download className="w-4 h-4" />
            下载未签名 iOS IPA 安装包
          </a>
          <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
            普通 iPhone 家长请优先使用上方 Safari「添加到主屏幕」免签直装；本 IPA 仅供熟悉爱思助手、Sideloadly、AltStore 或巨魔工具的进阶用户自签使用。
          </p>
        </div>
      </details>
    </section>
  );

  return (
    <div className="space-y-5 max-w-lg mx-auto pb-8">
      {/* WeChat / QQ In-App Browser Guidance Banner */}
      {(envInfo.isWeChat || envInfo.isQQ) && (
        <div className="rounded-[14px] bg-[#FF9500]/15 border border-[#FF9500]/35 p-3.5 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#FF9500] shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed text-[var(--text-primary)]">
            <div className="font-bold text-[#FF9500]">微信 / QQ 内无法直接下载安装包</div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              请点击屏幕右上角 <strong>「⋯」</strong>，选择 <strong>「在默认浏览器中打开」</strong>（苹果选 Safari），即可一键下载安装或畅享网页版！
            </p>
          </div>
        </div>
      )}

      {/* Brand Hero */}
      <section className="ios-group p-5 text-center space-y-3">
        <div className="flex justify-center">
          <img
            src="/pwa-192.png"
            alt="指板光 FretGlow"
            className="w-16 h-16 rounded-[16px] shadow-sm border border-[var(--border-subtle)]"
          />
        </div>
        <div className="space-y-1">
          <h1 className="text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
            {t('指板光 · FretGlow', 'FretGlow Guitar')}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {storeSettings.store_region || '河北省邢台市临城县 · 佳茵乐器'} · 出品
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
            <Sparkles className="w-3 h-3" />
            {manifest.version} 国内免梯直连版
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#34C759]/12 text-[#34C759] text-[11px] font-semibold">
            <Volume2 className="w-3 h-3" />
            三琴原声物理引擎
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-[11px] font-semibold">
            <ShieldCheck className="w-3 h-3" />
            公测全免 · 零广告
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 active:opacity-80"
        >
          <ExternalLink className="w-4 h-4" />
          {t('打开网页版（登录后立即练琴）', 'Open Web App')}
        </button>
      </section>

      {/* OS-prioritized download cards */}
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

      {/* v2.0 Highlights */}
      <section className="ios-group p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--text-primary)]">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <span>{manifest.version} 升级亮点</span>
          </div>
          <span className="text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-full">
            全新升级
          </span>
        </div>
        <ul className="text-[12.5px] leading-relaxed text-[var(--text-secondary)] space-y-1.5">
          <li>• <strong>吉他核心练琴</strong>：108 首精选曲谱可视化指板跟弹、高精度调音器、节拍器与三琴原声引擎</li>
          <li>• <strong>佳茵选课与推荐奖励</strong>：支持 0 扣率直付报名课程，老学员推荐好友买课可赚现金抽成与积分</li>
          <li>• <strong>家长一站式伴学</strong>：同一账号自动打通 AI 名师白板（吉他 + 孩子数理化讲题）与《词海擂台》背词闯关</li>
          <li>• <strong>真 QQ/邮箱安全登录</strong>：发送 6 位真实邮箱验证码 + 加密密码登录，跨设备云端同步进度</li>
        </ul>
      </section>

      {/* Share & Store Poster QR */}
      <section className="ios-group p-4 space-y-3">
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
              手机扫码即可直达本下载页，支持安卓 APK、iPhone 桌面版 / IPA 与免安装网页版。
            </div>
            <div className="text-[11.5px] font-mono text-[var(--text-muted)] truncate">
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
          <p className="text-[11px] text-[var(--text-muted)] text-right">
            安装包更新于：{manifest.updatedAt}
          </p>
        )}
      </section>
    </div>
  );
};
