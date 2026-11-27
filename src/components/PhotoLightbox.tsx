import React, { useEffect, useState, useRef } from 'react';
import { PhotoItem } from '../types/wedding.ts';
import confetti from 'canvas-confetti';
import { X, ChevronLeft, ChevronRight, Heart, MapPin, Calendar, Sparkles } from 'lucide-react';

interface PhotoLightboxProps {
  photos: PhotoItem[];
  initialIndex: number;
  onClose: () => void;
  onLikePhoto: (photoId: string) => void;
  onShareWeChat?: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  initialIndex,
  onClose,
  onLikePhoto,
  onShareWeChat,
}) => {
  const [index, setIndex] = useState<number>(initialIndex);
  const [touchStartX, setTouchStartX] = useState<number>(0);
  const [touchStartY, setTouchStartY] = useState<number>(0);
  const [isLikedRecently, setIsLikedRecently] = useState<boolean>(false);

  const photo = photos[index];
  const total = photos.length;

  // Keyboard navigation & Esc to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') setIndex((prev) => (prev - 1 + total) % total);
      if (e.key === 'ArrowRight') setIndex((prev) => (prev + 1) % total);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [total, onClose]);

  // Touch swipe support for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    const deltaY = e.changedTouches[0].clientY - touchStartY;

    // Horizontal swipe: > 45px
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) {
        // Next
        setIndex((prev) => (prev + 1) % total);
      } else {
        // Prev
        setIndex((prev) => (prev - 1 + total) % total);
      }
    } else if (deltaY > 80 && Math.abs(deltaY) > Math.abs(deltaX)) {
      // Swipe down to dismiss
      onClose();
    }
  };

  const triggerBlessingConfetti = () => {
    onLikePhoto(photo.id);
    setIsLikedRecently(true);
    setTimeout(() => setIsLikedRecently(false), 800);

    // Rose gold & blush romantic wedding confetti
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#E8D5CE', '#C9A86A', '#FFD1DC', '#FFFFFF'],
      disableForReducedMotion: true,
    });
  };

  if (!photo) return null;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between select-none animate-in fade-in duration-300"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between px-6 py-4 z-10">
        <div className="flex items-center gap-2 text-white/80">
          <span className="font-serif-luxury tracking-widest text-xs">
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <span className="text-white/40">·</span>
          <span className="text-xs font-serif-luxury truncate max-w-[200px] text-white/90">
            {photo.title}
          </span>
        </div>

        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition-colors"
          aria-label="关闭全屏"
        >
          <X size={20} />
        </button>
      </div>

      {/* Main Image Viewport */}
      <div className="relative flex-1 flex items-center justify-center p-4 overflow-hidden">
        <img
          key={photo.id}
          src={photo.url}
          alt={photo.title}
          className="max-h-full max-w-full object-contain rounded-lg shadow-2xl transition-opacity duration-300"
        />

        {/* Desktop / Tablet Navigation Arrows */}
        <button
          onClick={() => setIndex((prev) => (prev - 1 + total) % total)}
          className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center backdrop-blur-sm transition-all"
          aria-label="上一张照片"
        >
          <ChevronLeft size={24} />
        </button>
        <button
          onClick={() => setIndex((prev) => (prev + 1) % total)}
          className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center backdrop-blur-sm transition-all"
          aria-label="下一张照片"
        >
          <ChevronRight size={24} />
        </button>
      </div>

      {/* Bottom Metadata & Blessing Bar */}
      <div className="p-6 bg-gradient-to-t from-black/90 via-black/60 to-transparent text-white z-10 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif-luxury text-xl font-medium tracking-wide">
              {photo.title}
            </h2>
            {photo.caption && (
              <p className="font-serif-luxury italic text-stone-300 text-xs sm:text-sm mt-1 leading-relaxed">
                {photo.caption}
              </p>
            )}
          </div>

          {/* Blessing Reaction Button */}
          <button
            onClick={triggerBlessingConfetti}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border transition-all shrink-0 ${
              isLikedRecently
                ? 'scale-110 bg-rose-600 border-rose-500 text-white'
                : 'bg-white/15 border-white/20 text-white hover:bg-white/25 active:scale-95'
            }`}
          >
            <Heart size={14} className={photo.likes > 0 ? 'fill-rose-400 text-rose-400' : ''} />
            <span className="text-xs font-sans-clean tabular-nums">{photo.likes} 祝福</span>
            <Sparkles size={12} className="text-amber-300" />
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs text-white/50 pt-1 border-t border-white/10">
          {photo.location && (
            <span className="flex items-center gap-1">
              <MapPin size={12} className="text-[#C9A86A]" />
              <span>{photo.location}</span>
            </span>
          )}
          {photo.date && (
            <span className="flex items-center gap-1">
              <Calendar size={12} className="text-[#C9A86A]" />
              <span>{photo.date}</span>
            </span>
          )}
          {onShareWeChat && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onShareWeChat();
              }}
              className="flex items-center gap-1 text-[#C9A86A] hover:underline"
            >
              <span>发朋友圈</span>
            </button>
          )}
          <span className="ml-auto text-[11px] text-white/40">下滑或轻触右上角关闭</span>
        </div>
      </div>
    </div>
  );
};
