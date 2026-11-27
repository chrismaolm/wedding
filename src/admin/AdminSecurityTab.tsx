import React, { useState } from 'react';
import { ShieldCheck, KeyRound, Check, X, Loader2, Info } from 'lucide-react';
import { adminChangePassword } from '../utils/adminApi.ts';

interface AdminSecurityTabProps {
  username: string;
}

export const AdminSecurityTab: React.FC<AdminSecurityTabProps> = ({ username }) => {
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setStatusMessage('');
    setErrorMessage('');

    if (newPassword.length < 6) {
      setErrorMessage('新密码长度至少 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('两次输入的新密码不一致');
      return;
    }

    setIsSaving(true);
    try {
      await adminChangePassword(currentPassword, newPassword);
      setStatusMessage('密码修改成功，其他设备上的登录已全部失效');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      window.setTimeout(() => setStatusMessage(''), 5000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '修改失败，请稍后重试');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5">
        <h4 className="text-sm font-medium text-stone-800 flex items-center gap-1.5">
          <ShieldCheck size={15} className="text-[#C9A86A]" />
          账号安全
        </h4>
        <div className="mt-3 p-3 rounded-xl bg-stone-50 border border-stone-200/70 text-xs text-stone-600 flex items-start gap-2">
          <Info size={14} className="text-stone-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            当前登录账号：<span className="font-medium text-stone-800">{username}</span>
            <br />
            修改密码后，所有设备上的旧登录将自动失效；初始账号密码可在后端
            <code className="mx-1 px-1 py-0.5 rounded bg-stone-200/70 text-[10px]">backend/.env</code>
            的 ADMIN_USERNAME / ADMIN_INITIAL_PASSWORD 中修改（仅首次启动创建时生效）。
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 space-y-4"
      >
        <h4 className="text-sm font-medium text-stone-800 flex items-center gap-1.5">
          <KeyRound size={15} className="text-[#C9A86A]" />
          修改登录密码
        </h4>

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

        <div>
          <label className="text-xs text-stone-600 block mb-1">当前密码</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="请输入当前登录密码"
            className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-stone-600 block mb-1">新密码（至少 6 位）</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="请输入新密码"
              className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
            />
          </div>
          <div>
            <label className="text-xs text-stone-600 block mb-1">确认新密码</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="请再次输入新密码"
              className="w-full text-sm border border-stone-200 bg-stone-50/50 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSaving || !currentPassword || !newPassword || !confirmPassword}
            className="px-6 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition-colors flex items-center gap-1.5 disabled:opacity-40"
          >
            {isSaving ? (
              <>
                <Loader2 size={13} className="animate-spin text-[#E3C98F]" />
                <span>正在修改...</span>
              </>
            ) : (
              <>
                <Check size={13} className="text-[#E3C98F]" />
                <span>确认修改密码</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};