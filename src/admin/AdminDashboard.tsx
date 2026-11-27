import React, { useState, useEffect, useCallback } from 'react';
import {
  Images,
  Music,
  Heart,
  ShieldCheck,
  LogOut,
  RefreshCw,
  ServerCrash,
  UserCircle2,
} from 'lucide-react';
import { PhotoItem, CoupleInfo, MusicTrackConfig } from '../types/wedding.ts';
import { fetchServerWeddingData, savePhotos, saveCoupleInfo, saveMusicSettings } from '../utils/storage.ts';
import { adminLogout } from '../utils/adminApi.ts';
import { AdminPhotoTab } from './AdminPhotoTab.tsx';
import { AdminMusicTab } from './AdminMusicTab.tsx';
import { AdminInfoTab } from './AdminInfoTab.tsx';
import { AdminSecurityTab } from './AdminSecurityTab.tsx';

type TabKey = 'photos' | 'music' | 'info' | 'security';

interface AdminDashboardProps {
  username: string;
  onLoggedOut: () => void;
}

interface WeddingData {
  photos: PhotoItem[];
  couple: CoupleInfo;
  music: MusicTrackConfig;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ username, onLoggedOut }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('photos');
  const [data, setData] = useState<WeddingData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const serverData = await fetchServerWeddingData();
      if (!serverData) {
        setLoadError(
          '无法连接后端服务，请确认 Python 后端已启动（默认 http://localhost:8000），且 backend/.env 中的 MySQL 配置正确。'
        );
        return;
      }
      setData({
        photos: serverData.photos || [],
        couple: serverData.couple,
        music: serverData.music,
      });
    } catch {
      setLoadError('加载婚礼数据失败，请检查后端服务后重试。');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await adminLogout();
    onLoggedOut();
  };

  const handlePersistPhotos = async (photos: PhotoItem[]) => {
    const saved = await savePhotos(photos);
    setData((prev) => (prev ? { ...prev, photos: saved } : prev));
  };

  const handleSaveMusic = (music: MusicTrackConfig) => {
    saveMusicSettings(music);
    setData((prev) => (prev ? { ...prev, music } : prev));
  };

  const handleSaveCouple = async (couple: CoupleInfo) => {
    const saved = await saveCoupleInfo(couple);
    setData((prev) => (prev ? { ...prev, couple: saved } : prev));
  };

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'photos', label: '照片管理', icon: <Images size={15} /> },
    { key: 'music', label: '背景音乐', icon: <Music size={15} /> },
    { key: 'info', label: '婚礼资料', icon: <Heart size={15} /> },
    { key: 'security', label: '安全设置', icon: <ShieldCheck size={15} /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* 顶部栏 */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-stone-200/70">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FAF6EE] border border-[#E8DCC4] flex items-center justify-center shrink-0">
              <Heart size={15} className="text-[#C9A86A] fill-[#C9A86A]/20" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif-luxury text-sm sm:text-base font-semibold text-stone-900 truncate">
                婚礼相册 · 后台管理
              </h1>
              <p className="text-[10px] sm:text-[11px] text-stone-400 flex items-center gap-1">
                <UserCircle2 size={11} />
                <span className="truncate">{username}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadData}
              disabled={isLoading}
              title="重新加载数据"
              className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-800 hover:bg-stone-50 transition-colors disabled:opacity-40"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">退出登录</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-5 pb-16">
        {/* 加载中 */}
        {isLoading && !data && (
          <div className="py-24 flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#C9A86A]/30 border-t-[#C9A86A] rounded-full animate-spin" />
            <p className="text-xs text-stone-500 tracking-widest">正在加载婚礼数据...</p>
          </div>
        )}

        {/* 加载失败 */}
        {!isLoading && loadError && (
          <div className="py-20 max-w-md mx-auto text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-rose-50 border border-rose-100 mb-4">
              <ServerCrash size={22} className="text-rose-400" />
            </div>
            <h2 className="font-serif-luxury text-lg text-stone-900 mb-2">后端服务连接失败</h2>
            <p className="text-xs text-stone-500 leading-relaxed">{loadError}</p>
            <button
              onClick={loadData}
              className="mt-5 px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition-colors"
            >
              重新连接
            </button>
          </div>
        )}

        {data && (
          <>
            {/* Tab 切换 */}
            <nav className="grid grid-cols-4 gap-1.5 sm:gap-2 mb-5 p-1.5 bg-white rounded-2xl border border-stone-200/80 shadow-xs">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-medium flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all ${
                    activeTab === tab.key
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-800 hover:bg-stone-50'
                  }`}
                >
                  <span className={activeTab === tab.key ? 'text-[#E3C98F]' : ''}>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>

            {activeTab === 'photos' && (
              <AdminPhotoTab photos={data.photos} onPersist={handlePersistPhotos} />
            )}
            {activeTab === 'music' && (
              <AdminMusicTab musicConfig={data.music} onSaveMusic={handleSaveMusic} />
            )}
            {activeTab === 'info' && (
              <AdminInfoTab couple={data.couple} onSaveCouple={handleSaveCouple} />
            )}
            {activeTab === 'security' && <AdminSecurityTab username={username} />}
          </>
        )}
      </main>

      <footer className="pb-8 text-center text-[10px] text-stone-400 font-art-serif tracking-widest">
        婚礼相册后台 · 数据实时同步至 MySQL 数据库
      </footer>
    </div>
  );
};