import React from 'react';
import { CoupleInfo } from '../types/wedding.ts';

interface InitialLoadingScreenProps {
  isLoading: boolean;
  isExiting: boolean;
  progress: number;
  couple: CoupleInfo;
}

export const InitialLoadingScreen: React.FC<InitialLoadingScreenProps> = ({
  isLoading,
  isExiting,
  progress,
  couple,
}) => {
  if (!isLoading) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center select-none bg-[#FAF8F5] transition-all duration-800 ease-out ${
        isExiting
          ? 'opacity-0 scale-[1.02] filter blur-[6px] pointer-events-none'
          : 'opacity-100 scale-100 filter blur-none'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(201, 168, 106, 0.09) 0%, rgba(250, 248, 245, 0.98) 72%)',
      }}
      aria-live="polite"
      aria-busy={!isExiting}
    >
      {/* Delicate floating background glow elements */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-rose-100/35 filter blur-3xl" />
        <div className="absolute bottom-1/3 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-amber-100/25 filter blur-3xl" />
      </div>

      {/* Main Content Box */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center max-w-sm">
        {/* Minimalist Interlocking Golden Rings Emblem */}
        <div className="relative w-16 h-12 mb-6 flex items-center justify-center">
          <svg
            className="w-16 h-12 text-[#C9A86A] overflow-visible drop-shadow-xs"
            viewBox="0 0 64 48"
            fill="none"
            stroke="currentColor"
          >
            {/* Left Ring */}
            <circle
              cx="26"
              cy="24"
              r="15"
              strokeWidth="1.2"
              className="animate-pulse"
              style={{ animationDuration: '3s' }}
            />
            {/* Right Ring */}
            <circle
              cx="38"
              cy="24"
              r="15"
              strokeWidth="1.2"
              strokeDasharray="94"
              strokeDashoffset={Math.max(0, 94 - (progress / 100) * 94)}
              className="transition-all duration-300 ease-out"
            />
            {/* Subtle Diamond Sparkle at Intersection */}
            <circle
              cx="32"
              cy="13.5"
              r="1.8"
              fill="#C9A86A"
              className="animate-ping opacity-75"
              style={{ animationDuration: '2.4s' }}
            />
            <circle cx="32" cy="13.5" r="1.5" fill="#D4AF37" />
          </svg>
        </div>

        {/* Couple Names */}
        <div className="flex items-center justify-center gap-3">
          <span className="font-art-serif text-2xl sm:text-3xl font-normal tracking-[0.14em] text-stone-900 leading-none">
            {couple.partner1 || '毛路明'}
          </span>
          <span className="font-serif-luxury text-xl sm:text-2xl italic text-[#C9A86A] font-light leading-none">
            &amp;
          </span>
          <span className="font-art-serif text-2xl sm:text-3xl font-normal tracking-[0.14em] text-stone-900 leading-none">
            {couple.partner2 || '扶莹莹'}
          </span>
        </div>

        {/* Poetic Motto */}
        <p className="font-art-serif text-xs text-stone-500 tracking-[0.3em] mt-3 uppercase">
          {couple.quote ? couple.quote.replace(/[，,]/g, ' · ') : '执子之手 · 与子偕老'}
        </p>

        {/* Minimalist Hairline Progress Bar */}
        <div className="w-36 mt-8 flex flex-col items-center">
          <div className="w-full h-[1.5px] bg-stone-200/80 rounded-full overflow-hidden relative">
            <div
              className="h-full bg-gradient-to-r from-[#D4AF37] via-[#C9A86A] to-[#E5C178] rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(201,168,106,0.5)]"
              style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
            />
          </div>

          {/* Discreet Monospaced / Serif Loading Hint */}
          <div className="flex items-center justify-between w-full mt-2.5 px-0.5">
            <span className="font-art-serif text-[10px] text-stone-400 tracking-widest uppercase">
              {progress < 100 ? '时光初启 · 光影载入' : '浪漫启幕'}
            </span>
            <span className="font-serif-luxury text-[10px] text-[#C9A86A] tracking-wider font-medium">
              {Math.min(100, Math.round(progress))}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
