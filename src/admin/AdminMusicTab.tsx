import React, { useState, useRef, useEffect } from 'react';
import {
  Music,
  Upload,
  RotateCcw,
  Volume2,
  VolumeX,
  Check,
  X,
  Disc3,
  Loader2,
} from 'lucide-react';
import { MusicTrackConfig } from '../types/wedding.ts';
import { saveCustomAudio, clearCustomAudio } from '../utils/storage.ts';

interface AdminMusicTabProps {
  musicConfig: MusicTrackConfig;
  onSaveMusic: (music: MusicTrackConfig) => void;
}

export const AdminMusicTab: React.FC<AdminMusicTabProps> = ({ musicConfig, onSaveMusic }) => {
  const [musicData, setMusicData] = useState<MusicTrackConfig>({ ...musicConfig });
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMusicData({ ...musicConfig });
  }, [musicConfig]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setErrorMessage('');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setStatusMessage('');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setErrorMessage('');
    try {
      await saveCustomAudio(file);
      const updated: MusicTrackConfig = {
        ...musicData,
        source: 'uploaded',
        title: file.name.replace(/\.[^/.]+$/, ''),
        artist: '自选婚礼背景音乐',
        fileName: file.name,
      };
      setMusicData(updated);
      onSaveMusic(updated);
      showStatus(`已成功上传并应用背景音乐: ${file.name}`);
    } catch (err) {
      showError(err instanceof Error ? err.message : '音频上传失败，请重试');
    } finally {
      setIsUploading(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const handleResetToBuiltin = async () => {
    try {
      await clearCustomAudio();
      const updated: MusicTrackConfig = {
        ...musicData,
        source: 'builtin',
        title: 'Serenade of Love (浪漫钢琴曲)',
        artist: 'Wedding Acoustic Melody',
        fileName: undefined,
      };
      setMusicData(updated);
      onSaveMusic(updated);
      showStatus('已还原为内置浪漫钢琴曲');
    } catch (err) {
      showError(err instanceof Error ? err.message : '还原失败，请重试');
    }
  };

  const handleVolumeChange = (value: number) => {
    const updated = { ...musicData, volume: value };
    setMusicData(updated);
    onSaveMusic(updated);
  };

  return (
    <div className="space-y-4">
      {/* 当前音乐 */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-full bg-stone-900 border-4 border-stone-800 flex items-center justify-center shrink-0 ${
              musicData.source === 'uploaded' ? 'animate-spin-slow' : ''
            }`}
          >
            <Disc3 size={18} className="text-[#E3C98F]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-stone-400 tracking-widest">当前背景音乐</p>
            <h3 className="font-serif-luxury text-base font-semibold text-stone-900 truncate">
              {musicData.title || 'Serenade of Love (浪漫钢琴曲)'}
            </h3>
            <p className="text-[11px] text-stone-500 truncate">{musicData.artist}</p>
          </div>
          <span
            className={`shrink-0 text-[10px] px-2.5 py-1 rounded-full border ${
              musicData.source === 'uploaded'
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : 'bg-stone-50 border-stone-200 text-stone-500'
            }`}
          >
            {musicData.source === 'uploaded' ? '自定义上传' : '内置纯音乐'}
          </span>
        </div>

        {statusMessage && (
          <div className="mt-4 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Check size={13} className="text-emerald-600 shrink-0" />
            <span className="truncate">{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <X size={13} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* 上传音乐 */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-5 space-y-4">
        <div>
          <h4 className="text-sm font-medium text-stone-800 flex items-center gap-1.5">
            <Music size={15} className="text-[#C9A86A]" />
            更换婚礼背景音乐
          </h4>
          <p className="text-[11px] text-stone-400 mt-1">
            支持 MP3 / WAV / M4A / AAC / OGG，上传后所有访客将自动播放这首音乐
          </p>
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,audio/mpeg,audio/mp3,.mp3,.wav,.m4a,.aac,.ogg"
          onChange={handleUpload}
          className="hidden"
        />

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => audioInputRef.current?.click()}
            disabled={isUploading}
            className="flex-1 py-3 px-4 rounded-xl border border-dashed border-[#C9A86A] bg-amber-50/40 hover:bg-amber-50 text-stone-800 text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isUploading ? (
              <>
                <Loader2 size={14} className="text-[#C9A86A] animate-spin" />
                <span>正在上传并应用音乐...</span>
              </>
            ) : (
              <>
                <Upload size={14} className="text-[#C9A86A]" />
                <span>上传结婚主题曲 (MP3 / WAV)</span>
              </>
            )}
          </button>

          {musicData.source === 'uploaded' && (
            <button
              onClick={handleResetToBuiltin}
              disabled={isUploading}
              title="还原为默认钢琴曲"
              className="p-3 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-800 hover:bg-stone-50 disabled:opacity-50"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>

        {/* 音量 */}
        <div className="pt-4 border-t border-stone-100">
          <div className="flex items-center justify-between text-xs text-stone-700 mb-2">
            <span className="flex items-center gap-1.5">
              {musicData.volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>默认播放音量</span>
            </span>
            <span className="tabular-nums font-mono text-stone-500">
              {Math.round(musicData.volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={musicData.volume}
            onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
            className="w-full accent-[#C9A86A] cursor-pointer"
          />
          <p className="text-[10px] text-stone-400 mt-1.5">
            音量设置会立即保存到数据库，访客打开页面时按此音量播放
          </p>
        </div>
      </div>
    </div>
  );
};