import React, { useEffect, useState } from 'react';
import { X, Download, Sparkles, Loader2 } from 'lucide-react';
import { generateDiagnosticPosterDataUrl } from '../mathBrandStore';
import type { MathBrandConfig, MathProgressState } from '../types';

interface DiagnosticPosterModalProps {
  open: boolean;
  onClose: () => void;
  brand: MathBrandConfig;
  progress: MathProgressState;
  onUpdateProfile: (name: string, grade: string) => void;
  onOpenUnlock: () => void;
}

export const DiagnosticPosterModal: React.FC<DiagnosticPosterModalProps> = ({
  open,
  onClose,
  brand,
  progress,
  onUpdateProfile,
  onOpenUnlock,
}) => {
  const [name, setName] = useState(progress.studentName);
  const [grade, setGrade] = useState(progress.studentGrade);
  const [posterUrl, setPosterUrl] = useState('');
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    setName(progress.studentName);
    setGrade(progress.studentGrade);
  }, [progress.studentName, progress.studentGrade]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setRendering(true);
    void generateDiagnosticPosterDataUrl(brand, {
      ...progress,
      studentName: name.trim() || '数学小达人',
      studentGrade: grade,
    }).then((url) => {
      if (alive) {
        setPosterUrl(url);
        setRendering(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [open, brand, progress, name, grade]);

  if (!open) return null;

  const handleDownload = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `${name || '数学小达人'}_数感思维诊断报告.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 overflow-y-auto">
      <div className="w-full max-w-md rounded-3xl bg-[#0F172A] border border-white/15 text-white p-4 space-y-3 my-auto shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="font-black text-[16px] flex items-center gap-1.5 text-amber-300">
            <Sparkles className="w-4 h-4" />
            专属数感思维诊断海报
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭海报"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live editable student badge */}
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              onUpdateProfile(e.target.value, grade);
            }}
            placeholder="孩子昵称"
            className="h-9 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13px] text-white"
          />
          <select
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value);
              onUpdateProfile(name, e.target.value);
            }}
            className="h-9 px-3 rounded-xl bg-slate-800 border border-white/15 text-[13px] text-white"
          >
            {['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'].map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl overflow-hidden bg-slate-950 border border-white/10 flex items-center justify-center min-h-[340px]">
          {rendering ? (
            <div className="flex items-center gap-2 text-slate-400 text-[13px]">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              正在生成高清朋友圈海报…
            </div>
          ) : (
            posterUrl && (
              <img
                src={posterUrl}
                alt="小学数感思维诊断海报"
                className="w-full max-h-[54vh] object-contain block"
              />
            )
          )}
        </div>

        <p className="text-center text-[11.5px] text-slate-400">
          微信内可直接「长按上方海报」保存发朋友圈，或点下方按钮保存
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Download className="w-4 h-4" />
            保存高清海报
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUnlock();
            }}
            className="h-11 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[13px] inline-flex items-center justify-center gap-1 active:scale-95"
          >
            解锁全套 30 关
          </button>
        </div>
      </div>
    </div>
  );
};
