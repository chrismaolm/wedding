import React, { useState, useEffect } from 'react';

interface WeddingCountdownProps {
  targetDate?: string;
  className?: string;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

export const WeddingCountdown: React.FC<WeddingCountdownProps> = ({
  targetDate = '2026-11-13T11:58:00+08:00',
  className = '',
}) => {
  const calculateTimeRemaining = (): TimeRemaining => {
    const target = new Date(targetDate).getTime();
    const now = new Date().getTime();
    const diff = target - now;

    if (diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return { days, hours, minutes, seconds, isPast: false };
  };

  const [timeLeft, setTimeLeft] = useState<TimeRemaining>(calculateTimeRemaining);

  useEffect(() => {
    // Run immediately then tick every second
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeRemaining());
    }, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  const padZero = (num: number) => num.toString().padStart(2, '0');

  // 婚礼已结束后不再展示「新婚之喜」等提示
  if (timeLeft.isPast) return null;

  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      <div className="flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 rounded-full wedding-glass border border-amber-200/45 shadow-2xs backdrop-blur-md">
        {/* Subtle gold label */}
        <span className="font-art-serif text-[11px] sm:text-xs text-[#9B804E] tracking-wider font-medium pr-0.5">
          距婚礼
        </span>

        {/* Days */}
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-stone-800">
            {timeLeft.days}
          </span>
          <span className="font-art-serif text-[10px] sm:text-[11px] text-stone-500">天</span>
        </div>

        <span className="text-amber-300/80 text-[10px] select-none">·</span>

        {/* Hours */}
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-stone-800">
            {padZero(timeLeft.hours)}
          </span>
          <span className="font-art-serif text-[10px] sm:text-[11px] text-stone-500">时</span>
        </div>

        <span className="text-amber-300/80 text-[10px] select-none">·</span>

        {/* Minutes */}
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-stone-800">
            {padZero(timeLeft.minutes)}
          </span>
          <span className="font-art-serif text-[10px] sm:text-[11px] text-stone-500">分</span>
        </div>

        <span className="text-amber-300/80 text-[10px] select-none">·</span>

        {/* Seconds */}
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-rose-600">
            {padZero(timeLeft.seconds)}
          </span>
          <span className="font-art-serif text-[10px] sm:text-[11px] text-stone-500">秒</span>
        </div>
      </div>
    </div>
  );
};
