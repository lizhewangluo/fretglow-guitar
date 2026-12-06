import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Upload,
  Check,
  Loader2,
  KeyRound,
  Users,
  Sparkles,
  Copy,
} from 'lucide-react';
import { compressPhotoForOcr, PUBLIC_WEB_BASE } from '../../services/apiBase';
import {
  DEFAULT_BRAND_CONFIG,
  fetchAdminMathData,
  saveAdminMathConfig,
} from '../mathBrandStore';
import type { MathBrandConfig, MathLeadRow } from '../types';

export const MathAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [passcode, setPasscode] = useState('');
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const [cfg, setCfg] = useState<MathBrandConfig>(DEFAULT_BRAND_CONFIG);
  const [leads, setLeads] = useState<MathLeadRow[]>([]);
  const [newCode, setNewCode] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.title = `${cfg.brandName} · 白牌品牌与卖课后台`;
  }, [cfg.brandName]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchAdminMathData(passcode.trim());
    setLoading(false);
    if (res.ok && res.config) {
      setCfg(res.config);
      setLeads(res.leads || []);
      setAuthed(true);
    } else {
      setErrorMsg(res.error || '管理口令错误');
    }
  };

  const handleUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressPhotoForOcr(file, 420, 0.8, 120_000);
      setCfg((prev) => ({ ...prev, qrImageDataUrl: compressed.dataUrl }));
    } catch {
      setErrorMsg('二维码图片读取失败，请换一张 JPG/PNG');
    }
    if (qrInputRef.current) qrInputRef.current.value = '';
  };

  const handleAddCode = () => {
    const clean =
      newCode.trim().toUpperCase() ||
      `MP${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const current = cfg.unlockCodes || [];
    if (current.includes(clean)) return;
    setCfg((prev) => ({ ...prev, unlockCodes: [clean, ...current] }));
    setNewCode('');
  };

  const handleRemoveCode = (code: string) => {
    setCfg((prev) => ({
      ...prev,
      unlockCodes: (prev.unlockCodes || []).filter((c) => c !== code),
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    const res = await saveAdminMathConfig(passcode.trim(), cfg);
    setSaving(false);
    if (res.ok && res.config) {
      setCfg(res.config);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2600);
    } else {
      setErrorMsg(res.error || '保存到云端失败');
    }
  };

  const handleCopyLink = async () => {
    const url = `${PUBLIC_WEB_BASE}/math`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* ignore */
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 pb-14">
      <header className="sticky top-0 z-40 bg-[#0B1120]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/math')}
            className="h-9 px-3 rounded-full bg-white/10 text-[13px] font-bold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> 返回数学大厅
          </button>
          <div className="text-[15px] font-black text-amber-300">白牌品牌 & 卖课引流后台</div>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="h-8 px-3 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[12px] font-bold inline-flex items-center gap-1"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? '已复制链接' : '复制推广链接'}
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {!authed ? (
          <form
            onSubmit={(e) => void handleLogin(e)}
            className="max-w-md mx-auto rounded-3xl bg-slate-900 border border-white/12 p-6 space-y-4 shadow-xl"
          >
            <div className="space-y-1 text-center">
              <div className="text-3xl">🔐</div>
              <h1 className="text-[19px] font-black text-white">进入老师白牌配置后台</h1>
              <p className="text-[12.5px] text-slate-400">
                可在线一键更换机构名、微信二维码、9.9 体验课话术、生成解锁码及查看家长预约线索
              </p>
            </div>

            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="请输入管理口令（初始默认：math888）"
              className="w-full h-11 px-3.5 rounded-xl bg-slate-800 border border-white/15 text-[14px] text-white"
            />
            {errorMsg && <p className="text-[12.5px] text-rose-300">{errorMsg}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 text-white font-black text-[14px] inline-flex items-center justify-center gap-1.5"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              登录云端管理后台
            </button>
          </form>
        ) : (
          <>
            {/* Brand & Teacher Settings Card */}
            <section className="rounded-3xl bg-slate-900 border border-white/12 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-black text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  1. 品牌名称、老师人设与收款/加微二维码
                </h2>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="h-9 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[13px] inline-flex items-center gap-1.5 active:scale-95 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : savedToast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                  {savedToast ? '已生效全网！' : '保存到云端'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">品牌名称（显示在顶部与海报）</span>
                  <input
                    type="text"
                    value={cfg.brandName}
                    onChange={(e) => setCfg({ ...cfg, brandName: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">品牌 Emoji 图标</span>
                  <input
                    type="text"
                    value={cfg.logoEmoji}
                    onChange={(e) => setCfg({ ...cfg, logoEmoji: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">老师 / 工作室名称</span>
                  <input
                    type="text"
                    value={cfg.teacherName}
                    onChange={(e) => setCfg({ ...cfg, teacherName: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">老师头衔背书</span>
                  <input
                    type="text"
                    value={cfg.teacherTitle}
                    onChange={(e) => setCfg({ ...cfg, teacherTitle: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">老师微信号（家长一键复制）</span>
                  <input
                    type="text"
                    value={cfg.wechatId}
                    onChange={(e) => setCfg({ ...cfg, wechatId: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] text-slate-400">每套课件免费试玩关数（推荐 2 关免费，第 3 关锁关）</span>
                  <select
                    value={cfg.freeLevelCount}
                    onChange={(e) => setCfg({ ...cfg, freeLevelCount: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  >
                    <option value={0}>0 关免费（全部需解锁码）</option>
                    <option value={1}>前 1 关免费（第 2、3 关锁关）</option>
                    <option value={2}>前 2 关免费（第 3 关 Boss 锁关，推荐）</option>
                    <option value={3}>全部 3 关完全免费开放</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-1 space-y-1">
                  <span className="text-[12px] text-slate-400">体验课现价（元）</span>
                  <input
                    type="text"
                    value={cfg.offerPrice}
                    onChange={(e) => setCfg({ ...cfg, offerPrice: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-[12px] text-slate-400">卖课主标题</span>
                  <input
                    type="text"
                    value={cfg.offerTitle}
                    onChange={(e) => setCfg({ ...cfg, offerTitle: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] text-slate-400">加微引流口号（显示在弹窗与海报底部）</span>
                <input
                  type="text"
                  value={cfg.ctaText}
                  onChange={(e) => setCfg({ ...cfg, ctaText: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13.5px]"
                />
              </label>

              {/* Upload WeChat QR */}
              <div className="rounded-2xl bg-slate-800/70 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {cfg.qrImageDataUrl ? (
                    <img
                      src={cfg.qrImageDataUrl}
                      alt="老师微信二维码预览"
                      className="w-16 h-16 rounded-xl bg-white p-1 object-contain"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-slate-700 flex items-center justify-center text-[11px] text-slate-400 text-center px-1">
                      默认网址码
                    </div>
                  )}
                  <div className="text-[12.5px]">
                    <div className="font-bold text-white">上传老师微信 / 企微二维码</div>
                    <div className="text-[11.5px] text-slate-400">
                      上传后自动替换解锁弹窗和《数感诊断海报》里的二维码
                    </div>
                  </div>
                </div>
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadQr(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-[12.5px] font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" /> 上传二维码
                </button>
              </div>
            </section>

            {/* Unlock Code Manager */}
            <section className="rounded-3xl bg-slate-900 border border-white/12 p-5 space-y-3.5">
              <h2 className="text-[16px] font-black text-white flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                2. 6 位体验解锁码管理（私域收款/加微后发给家长）
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="自定义解锁码（留空自动随机生成 6 位码）"
                  className="flex-1 h-10 px-3 rounded-xl bg-slate-800 border border-white/15 font-mono text-[13.5px] uppercase"
                />
                <button
                  type="button"
                  onClick={handleAddCode}
                  className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-black text-[13px] inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-4 h-4" /> 生成新码
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(cfg.unlockCodes || []).map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 border border-white/15 font-mono font-bold text-[13px] text-amber-300"
                  >
                    {code}
                    <button
                      type="button"
                      onClick={() => handleRemoveCode(code)}
                      className="text-slate-400 hover:text-rose-400"
                      aria-label={`删除 ${code}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <p className="text-[11.5px] text-slate-400">
                添加或删除解锁码后，记得点击上方「保存到云端」立刻全网生效。
              </p>
            </section>

            {/* Parent Leads Inbox */}
            <section className="rounded-3xl bg-slate-900 border border-white/12 p-5 space-y-3">
              <h2 className="text-[16px] font-black text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-400" />
                3. 家长预约领码 / 测评线索（共 {leads.length} 条）
              </h2>
              {leads.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-4 text-center">
                  暂无家长预约线索，发出推广链接后家长留下的微信号会实时显示在这里。
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {leads.map((ld) => (
                    <div key={ld.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                      <div>
                        <div className="font-bold text-white">
                          {ld.student_name}（{ld.grade}） · <span className="text-emerald-300">{ld.parent_contact}</span>
                        </div>
                        <div className="text-[11.5px] text-slate-400">{ld.score_summary}</div>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {ld.created_at.slice(5, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-4 py-2.5 text-[13px] text-rose-200">
                {errorMsg}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
