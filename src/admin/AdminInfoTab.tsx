import React, { useState, useEffect } from 'react';
import { Heart, Check, X, Loader2, RotateCcw } from 'lucide-react';
import { CoupleInfo } from '../types/wedding.ts';
import { INITIAL_COUPLE } from '../data/initialData.ts';

interface AdminInfoTabProps {
  couple: CoupleInfo;
  onSaveCouple: (couple: CoupleInfo) => Promise<void>;
}

export const AdminInfoTab: React.FC<AdminInfoTabProps> = ({ couple, onSaveCouple }) => {
  const [formData, setFormData] = useState<CoupleInfo>({ ...couple });
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    setFormData({ ...couple });
  }, [couple]);

  const handleChange = (field: keyof CoupleInfo, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      await onSaveCouple(formData);
      setStatusMessage('婚礼资料已保存至 MySQL 数据库');
      window.setTimeout(() => setStatusMessage(''), 4000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '保存失败，请稍后重试');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 space-y-4"
    >
      <div>
        <h4 className="text-sm font-medium text-stone-800 flex items-center gap-1.5">
          <Heart size={15} className="text-[#C9A86A] fill-[#C9A86A]/20" />
          婚礼资料设置
        </h4>
        <p className="text-[11px] text-stone-400 mt-1">
          修改后将同步更新到前台页面的新人姓名、婚礼时间、地点、寄语与倒计时
        </p>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <Check size={14} className="text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <X size={14} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-stone-600 block mb-1">新郎姓名</label>
          <input
            type="text"
            required
            value={formData.partner1}
            onChange={(e) => handleChange('partner1', e.target.value)}
            placeholder="例如：毛路明"
            className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
          />
        </div>
        <div>
          <label className="text-xs text-stone-600 block mb-1">新娘姓名</label>
          <input
            type="text"
            required
            value={formData.partner2}
            onChange={(e) => handleChange('partner2', e.target.value)}
            placeholder="例如：扶莹莹"
            className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
          />
        </div>
      </div>

      <div>
        <label className="text-xs text-stone-600 block mb-1">婚礼时间与农历</label>
        <input
          type="text"
          value={formData.date}
          onChange={(e) => handleChange('date', e.target.value)}
          placeholder="例如：2026.11.13 农历十月初五"
          className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
        />
        <p className="text-[10px] text-stone-400 mt-1">前台倒计时会自动解析此日期（格式：YYYY.MM.DD）</p>
      </div>

      <div>
        <label className="text-xs text-stone-600 block mb-1">典礼举办地点</label>
        <input
          type="text"
          value={formData.venue}
          onChange={(e) => handleChange('venue', e.target.value)}
          placeholder="例如：安阳市汤阴县中翊酒店水晶厅"
          className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
        />
      </div>

      <div>
        <label className="text-xs text-stone-600 block mb-1">核心爱情寄语</label>
        <input
          type="text"
          value={formData.quote}
          onChange={(e) => handleChange('quote', e.target.value)}
          placeholder="例如：执子之手，与子偕老"
          className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
        />
      </div>

      <div>
        <label className="text-xs text-stone-600 block mb-1">誓词片段 / 浪漫致辞</label>
        <textarea
          rows={3}
          value={formData.vowSnippet}
          onChange={(e) => handleChange('vowSnippet', e.target.value)}
          placeholder="例如：愿以柴米油盐之温情，共度往后每一个日出日落。"
          className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A] resize-none"
        />
      </div>

      <div className="pt-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setFormData({ ...INITIAL_COUPLE })}
          className="text-[11px] text-stone-400 hover:text-stone-700 flex items-center gap-1"
        >
          <RotateCcw size={11} />
          填入默认值
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition-colors flex items-center gap-1.5 disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Loader2 size={13} className="animate-spin text-[#E3C98F]" />
              <span>正在保存...</span>
            </>
          ) : (
            <>
              <Check size={13} className="text-[#E3C98F]" />
              <span>保存资料至数据库</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};