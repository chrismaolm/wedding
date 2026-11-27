import React, { useState } from 'react';
import { Heart, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { adminLogin } from '../utils/adminApi.ts';

interface AdminLoginScreenProps {
  onLoggedIn: (username: string) => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ onLoggedIn }) => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError('');
    setIsSubmitting(true);
    try {
      const result = await adminLogin(username.trim(), password);
      onLoggedIn(result.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请稍后重试');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-10 relative overflow-hidden">
      {/* 背景光晕装饰 */}
      <div className="absolute -top-32 -left-24 w-80 h-80 rounded-full bg-amber-100/60 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-rose-100/50 blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm relative z-10">
        {/* 标题 */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-white border border-[#E8DCC4] shadow-sm mb-4">
            <Heart size={22} className="text-[#C9A86A] fill-[#C9A86A]/20" />
          </div>
          <h1 className="font-serif-luxury text-2xl font-semibold text-stone-900 tracking-wide">
            婚礼相册
          </h1>
          <p className="font-art-serif text-xs text-stone-500 tracking-[0.35em] mt-2">
            后 台 管 理 系 统
          </p>
        </div>

        {/* 登录卡片 */}
        <form
          onSubmit={handleSubmit}
          className="bg-white/90 backdrop-blur rounded-3xl border border-stone-200/80 shadow-xl shadow-stone-200/40 p-7 space-y-5"
        >
          <div>
            <label className="text-xs text-stone-600 block mb-1.5">管理员账号</label>
            <div className="relative">
              <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="请输入管理员账号"
                className="w-full text-sm border border-stone-200 bg-stone-50/60 rounded-xl pl-10 pr-3 py-3 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A] focus:border-[#C9A86A] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-stone-600 block mb-1.5">登录密码</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="请输入登录密码"
                className="w-full text-sm border border-stone-200 bg-stone-50/60 rounded-xl pl-10 pr-10 py-3 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#C9A86A] focus:border-[#C9A86A] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !username.trim() || !password}
            className="w-full py-3 rounded-xl bg-stone-900 text-white text-sm font-medium tracking-wider hover:bg-stone-800 active:scale-[0.99] transition-all disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>正在登录...</span>
              </>
            ) : (
              <>
                <span>登录后台</span>
                <ArrowRight size={15} className="text-[#C9A86A]" />
              </>
            )}
          </button>

          <p className="text-[11px] text-stone-400 text-center leading-relaxed">
            此入口仅供新人管理相册使用
            <br />
            请妥善保管后台账号与密码
          </p>
        </form>

        <p className="text-center text-[10px] text-stone-400 mt-8 font-art-serif tracking-widest">
          执子之手 · 与子偕老
        </p>
      </div>
    </div>
  );
};