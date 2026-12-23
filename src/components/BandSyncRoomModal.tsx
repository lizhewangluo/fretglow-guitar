import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Users, Copy, Check, Radio, LogOut } from 'lucide-react';
import { PUBLIC_WEB_BASE } from '../services/apiBase';

interface BandSyncRoomModalProps {
  open: boolean;
  onClose: () => void;
  songId: string;
  songTitle: string;
  roomCode: string | null;
  roomRole: 'leader' | 'member' | null;
  leaderName?: string;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  t: (zh: string, en: string) => string;
}

export const BandSyncRoomModal: React.FC<BandSyncRoomModalProps> = ({
  open,
  onClose,
  songId,
  songTitle,
  roomCode,
  roomRole,
  leaderName,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  t,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = roomCode
    ? `${PUBLIC_WEB_BASE}/practice/${encodeURIComponent(songId)}?room=${encodeURIComponent(roomCode)}`
    : '';

  useEffect(() => {
    if (!open || !shareUrl) {
      setQrUrl('');
      return;
    }
    let active = true;
    void QRCode.toDataURL(shareUrl, { width: 200, margin: 1 })
      .then((u) => {
        if (active) setQrUrl(u);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      /* ignore */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        data-testid="band-sync-modal"
        className="w-full max-w-md rounded-[22px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-[10px] bg-sky-500 text-white inline-flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-[15.5px] font-bold text-[var(--text-primary)]">
                {t('乐队多人联机合奏房', 'Band Multi-Device Sync Room')}
              </h3>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                {t('队长控播放/变速/变调 · 队员各自看吉他/贝斯/鼓谱', 'Leader drives tempo & bar · Each member picks own score')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center text-[var(--text-secondary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {roomCode && roomRole ? (
          <div className="space-y-3">
            <div className="rounded-[14px] bg-sky-500/10 border border-sky-500/30 p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-sky-600 dark:text-sky-300 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 animate-pulse" />
                  <span>
                    {roomRole === 'leader'
                      ? t('你是当前队长（主控端）', 'You are Band Leader')
                      : t(`已接入队长「${leaderName || '队长'}」的排练房`, `Synced to Leader ${leaderName || ''}`)}
                  </span>
                </div>
                <div
                  data-testid="band-room-code-display"
                  className="text-[28px] font-black font-readout tracking-[0.22em] text-[var(--text-primary)] mt-0.5"
                >
                  {roomCode}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {t(`当前曲目：《${songTitle}》`, `Current song: ${songTitle}`)}
                </div>
              </div>
              {qrUrl && (
                <img
                  src={qrUrl}
                  alt="乐队联机二维码"
                  className="w-20 h-20 rounded-[10px] bg-white p-1 border border-[var(--border-subtle)] shrink-0"
                />
              )}
            </div>

            <div className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] bg-[var(--bg-soft)] rounded-[12px] p-2.5">
              {t(
                '用法：队员用手机扫码或输入上方 4 位房间码加入，随后自由切「吉他谱 / 贝斯谱 / 鼓谱 / 弹唱」，队长点播放/暂停/跳段落时全队实时同步。',
                'Members scan the QR code or enter the 4-char code, pick Guitar / Bass / Drums / Lyrics view, and stay locked to the Leader.'
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex-1 h-10 rounded-[11px] bg-[var(--accent)] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5 active:opacity-80"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? t('已复制入房链接', 'Copied Invite Link') : t('复制联机邀请链接', 'Copy Room Link')}
              </button>
              <button
                type="button"
                data-testid="band-room-leave-btn"
                onClick={onLeaveRoom}
                className="h-10 px-3.5 rounded-[11px] bg-rose-500/12 text-rose-600 dark:text-rose-400 text-[12.5px] font-bold inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t('退出', 'Leave')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              data-testid="band-room-create-btn"
              onClick={onCreateRoom}
              className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 active:scale-[0.99] transition shadow-sm"
            >
              <Radio className="w-4 h-4" />
              {t('立即建房当队长（生成 4 位房间码 + 二维码）', 'Create Band Room as Leader')}
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
              <span className="px-2.5 text-[11px] text-[var(--text-muted)]">{t('或加入队友房间', 'OR JOIN ROOM')}</span>
              <div className="flex-1 h-[1px] bg-[var(--border-subtle)]" />
            </div>

            <div className="flex items-center gap-2">
              <input
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder={t('输入 4 位房间码（如 K8M2）', 'Enter 4-char code (e.g. K8M2)')}
                data-testid="band-room-join-input"
                className="flex-1 h-10 px-3 rounded-[11px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[14px] font-readout font-bold tracking-widest uppercase text-[var(--text-primary)]"
              />
              <button
                type="button"
                data-testid="band-room-join-btn"
                disabled={joinInput.length < 4}
                onClick={() => onJoinRoom(joinInput)}
                className="h-10 px-4 rounded-[11px] bg-sky-500 disabled:opacity-40 text-white text-[13px] font-bold shrink-0"
              >
                {t('加入合奏', 'Join')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
