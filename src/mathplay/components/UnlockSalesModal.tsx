import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Lock, Check, Copy, Sparkles, KeyRound, MessageCircle, Loader2 } from 'lucide-react';
import { PUBLIC_WEB_BASE } from '../../services/apiBase';
import { submitParentLeadApi, verifyUnlockCodeApi } from '../mathBrandStore';
import { mathSfx } from '../soundFx';
import type { MathBrandConfig, MathProgressState } from '../types';

interface UnlockSalesModalProps {
  open: boolean;
  onClose: () => void;
  brand: MathBrandConfig;
  progress: MathProgressState;
  triggerHint?: string;
  onUnlocked: (code: string) => void;
}

export const UnlockSalesModal: React.FC<UnlockSalesModalProps> = ({
  open,
  onClose,
  brand,
  progress,
  triggerHint,
  onUnlocked,
}) => {
  const [tab, setTab] = useState<'code' | 'lead'>('code');
  const [codeInput, setCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedWx, setCopiedWx] = useState(false);
  const [fallbackQr, setFallbackQr] = useState('');

  // Lead capture form
  const [studentName, setStudentName] = useState(progress.studentName || '');
  const [grade, setGrade] = useState(progress.studentGrade || '三年级');
  const [contact, setContact] = useState('');
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || brand.qrImageDataUrl) return;
    let alive = true;
    void QRCode.toDataURL(`${PUBLIC_WEB_BASE}/math`, {
      width: 220,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((u) => {
        if (alive) setFallbackQr(u);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, brand.qrImageDataUrl]);

  if (!open) return null;

  const qrToShow = brand.qrImageDataUrl || fallbackQr;

  const handleCopyWechat = async () => {
    if (!brand.wechatId) return;
    try {
      await navigator.clipboard.writeText(brand.wechatId);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = brand.wechatId;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopiedWx(true);
    mathSfx.playPop();
    window.setTimeout(() => setCopiedWx(false), 2200);
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);
    setCodeError(null);
    const res = await verifyUnlockCodeApi(codeInput);
    setVerifying(false);
    if (res.ok) {
      mathSfx.playVictory();
      onUnlocked(codeInput.trim().toUpperCase());
      onClose();
    } else {
      mathSfx.playWarn();
      setCodeError(res.error || '解锁码无效，请核对后重试');
    }
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingLead) return;
    setSubmittingLead(true);
    setLeadError(null);
    const cleared = Object.keys(progress.clearedLevels).length;
    const res = await submitParentLeadApi({
      studentName: studentName.trim() || '小同学',
      grade,
      parentContact: contact.trim(),
      scoreSummary: `已闯过 ${cleared} 关 · ${triggerHint || '大厅解锁申请'}`,
    });
    setSubmittingLead(false);
    if (res.ok) {
      setLeadDone(true);
      mathSfx.playChime();
    } else {
      setLeadError(res.error || '提交失败，请直接复制老师微信号添加');
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3.5 overflow-y-auto">
      <div className="w-full max-w-md rounded-3xl bg-[#0F172A] border border-white/15 text-white shadow-2xl overflow-hidden my-auto">
        {/* Top Offer Banner */}
        <div className="relative bg-gradient-to-br from-indigo-600 via-violet-600 to-rose-500 p-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 inline-flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold mb-2">
            <Lock className="w-3 h-3" />
            {triggerHint || '解锁 1–6 年级全套 30 关交互课件'}
          </div>
          <h2 className="text-[19px] font-black leading-snug pr-6">{brand.offerTitle}</h2>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-[13px] font-bold text-amber-200">限时体验价</span>
            <span className="text-[30px] font-black text-amber-300 leading-none">¥{brand.offerPrice}</span>
            {brand.offerOriginalPrice && (
              <span className="text-[13px] line-through text-white/60">原价 ¥{brand.offerOriginalPrice}</span>
            )}
          </div>

          <ul className="mt-3 space-y-1 text-[12px] text-white/90">
            {brand.offerHighlights.map((item, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Teacher QR + Copy WeChat Strip */}
        <div className="px-5 pt-4 pb-3 bg-slate-900/70 border-b border-white/10 flex items-center gap-3.5">
          {qrToShow && (
            <img
              src={qrToShow}
              alt="老师微信二维码"
              className="w-20 h-20 rounded-xl bg-white p-1 shrink-0 shadow"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] font-extrabold text-amber-300 truncate">{brand.teacherName}</div>
            <div className="text-[11.5px] text-slate-300 leading-snug">{brand.ctaText}</div>
            {brand.wechatId && (
              <button
                type="button"
                onClick={() => void handleCopyWechat()}
                className="mt-1 h-7 px-2.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95"
              >
                {copiedWx ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedWx ? '已复制微信号' : `复制微信：${brand.wechatId}`}
              </button>
            )}
          </div>
        </div>

        {/* Mode Switch Tabs */}
        <div className="p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-800/90">
            <button
              type="button"
              onClick={() => setTab('code')}
              className={`h-9 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                tab === 'code' ? 'bg-indigo-500 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              已有 6 位解锁码
            </button>
            <button
              type="button"
              onClick={() => setTab('lead')}
              className={`h-9 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                tab === 'lead' ? 'bg-rose-500 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              预约领码 / 测评
            </button>
          </div>

          {tab === 'code' ? (
            <form onSubmit={(e) => void handleVerifyCode(e)} className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="输入解锁码（如 MATH88）"
                  className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-slate-800 border border-white/15 text-white font-mono text-[14px] uppercase tracking-wider focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="h-11 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[13.5px] inline-flex items-center gap-1 shrink-0 active:scale-95 disabled:opacity-60"
                >
                  {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  立即解锁
                </button>
              </div>
              {codeError && <p className="text-[12px] text-rose-300 font-medium">{codeError}</p>}
              <p className="text-[11px] text-slate-400">
                解锁后本设备立享 1–6 年级全部 10 大引擎 Boss 实战关与无限制出题！
              </p>
            </form>
          ) : leadDone ? (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-4 text-center space-y-1.5">
              <div className="text-[15px] font-black text-emerald-300">✅ 预约信息已发送给 {brand.teacherName}！</div>
              <p className="text-[12px] text-slate-300">
                老师会在微信上尽快把【6位全站解锁码 + 1对1数感诊断建议】发给您，也可以直接长按上方二维码加快通过！
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitLead(e)} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="孩子昵称"
                  className="h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13px] text-white"
                />
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13px] text-white"
                >
                  {['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'].map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="家长微信号或手机号（用于发解锁码）"
                className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13px] text-white"
              />
              {leadError && <p className="text-[12px] text-rose-300 font-medium">{leadError}</p>}
              <button
                type="submit"
                disabled={submittingLead}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-extrabold text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60"
              >
                {submittingLead ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                提交预约 · 免费领解锁码与诊断建议
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
