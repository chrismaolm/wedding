import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MusicTrackConfig } from '../types/wedding.ts';
import { weddingSynth } from '../utils/audioSynth.ts';
import {
  saveCustomAudio,
  loadCustomAudio,
  clearCustomAudio,
  saveMusicSettings,
} from '../utils/storage.ts';
import { Disc3, Volume2, VolumeX, Upload, RotateCcw, X, Music, Check, Play, Pause } from 'lucide-react';

interface MusicPlayerProps {
  config: MusicTrackConfig;
  onConfigChange: (config: MusicTrackConfig) => void;
  showFloatingButton?: boolean;
  isOpenModal?: boolean;
  onCloseModal?: () => void;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  config,
  onConfigChange,
  showFloatingButton = true,
  isOpenModal = false,
  onCloseModal,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [internalShowModal, setInternalShowModal] = useState<boolean>(false);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccessTip, setUploadSuccessTip] = useState<string>('');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasEverPlayedRef = useRef<boolean>(false);

  const showModal = isOpenModal || internalShowModal;
  const setShowModal = (val: boolean) => {
    setInternalShowModal(val);
    if (!val && onCloseModal) onCloseModal();
  };

  // Synchronize volume
  useEffect(() => {
    weddingSynth.setVolume(config.volume);
    if (audioElRef.current) {
      audioElRef.current.volume = config.volume;
    }
  }, [config.volume]);

  // Master Playback functions
  const playCustomAudio = useCallback(async (url?: string): Promise<boolean> => {
    const targetUrl = url || customAudioUrl;
    if (!audioElRef.current || !targetUrl) return false;

    try {
      if (audioElRef.current.src !== targetUrl) {
        audioElRef.current.src = targetUrl;
        audioElRef.current.load();
      }
      weddingSynth.stop();
      await audioElRef.current.play();
      setIsPlaying(true);
      hasEverPlayedRef.current = true;
      return true;
    } catch (err) {
      console.warn('Audio element play() prevented by browser or format error', err);
      return false;
    }
  }, [customAudioUrl]);

  const startPlayback = useCallback(async () => {
    if (config.source === 'uploaded' && customAudioUrl) {
      const ok = await playCustomAudio();
      if (ok) return;
    }

    // Default or fallback to wedding synth
    try {
      weddingSynth.start();
      setIsPlaying(true);
      hasEverPlayedRef.current = true;
    } catch (err) {
      console.warn('Synth start error', err);
    }
  }, [config.source, customAudioUrl, playCustomAudio]);

  const pausePlayback = useCallback(() => {
    weddingSynth.stop();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pausePlayback();
    } else {
      startPlayback();
    }
  }, [isPlaying, pausePlayback, startPlayback]);

  // Load custom audio from storage on mount
  useEffect(() => {
    let isMounted = true;
    loadCustomAudio().then((res) => {
      if (!isMounted || !res) return;
      setCustomAudioUrl(res.url);
      setCustomFileName(res.fileName);

      if (audioElRef.current) {
        audioElRef.current.src = res.url;
        audioElRef.current.load();
      }

      // If user had selected uploaded audio, and synth is playing or auto-play needed, switch smoothly
      if (config.source === 'uploaded') {
        if (weddingSynth.getIsPlaying() || hasEverPlayedRef.current) {
          weddingSynth.stop();
          audioElRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, [config.source]);

  // Listen to audio update events from background manager or other components
  useEffect(() => {
    const handleAudioUpdated = async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.url) return;

      setCustomAudioUrl(detail.url);
      setCustomFileName(detail.fileName || '专属背景音乐.mp3');

      const updated: MusicTrackConfig = {
        ...config,
        source: 'uploaded',
        title: (detail.fileName || '').replace(/\.[^/.]+$/, '') || '专属婚礼背景音乐',
        artist: '自选背景音乐',
        fileName: detail.fileName,
      };
      onConfigChange(updated);
      saveMusicSettings(updated);

      // Immediately play the freshly uploaded MP3
      weddingSynth.stop();
      if (audioElRef.current) {
        audioElRef.current.src = detail.url;
        audioElRef.current.currentTime = 0;
        audioElRef.current.load();
        try {
          await audioElRef.current.play();
          setIsPlaying(true);
          hasEverPlayedRef.current = true;
        } catch (err) {
          console.warn('Autoplay on update error', err);
          weddingSynth.start();
          setIsPlaying(true);
        }
      }
    };

    const handleAudioCleared = () => {
      setCustomAudioUrl(null);
      setCustomFileName('');
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = '';
      }
      weddingSynth.stop();
      setIsPlaying(false);
    };

    window.addEventListener('wedding_audio_updated', handleAudioUpdated);
    window.addEventListener('wedding_audio_cleared', handleAudioCleared);

    return () => {
      window.removeEventListener('wedding_audio_updated', handleAudioUpdated);
      window.removeEventListener('wedding_audio_cleared', handleAudioCleared);
    };
  }, [config, onConfigChange]);

  // === WEBPAGE AUTOPLAY ON ENTRY ("背景音乐打开网页自动播放") ===
  useEffect(() => {
    let autoplayDone = false;
    const gestureEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'scroll', 'wheel', 'keydown'];

    const handleGesture = () => {
      executeAutoplay();
    };

    const cleanupAutoplayTriggers = () => {
      gestureEvents.forEach((ev) => {
        window.removeEventListener(ev, handleGesture);
        document.removeEventListener(ev, handleGesture);
      });
      document.removeEventListener('WeixinJSBridgeReady', executeAutoplay);
    };

    function executeAutoplay() {
      if (autoplayDone) return;

      if (config.source === 'uploaded' && customAudioUrl && audioElRef.current) {
        audioElRef.current
          .play()
          .then(() => {
            autoplayDone = true;
            setIsPlaying(true);
            hasEverPlayedRef.current = true;
            cleanupAutoplayTriggers();
          })
          .catch(() => {
            // Browser blocked unmuted autoplay, will start on next gesture
          });
      } else {
        weddingSynth.start();
        if (weddingSynth.getIsPlaying()) {
          autoplayDone = true;
          setIsPlaying(true);
          hasEverPlayedRef.current = true;
          cleanupAutoplayTriggers();
        }
      }
    }

    // 1. Direct immediate execution on mount
    executeAutoplay();

    // 2. WeChat in-app browser auto-play hook (Standard for WeChat H5 invitations)
    const win = typeof window !== 'undefined' ? (window as any) : null;
    if (win) {
      if (win.WeixinJSBridge) {
        try {
          win.WeixinJSBridge.invoke('getNetworkType', {}, executeAutoplay);
        } catch {}
      } else {
        document.addEventListener('WeixinJSBridgeReady', executeAutoplay, { once: true });
      }
    }

    // 3. User interaction triggers as seamless fallback (e.g. Chrome/Safari strict policies)
    gestureEvents.forEach((ev) => {
      window.addEventListener(ev, handleGesture, { passive: true, once: true });
      document.addEventListener(ev, handleGesture, { passive: true, once: true });
    });

    return () => {
      cleanupAutoplayTriggers();
    };
  }, [customAudioUrl, config.source]);

  // Switch between builtin synth & uploaded audio
  const handleSelectSource = async (source: 'builtin' | 'uploaded') => {
    weddingSynth.stop();
    if (audioElRef.current) audioElRef.current.pause();

    const updated: MusicTrackConfig = {
      ...config,
      source,
      title: source === 'builtin' ? 'Serenade of Love (浪漫钢琴曲)' : customFileName || '自定义婚礼乐曲',
      artist: source === 'builtin' ? 'Wedding Acoustic Melody' : '自选背景音乐',
    };
    onConfigChange(updated);
    saveMusicSettings(updated);

    if (source === 'builtin') {
      weddingSynth.start();
      setIsPlaying(true);
    } else if (customAudioUrl && audioElRef.current) {
      try {
        if (audioElRef.current.src !== customAudioUrl) {
          audioElRef.current.src = customAudioUrl;
          audioElRef.current.load();
        }
        await audioElRef.current.play();
        setIsPlaying(true);
      } catch (err) {
        console.warn('Switch to uploaded play failed', err);
        weddingSynth.start();
        setIsPlaying(true);
      }
    }
  };

  // Upload custom music file directly from modal
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setUploadSuccessTip('');
      const res = await saveCustomAudio(file);
      setCustomAudioUrl(res.url);
      setCustomFileName(res.fileName);

      const updated: MusicTrackConfig = {
        ...config,
        source: 'uploaded',
        title: file.name.replace(/\.[^/.]+$/, ''),
        artist: '自选婚礼背景音乐',
        fileName: file.name,
      };
      onConfigChange(updated);
      saveMusicSettings(updated);

      // Play immediately
      weddingSynth.stop();
      if (audioElRef.current) {
        audioElRef.current.src = res.url;
        audioElRef.current.currentTime = 0;
        audioElRef.current.load();
        await audioElRef.current.play();
        setIsPlaying(true);
        hasEverPlayedRef.current = true;
      }

      setUploadSuccessTip(`已成功上传并播放: ${file.name}`);
      setTimeout(() => setUploadSuccessTip(''), 4500);
    } catch (err) {
      console.error('Failed to upload audio', err);
      alert('音频读取失败，请尝试其他 MP3 文件');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleResetToBuiltin = async () => {
    await clearCustomAudio();
    setCustomAudioUrl(null);
    setCustomFileName('');
    handleSelectSource('builtin');
  };

  return (
    <>
      {/* HTML5 Audio element - ALWAYS MOUNTED so it is immediately controllable */}
      <audio
        ref={audioElRef}
        loop
        preload="auto"
        playsInline
        onEnded={() => {
          if (audioElRef.current) audioElRef.current.play().catch(() => {});
        }}
        onError={() => {
          console.warn('Audio playback error, falling back to synthesizer');
          weddingSynth.start();
          setIsPlaying(true);
        }}
        className="hidden"
      />

      {/* Music Settings Modal (can still be triggered externally or via management) */}

      {/* Music Settings Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl border border-stone-200 animate-in slide-in-from-bottom-6 duration-300">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <Disc3 className="text-[#C9A86A]" size={20} />
                <h3 className="font-serif-luxury text-lg font-medium text-stone-900">
                  背景音乐设置
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>

            {/* Success tip */}
            {uploadSuccessTip && (
              <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-1.5 animate-in fade-in">
                <Check size={14} className="text-emerald-600 shrink-0" />
                <span className="truncate">{uploadSuccessTip}</span>
              </div>
            )}

            {/* Currently Playing Track */}
            <div className="mt-4 p-3.5 rounded-xl bg-stone-50 border border-stone-200/60 flex items-center justify-between">
              <div className="truncate mr-3">
                <p className="text-[11px] text-stone-400">正在播放</p>
                <p className="font-serif-luxury text-sm font-medium text-stone-800 truncate">
                  {config.title}
                </p>
                <p className="text-[11px] text-stone-500">{config.artist}</p>
              </div>

              <button
                onClick={togglePlay}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 transition-colors ${
                  isPlaying
                    ? 'bg-[#C9A86A] text-white shadow-xs'
                    : 'bg-stone-800 text-white hover:bg-stone-700'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause size={12} />
                    <span>暂停</span>
                  </>
                ) : (
                  <>
                    <Play size={12} />
                    <span>播放</span>
                  </>
                )}
              </button>
            </div>

            {/* Source Selection */}
            <div className="mt-5 space-y-2.5">
              <label className="text-xs font-medium text-stone-600 block">
                乐曲来源
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleSelectSource('builtin')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    config.source === 'builtin'
                      ? 'border-[#C9A86A] bg-[#FAF8F5] ring-1 ring-[#C9A86A]'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <p className="text-xs font-medium text-stone-900">浪漫纯音 (内置)</p>
                  <p className="text-[10px] text-stone-500 mt-0.5">钢琴与竖琴旋律</p>
                </button>

                <button
                  onClick={() => {
                    if (customAudioUrl) {
                      handleSelectSource('uploaded');
                    } else if (fileInputRef.current) {
                      fileInputRef.current.click();
                    }
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    config.source === 'uploaded'
                      ? 'border-[#C9A86A] bg-[#FAF8F5] ring-1 ring-[#C9A86A]'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <p className="text-xs font-medium text-stone-900">自定义上传</p>
                  <p className="text-[10px] text-stone-500 mt-0.5 truncate">
                    {customFileName ? customFileName : '上传 MP3/WAV'}
                  </p>
                </button>
              </div>
            </div>

            {/* Custom Upload Trigger */}
            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,audio/mpeg,audio/mp3,.mp3,.wav,.m4a,.aac,.ogg"
                onChange={handleFileUpload}
                className="hidden"
                id="music-upload-input"
              />

              <div className="flex items-center gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-dashed border-[#C9A86A]/80 bg-amber-50/50 hover:bg-amber-50 text-stone-800 text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload size={14} className="text-[#C9A86A]" />
                  <span>{isUploading ? '正在保存与解析音频...' : '上传结婚主题曲 (MP3/WAV)'}</span>
                </button>

                {customAudioUrl && (
                  <button
                    onClick={handleResetToBuiltin}
                    title="还原为默认乐曲"
                    className="p-2.5 rounded-xl border border-stone-200 text-stone-400 hover:text-stone-700 hover:bg-stone-50"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Volume Slider */}
            <div className="mt-5 pt-4 border-t border-stone-100">
              <div className="flex items-center justify-between text-xs text-stone-600 mb-2">
                <span className="flex items-center gap-1.5">
                  {config.volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>音量大小</span>
                </span>
                <span className="tabular-nums font-mono text-stone-500">
                  {Math.round(config.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={config.volume}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  const updated = { ...config, volume: val };
                  onConfigChange(updated);
                  saveMusicSettings(updated);
                }}
                className="w-full accent-[#C9A86A] cursor-pointer"
              />
            </div>

            {/* Confirm */}
            <div className="mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="w-full py-2.5 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-colors"
              >
                保存并完成
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
