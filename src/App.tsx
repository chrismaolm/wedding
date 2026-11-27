/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Share2 } from 'lucide-react';
import { PhotoItem, CoupleInfo, MusicTrackConfig } from './types/wedding.ts';
import { INITIAL_PHOTOS, INITIAL_COUPLE } from './data/initialData.ts';
import {
  loadPhotos,
  loadCoupleInfo,
  loadCoupleLocally,
  saveCoupleLocally,
  fetchServerWeddingData,
  syncPhotoLike,
  loadMusicSettings,
  saveMusicSettings,
} from './utils/storage.ts';
import { setupWeChatShare } from './utils/wechatShare.ts';
import { UmbrellaCarousel } from './components/UmbrellaCarousel.tsx';
import { MusicPlayer } from './components/MusicPlayer.tsx';
import { WeChatShareModal } from './components/WeChatShareModal.tsx';
import { PetalShowerCanvas } from './components/PetalShowerCanvas.tsx';
import { WeddingCountdown } from './components/WeddingCountdown.tsx';
import { InitialLoadingScreen } from './components/InitialLoadingScreen.tsx';

// 从婚礼日期文案 (如 "2026.11.13 农历十月初五") 解析倒计时目标时间
function getCountdownTarget(coupleDate: string): string {
  const match = coupleDate?.match(/(\d{4})\s*[.\-/年]\s*(\d{1,2})\s*[.\-/月]\s*(\d{1,2})/);
  if (!match) return '2026-11-13T11:58:00+08:00';
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T11:58:00+08:00`;
}

export default function App() {
  const [photos, setPhotos] = useState<PhotoItem[]>(INITIAL_PHOTOS);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [coupleInfo, setCoupleInfo] = useState<CoupleInfo>(INITIAL_COUPLE);
  const [musicConfig, setMusicConfig] = useState<MusicTrackConfig>(loadMusicSettings());

  // Initial loading and graceful fade-in transition state
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(20);

  // UI state
  const [showWeChatShare, setShowWeChatShare] = useState<boolean>(false);

  // Initialize data from storage and preload key photo assets
  useEffect(() => {
    let isCancelled = false;
    const startTime = Date.now();

    // 1. Initial quick synchronous load from local storage
    const loadedCouple = loadCoupleInfo();
    setCoupleInfo(loadedCouple);

    // 2. Load from IndexedDB local database immediately for maximum reliability
    loadCoupleLocally().then((localDbCouple) => {
      if (localDbCouple && !isCancelled) {
        setCoupleInfo(localDbCouple);
      }
    });

    // 3. Listen to runtime couple updates across components
    const handleCoupleUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<CoupleInfo>;
      if (customEvent.detail && !isCancelled) {
        setCoupleInfo(customEvent.detail);
      }
    };
    window.addEventListener('wedding_couple_updated', handleCoupleUpdated);

    // Subtle, organic progress increment
    const progressInterval = window.setInterval(() => {
      setLoadingProgress((prev) => {
        if (prev < 82) return prev + Math.floor(Math.random() * 12 + 6);
        return prev;
      });
    }, 120);

    const initData = async () => {
      try {
        // Fetch server/MySQL state in parallel
        const serverDataPromise = fetchServerWeddingData();
        const stored = await loadPhotos();
        const activePhotos = stored && stored.length > 0 ? stored : INITIAL_PHOTOS;
        if (!isCancelled) {
          setPhotos(activePhotos);
        }

        // Check server data for latest couple profile & music config
        const serverData = await serverDataPromise;
        if (serverData?.couple && !isCancelled) {
          setCoupleInfo(serverData.couple);
          await saveCoupleLocally(serverData.couple);
        }
        if (serverData?.music && !isCancelled) {
          setMusicConfig(serverData.music);
          saveMusicSettings(serverData.music);
        }

        // Preload first 3 photo images into browser cache with strict 1.2s timeout safeguard
        const photosToPreload = activePhotos.slice(0, 3);
        await Promise.allSettled(
          photosToPreload.map(
            (photo) =>
              new Promise<void>((resolve) => {
                const timer = window.setTimeout(() => resolve(), 1200);
                const img = new Image();
                img.onload = () => {
                  window.clearTimeout(timer);
                  resolve();
                };
                img.onerror = () => {
                  window.clearTimeout(timer);
                  resolve();
                };
                img.src = photo.url;
              })
          )
        );
      } catch (err) {
        console.warn('Initial photo preload error:', err);
      } finally {
        if (isCancelled) return;
        window.clearInterval(progressInterval);

        // Ensure minimum screen duration (~700ms) for high-end aesthetic without sluggishness
        const elapsed = Date.now() - startTime;
        const remainingDelay = Math.max(0, 700 - elapsed);

        window.setTimeout(() => {
          if (isCancelled) return;
          setLoadingProgress(100);

          // Initiate elegant dissolve transition
          window.setTimeout(() => {
            if (isCancelled) return;
            setIsExiting(true);

            // Complete unmount after fade-out completes
            window.setTimeout(() => {
              if (isCancelled) return;
              setIsLoading(false);
            }, 800);
          }, 240);
        }, remainingDelay);
      }
    };

    initData();

    return () => {
      isCancelled = true;
      window.clearInterval(progressInterval);
      window.removeEventListener('wedding_couple_updated', handleCoupleUpdated);
    };
  }, []);

  // Update music settings
  const handleSaveMusic = (music: MusicTrackConfig) => {
    setMusicConfig(music);
    saveMusicSettings(music);
  };

  // Like a photo (public endpoint, no admin token required)
  const handleLikePhoto = (photoId?: string) => {
    if (!photoId) return;
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, likes: p.likes + 1 } : p)));
    syncPhotoLike(photoId);
  };

  // 首页标语由接口返回的爱情宣言拆分展示
  const mottoSource = (coupleInfo.quote || '执子之手，与子偕老').trim();
  const mottoParts = mottoSource.split(/[，,]/).map((s) => s.trim()).filter(Boolean);
  const mottoLeft = mottoParts[0] || mottoSource;
  const mottoRight = mottoParts.length > 1 ? mottoParts.slice(1).join('，') : '';

  // 分享卡片: 随新人资料/当前照片更新 meta, 微信内自动配置 JS-SDK 卡片
  useEffect(() => {
    const photo = photos[currentIndex] || photos[0];
    setupWeChatShare(coupleInfo, photo).catch(() => {});
  }, [coupleInfo, photos, currentIndex]);

  return (
    <div className="min-h-screen bg-stone-900 text-stone-800 flex flex-col items-center justify-between relative overflow-x-hidden selection:bg-rose-100">
      {/* === REFINED MINIMALIST INITIAL LOADING SCREEN & FADE-IN TRANSITION === */}
      <InitialLoadingScreen
        isLoading={isLoading}
        isExiting={isExiting}
        progress={loadingProgress}
        couple={coupleInfo}
      />

      {/* === VIVID DYNAMIC BLURRED PHOTO BACKGROUND (Syncs with currently rotated photo) === */}
      <div
        className={`fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-opacity duration-1000 ease-out ${
          isExiting || !isLoading ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {photos.map((photo, idx) => {
          // Render only active and adjacent photos to avoid exceeding texture memory on mobile devices
          const isNear = Math.abs(idx - currentIndex) <= 1 || (currentIndex === 0 && idx === photos.length - 1);
          if (!isNear) return null;

          return (
            <div
              key={photo.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                idx === currentIndex ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
              }`}
            >
              <img
                src={photo.url}
                alt=""
                className="w-full h-full object-cover filter blur-[42px] sm:blur-[50px] brightness-105 saturate-125 transform-gpu scale-110"
              />
            </div>
          );
        })}

        {/* Lighter translucent scrim so the photo colors shine through while keeping cards legible */}
        <div className="absolute inset-0 bg-white/35 backdrop-blur-[2px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-white/45" />
      </div>

      {/* Gentle Floating Petals & Gold Dust Canvas */}
      <PetalShowerCanvas enabled={true} />

      {/* Background Music Engine (Auto-plays smoothly, vinyl icon removed per user preference) */}
      <MusicPlayer
        config={musicConfig}
        onConfigChange={handleSaveMusic}
        showFloatingButton={false}
      />

      {/* Main Responsive Mobile-First Container (Graceful fade-in reveal) */}
      <div
        className={`w-full max-w-md min-h-screen flex flex-col items-center justify-between py-4 px-3 z-20 relative transition-all duration-1000 ease-out ${
          isExiting || !isLoading
            ? 'opacity-100 translate-y-0 filter blur-none'
            : 'opacity-0 translate-y-2 filter blur-[2px]'
        }`}
      >
        {/* === TOP HEADER: SYMMETRIC ARTISTIC NAMES & POETIC MOTTO WITH CENTER RED DOT (MOVED DOWN 10PX) === */}
        <header className="w-full flex flex-col items-center justify-center pt-3 pb-1 text-center select-none translate-y-[10px] relative">
          {/* Share to WeChat (semi-transparent circular button, vertically centered with names) */}
          <button
            onClick={() => setShowWeChatShare(true)}
            title="分享到微信"
            aria-label="分享给亲友"
            className="absolute right-0 top-[14.75px] sm:top-[16.5px] z-30 w-[24.5px] h-[24.5px] sm:w-[27px] sm:h-[27px] rounded-full bg-white/35 hover:bg-white/55 border border-[#C9A86A]/45 shadow-lg shadow-[#C9A86A]/10 backdrop-blur-md flex items-center justify-center active:scale-95 transition-all"
          >
            <Share2 size={11} className="text-stone-700/80" strokeWidth={1.8} />
          </button>
          {/* Exactly symmetrical couple names container with strictly equal spacing and optical vertical center */}
          <div className="w-full flex items-center justify-center">
            {/* Groom Name (Symmetrically right-aligned to ampersand, negative margin cancels trailing tracking) */}
            <div className="flex-1 flex justify-end items-center">
              <span className="font-art-serif text-3xl sm:text-4xl font-normal tracking-[0.14em] mr-[-0.14em] text-stone-900 drop-shadow-sm leading-none inline-flex items-center select-none">
                {coupleInfo.partner1}
              </span>
            </div>

            {/* Centered Ampersand Icon with strictly equal distance to both names */}
            <div className="shrink-0 flex items-center justify-center px-3.5 sm:px-4.5">
              <span className="w-7 h-7 sm:w-8 sm:h-8 text-[#C9A86A] font-serif-luxury text-2xl sm:text-3xl italic font-normal leading-none inline-flex items-center justify-center select-none drop-shadow-xs">
                &amp;
              </span>
            </div>

            {/* Bride Name (Symmetrically left-aligned to ampersand) */}
            <div className="flex-1 flex justify-start items-center">
              <span className="font-art-serif text-3xl sm:text-4xl font-normal tracking-[0.14em] mr-[-0.14em] text-stone-900 drop-shadow-sm leading-none inline-flex items-center select-none">
                {coupleInfo.partner2}
              </span>
            </div>
          </div>

          {/* Poetic Motto without comma, with decorative dot placed in the exact center */}
          <div className="flex items-center justify-center gap-1.5 font-art-serif text-xs sm:text-sm text-stone-800 tracking-widest mt-1.5 select-none drop-shadow-2xs">
            <span>{mottoLeft}</span>

            {/* Decorative Dot between the two phrases */}
            {mottoRight && (
              <>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-rose-500/90 shadow-xs shrink-0 inline-block mx-0.5"
                  aria-hidden="true"
                />
                <span>{mottoRight}</span>
              </>
            )}
          </div>
        </header>

        {/* === CENTER: POKER CARD FAN CAROUSEL === */}
        <main className="w-full flex-1 flex flex-col items-center justify-center my-auto">
          <UmbrellaCarousel
            photos={photos}
            currentIndex={currentIndex}
            onIndexChange={setCurrentIndex}
            onLikePhoto={handleLikePhoto}
            autoPlayInterval={4200}
          />
        </main>

        {/* === MINIMALIST TIME, VENUE & COUNTDOWN (MOVED UPWARD 20PX) === */}
        <div className="w-full flex flex-col items-center justify-center text-center select-none pt-0 pb-6 sm:pb-9 -translate-y-[20px]">
          {/* Artistic Time & Location Display */}
          <div className="flex flex-col items-center justify-center text-center">
            <div className="font-art-serif text-sm sm:text-base font-semibold tracking-widest text-stone-900 whitespace-nowrap drop-shadow-2xs">
              {coupleInfo.date}
            </div>
            <div className="font-art-serif text-xs sm:text-sm tracking-wider text-stone-700 mt-1 whitespace-nowrap drop-shadow-2xs">
              {coupleInfo.venue}
            </div>
          </div>

          {/* Minimalist Wedding Countdown */}
          <WeddingCountdown
            targetDate={getCountdownTarget(coupleInfo.date)}
            className="mt-2.5"
          />
        </div>
      </div>

      {/* WeChat Moments Share Modal */}
      {showWeChatShare && (
        <WeChatShareModal
          couple={coupleInfo}
          activePhoto={photos[currentIndex] || photos[0]}
          onClose={() => setShowWeChatShare(false)}
        />
      )}
    </div>
  );
}
