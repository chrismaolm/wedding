import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PhotoItem } from '../types/wedding.ts';
import confetti from 'canvas-confetti';
import { Heart, Sparkles } from 'lucide-react';

interface UmbrellaCarouselProps {
  photos: PhotoItem[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
  onPhotoClick?: (photo: PhotoItem) => void;
  onLikePhoto: (photoId: string) => void;
  autoPlayInterval?: number; // 3600ms default
}

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
}

interface CardPhotoWithLoaderProps {
  url: string;
  alt?: string;
  isCenter: boolean;
  quote?: string;
}

const CardPhotoWithLoader: React.FC<CardPhotoWithLoaderProps> = ({
  url,
  alt = '婚纱照',
  isCenter,
  quote,
}) => {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let isCurrent = true;
    setIsLoaded(false);
    setHasError(false);

    // 1. Immediate check if already completed in browser memory
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
      return;
    }

    // 2. Try native asynchronous decode
    if (imgRef.current && typeof imgRef.current.decode === 'function') {
      imgRef.current
        .decode()
        .then(() => {
          if (isCurrent) setIsLoaded(true);
        })
        .catch(() => {
          // Decoding error or aborted, fall back to onLoad
        });
    }

    // 3. Robust safety timer: guarantee image displays after brief timeout so it never hangs
    const timer = setTimeout(() => {
      if (isCurrent && !hasError) {
        setIsLoaded(true);
      }
    }, 650);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [url]);

  return (
    <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-stone-100/60 border border-white/40 shadow-inner group">
      {/* Exquisite Loading Skeleton & Animation (Visible when image has not yet loaded) */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-[#FAF8F5] via-[#F4EDE5] to-[#EAE0D5] overflow-hidden select-none">
          {/* Dynamic Light Shimmer Wave Traversing Across */}
          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent pointer-events-none" />

          {/* Warm Champagne Glow */}
          <div className="absolute w-28 h-28 rounded-full bg-amber-200/25 filter blur-xl animate-pulse" />

          {/* Center Luxury Emblem & Animation */}
          <div className="relative z-10 flex flex-col items-center justify-center gap-2.5 px-3 text-center">
            <div className="relative flex items-center justify-center">
              <div
                className="absolute w-11 h-11 rounded-full bg-[#C9A86A]/20 animate-ping"
                style={{ animationDuration: '2.6s' }}
              />
              <div className="w-10 h-10 rounded-full bg-white/90 border border-amber-200/80 shadow-xs flex items-center justify-center text-[#C9A86A]">
                <Sparkles size={17} className="animate-spin-slow text-[#C9A86A]" />
              </div>
            </div>

            {/* Pulsing Dots */}
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A86A] animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A86A]/75 animate-bounce" style={{ animationDelay: '160ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A86A]/45 animate-bounce" style={{ animationDelay: '320ms' }} />
            </div>

            <span className="font-art-serif text-[11px] text-stone-400 tracking-[0.2em] select-none">
              光影载入中...
            </span>
          </div>
        </div>
      )}

      {/* Main Image with Smooth Fade-In and Ref Callback */}
      <img
        ref={(node) => {
          imgRef.current = node;
          if (node && node.complete && node.naturalWidth > 0 && !isLoaded) {
            setIsLoaded(true);
          }
        }}
        src={url}
        alt={alt}
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setHasError(true);
          setIsLoaded(true);
        }}
        className={`w-full h-full object-cover pointer-events-none select-none transition-all duration-700 group-hover:scale-105 ${
          isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
        }`}
        loading="eager"
      />

      {/* Error Fallback */}
      {hasError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-stone-100/90 text-stone-400 p-4 text-center">
          <Heart size={20} className="text-rose-300 mb-1" />
          <span className="font-art-serif text-xs text-stone-400">美好时光载入中</span>
        </div>
      )}

      {/* Scrim Overlay */}
      <div
        className={`absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none transition-opacity duration-600 ease-out ${
          isCenter && isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Bottom Love Quote Overlay: Only romantic quote is preserved */}
      <div
        className={`absolute bottom-0 inset-x-0 p-3 sm:p-3.5 pb-3.5 text-center transition-opacity duration-600 ease-out flex flex-col items-center justify-end ${
          isCenter && isLoaded ? 'opacity-100 delay-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <p className="font-art-serif text-xs sm:text-[13px] text-white/95 tracking-[0.14em] leading-relaxed drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] px-1 select-none">
          {quote || '愿执子之手，与子偕老，此生共白头'}
        </p>
      </div>
    </div>
  );
};

export const UmbrellaCarousel: React.FC<UmbrellaCarouselProps> = ({
  photos,
  currentIndex,
  onIndexChange,
  onLikePhoto,
  autoPlayInterval = 4200,
}) => {
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);

  const startXRef = useRef<number>(0);
  const currentDragRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const lastTapTimeRef = useRef<number>(0);

  const totalPhotos = photos.length;

  // Auto-rotation from right to left
  useEffect(() => {
    if (isDragging || isHovered || totalPhotos <= 1) return;

    const timer = setInterval(() => {
      onIndexChange((currentIndex + 1) % totalPhotos);
    }, autoPlayInterval);

    return () => clearInterval(timer);
  }, [currentIndex, isDragging, isHovered, totalPhotos, autoPlayInterval, onIndexChange]);

  // Trigger double-click/double-tap confetti fireworks
  const triggerDoubleTapConfetti = (clientX: number, clientY: number, photoId: string) => {
    onLikePhoto(photoId);

    // Calculate normalized coordinates for confetti
    const normX = Math.max(0.1, Math.min(0.9, clientX / window.innerWidth));
    const normY = Math.max(0.1, Math.min(0.9, clientY / window.innerHeight));

    confetti({
      particleCount: 50,
      spread: 75,
      origin: { x: normX, y: normY },
      colors: ['#E8D5CE', '#C9A86A', '#FF4D6D', '#FFFFFF', '#D4AF37'],
      disableForReducedMotion: true,
    });

    // Add blooming heart effect at coordinate
    const newHeart: FloatingHeart = {
      id: Date.now() + Math.random(),
      x: clientX,
      y: clientY,
    };
    setFloatingHearts((prev) => [...prev, newHeart]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== newHeart.id));
    }, 1000);
  };

  // Pointer drag handling
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    setIsDragging(true);
    startXRef.current = e.clientX;
    currentDragRef.current = 0;
    dragStartTimeRef.current = Date.now();
    setDragOffset(0);

    if (e.currentTarget instanceof HTMLElement) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = e.clientX - startXRef.current;
    currentDragRef.current = deltaX;
    setDragOffset(deltaX);
  };

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging) return;
      setIsDragging(false);

      const deltaX = currentDragRef.current;
      const deltaTime = Date.now() - dragStartTimeRef.current;
      const velocity = Math.abs(deltaX) / Math.max(1, deltaTime);

      // Swipe threshold: 38px or quick flick
      const threshold = 38;
      const isQuickSwipe = velocity > 0.3 && Math.abs(deltaX) > 18;

      if (deltaX < -threshold || (isQuickSwipe && deltaX < 0)) {
        // Swiped left -> Next photo (right to left movement)
        onIndexChange((currentIndex + 1) % totalPhotos);
      } else if (deltaX > threshold || (isQuickSwipe && deltaX > 0)) {
        // Swiped right -> Previous photo
        onIndexChange((currentIndex - 1 + totalPhotos) % totalPhotos);
      }

      setDragOffset(0);
      currentDragRef.current = 0;

      if (e.currentTarget instanceof HTMLElement) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
    },
    [isDragging, currentIndex, totalPhotos, onIndexChange]
  );

  const handlePointerCancel = (e: React.PointerEvent) => {
    setIsDragging(false);
    setDragOffset(0);
    currentDragRef.current = 0;
    if (e.currentTarget instanceof HTMLElement) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  // Handle card click or double-tap detection
  const handleCardInteraction = (
    e: React.MouseEvent,
    photo: PhotoItem,
    index: number,
    isCenter: boolean
  ) => {
    // If was dragging significantly, ignore click
    if (Math.abs(currentDragRef.current) > 8) return;

    const now = Date.now();
    const isDoubleTap = now - lastTapTimeRef.current < 320;
    lastTapTimeRef.current = now;

    if (isDoubleTap) {
      // Trigger double-click fireworks animation!
      triggerDoubleTapConfetti(e.clientX, e.clientY, photo.id);
    } else {
      if (!isCenter) {
        // Click on side card brings it to front
        onIndexChange(index);
      }
    }
  };

  // Calculate circular offset distance between photo index and current index
  const getRelativeIndex = (index: number) => {
    let diff = index - currentIndex;
    while (diff > totalPhotos / 2) diff -= totalPhotos;
    while (diff < -totalPhotos / 2) diff += totalPhotos;
    return diff;
  };

  // Base resting geometry for a poker card at stepped layer offset `diff`
  const getBaseTransform = (diff: number) => {
    const sign = diff >= 0 ? 1 : -1;
    const abs = Math.abs(diff);

    let translateX = 0;
    let rotateZ = 0;
    let translateY = 0;
    let scale = 1.0;
    let zIndex = 100;

    if (abs === 0) {
      // Top card: perfectly centered, flat, crisp, top-most layer
      translateX = 0;
      rotateZ = 0;
      translateY = 0;
      scale = 1.0;
      zIndex = 100;
    } else {
      // Cascading poker stack: tightened horizontal offset so side cards are not truncated at viewport edges
      if (abs === 1) {
        translateX = sign * 23;
        rotateZ = sign * 2.4;
        translateY = 3.5;
        scale = 0.96;
      } else if (abs === 2) {
        translateX = sign * 46;
        rotateZ = sign * 4.6;
        translateY = 7.5;
        scale = 0.92;
      } else if (abs === 3) {
        translateX = sign * 66;
        rotateZ = sign * 6.8;
        translateY = 12;
        scale = 0.88;
      } else {
        translateX = sign * (66 + (abs - 3) * 18);
        rotateZ = sign * (6.8 + (abs - 3) * 2.0);
        translateY = 12 + (abs - 3) * 5;
        scale = Math.max(0.8, 0.88 - (abs - 3) * 0.04);
      }

      // Strict Occlusion Hierarchy:
      // Top active card = 100
      // Upcoming cards to the right (+1, +2, +3...) = 90, 80, 70...
      // Swiped cards stacked underneath on the left (-1, -2, -3...) = 85, 75, 65...
      if (sign > 0) {
        zIndex = Math.max(10, 90 - (abs - 1) * 10);
      } else {
        zIndex = Math.max(10, 85 - (abs - 1) * 10);
      }
    }

    return { translateX, rotateZ, translateY, scale, zIndex };
  };

  // Playing card corner ranks: A, 2, 3, 4, 5... K
  const getCardRank = (index: number) => {
    const ranks = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5'];
    return ranks[index % ranks.length];
  };

  if (totalPhotos === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-80 text-stone-500">
        <p className="text-sm">尚未添加婚礼照片</p>
      </div>
    );
  }

  return (
    <div
      className="relative w-full flex flex-col items-center select-none overflow-visible py-1"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Floating Hearts from Double Tap */}
      {floatingHearts.map((h) => (
        <div
          key={h.id}
          className="fixed pointer-events-none z-50 animate-out fade-out slide-out-to-top-12 duration-700"
          style={{ left: h.x - 14, top: h.y - 14 }}
        >
          <Heart size={28} className="fill-rose-500 text-rose-500 drop-shadow-md" />
        </div>
      ))}

      {/* Poker Deck Cascade Carousel Stage */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="relative w-full max-w-md h-[415px] sm:h-[455px] flex items-center justify-center cursor-grab active:cursor-grabbing touch-pan-y-custom"
      >
        {photos.map((photo, index) => {
          const diff = getRelativeIndex(index);
          const absDiff = Math.abs(diff);

          // Only render visible cards in stack (up to 3-4 layers on each side)
          if (absDiff > 3) return null;

          // Compute dynamic card transform based on drag state or resting deck stack
          let { translateX, rotateZ, translateY, scale, zIndex } = getBaseTransform(diff);
          let isElevated = false;

          if (isDragging && dragOffset !== 0) {
            const dragDistance = dragOffset;
            const progress = Math.min(1, Math.abs(dragDistance) / 180);

            if (dragDistance < 0) {
              // Dragging left (dealing top card off the deck)
              if (diff === 0) {
                translateX = dragDistance * 0.92;
                rotateZ = dragDistance * 0.045;
                translateY = Math.abs(dragDistance) * 0.04;
                zIndex = 110;
                isElevated = true;
              } else if (diff === 1) {
                // Card underneath smoothly rises to become new top card
                const target = getBaseTransform(0);
                const current = getBaseTransform(1);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 98;
              } else if (diff === 2) {
                const target = getBaseTransform(1);
                const current = getBaseTransform(2);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 88;
              } else if (diff === 3) {
                const target = getBaseTransform(2);
                const current = getBaseTransform(3);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 78;
              } else if (diff === -1) {
                // Swiped card tucks deeper into the swiped stack
                const target = getBaseTransform(-2);
                const current = getBaseTransform(-1);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 80;
              }
            } else {
              // Dragging right (pulling swiped card back onto top)
              if (diff === -1) {
                const baseNeg1 = getBaseTransform(-1);
                translateX = baseNeg1.translateX + dragDistance * 0.92;
                rotateZ = baseNeg1.rotateZ + progress * Math.abs(baseNeg1.rotateZ);
                scale = 0.96 + 0.04 * progress;
                zIndex = 110;
                isElevated = true;
              } else if (diff === 0) {
                const target = getBaseTransform(1);
                const current = getBaseTransform(0);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 95;
              } else if (diff === 1) {
                const target = getBaseTransform(2);
                const current = getBaseTransform(1);
                translateX = current.translateX + (target.translateX - current.translateX) * progress;
                rotateZ = current.rotateZ + (target.rotateZ - current.rotateZ) * progress;
                translateY = current.translateY + (target.translateY - current.translateY) * progress;
                scale = current.scale + (target.scale - current.scale) * progress;
                zIndex = 85;
              }
            }
          }

          const isCenter = diff === 0 && Math.abs(dragOffset) < 30;

          // Crisp rendering: visible cards have 0 blur and 1 opacity so each photo strip is clear!
          let opacity = 1.0;
          let blurPx = 0;
          if (absDiff === 3) {
            opacity = 0.92;
          }

          const cardRank = getCardRank(index);

          // Authentic poker card shadow with translucent glass edge
          let shadowStyle =
            '0 12px 28px -6px rgba(35, 20, 15, 0.2), 0 2px 8px -2px rgba(35, 20, 15, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.45)';
          if (isElevated) {
            shadowStyle =
              '0 30px 60px -12px rgba(30, 20, 15, 0.3), 0 6px 18px -3px rgba(30, 20, 15, 0.12), inset 0 0 0 1px rgba(255, 255, 255, 0.6)';
          } else if (isCenter) {
            shadowStyle =
              '0 22px 46px -10px rgba(35, 20, 15, 0.25), 0 4px 12px -2px rgba(35, 20, 15, 0.1), inset 0 0 0 1px rgba(255, 255, 255, 0.55)';
          }

          return (
            <div
              key={photo.id}
              onClick={(e) => handleCardInteraction(e, photo, index, isCenter)}
              onDoubleClick={(e) => triggerDoubleTapConfetti(e.clientX, e.clientY, photo.id)}
              className={`absolute top-3 w-[228px] sm:w-[256px] bg-white/28 backdrop-blur-xl border border-white/50 rounded-2xl p-1.5 sm:p-2 select-none ${
                isDragging
                  ? 'transition-none'
                  : 'transition-[transform,opacity,box-shadow] duration-750 ease-[cubic-bezier(0.22,1,0.36,1)]'
              }`}
              style={{
                transformOrigin: '50% 105%',
                transform: `translateX(${translateX}px) translateY(${translateY}px) rotateZ(${rotateZ}deg) scale(${scale})`,
                zIndex,
                opacity,
                filter: blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                boxShadow: shadowStyle,
                willChange: 'transform, opacity',
                WebkitBackfaceVisibility: 'hidden',
                backfaceVisibility: 'hidden',
              }}
            >
              {/* Poker Card Outer Frame & Indices */}
              <div className="relative w-full h-full flex flex-col">
                {/* Top Corner Poker Rank Mark (Only Top-Left poker letter/suit is displayed) */}
                <div className="flex items-center justify-between pb-1 px-1 text-stone-700">
                  <div className="flex items-center gap-1 font-serif-luxury font-bold text-xs text-rose-600 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)] min-w-[28px]">
                    <Heart size={11} className="fill-rose-600 text-rose-600" />
                    <span>{cardRank}</span>
                  </div>
                  <span className="font-serif-luxury text-[10px] tracking-widest text-stone-600 font-medium drop-shadow-[0_1px_1px_rgba(255,255,255,0.6)]">
                    M &amp; F · WEDDING
                  </span>
                  {/* Top-right corner poker badge omitted per requirement */}
                  <div className="min-w-[28px]" />
                </div>

                {/* Inner Picture Window with Exquisite Loading Animation & Smooth Fade-in */}
                <CardPhotoWithLoader
                  url={photo.url}
                  alt={photo.title}
                  isCenter={isCenter}
                  quote={photo.quote || photo.caption}
                />

                {/* Bottom Corner Poker Index (Bottom-Right poker letter/suit displayed) */}
                <div className="flex items-center justify-between pt-1 px-1 text-stone-700">
                  <span className="text-[9px] text-stone-600 font-serif-luxury tracking-wider drop-shadow-[0_1px_1px_rgba(255,255,255,0.6)]">
                    LOVE STORY
                  </span>
                  <div className="flex items-center gap-1 font-serif-luxury font-bold text-xs text-rose-600 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]">
                    <span>{cardRank}</span>
                    <Heart size={11} className="fill-rose-600 text-rose-600" />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
