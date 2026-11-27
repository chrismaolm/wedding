import { PhotoItem, CoupleInfo, MusicTrackConfig } from '../types/wedding.ts';
import { INITIAL_PHOTOS, INITIAL_COUPLE } from '../data/initialData.ts';
import {
  resolveApiUrl,
  resolveMediaUrl,
  getAdminToken,
  getAuthHeaders,
  notifyAdminUnauthorized,
} from './apiConfig.ts';

const DB_NAME = 'WeddingAlbumDB';
const DB_VERSION = 2;
const STORE_PHOTOS = 'photos';
const STORE_AUDIO = 'audio';
const STORE_COUPLE = 'couple';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_COUPLE)) {
        db.createObjectStore(STORE_COUPLE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Fetch all wedding data from the shared server
export async function fetchServerWeddingData(): Promise<{
  photos: PhotoItem[];
  couple: CoupleInfo;
  music: MusicTrackConfig;
  customAudio?: { data: string; fileName: string };
} | null> {
  try {
    const res = await fetch(resolveApiUrl('/api/wedding-data'));
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.photos)) {
        data.photos = data.photos.map((p: PhotoItem) => ({
          ...p,
          url: resolveMediaUrl(p.url),
        }));
      }
      return data;
    }
  } catch (err) {
    console.warn('Could not connect to wedding server, falling back to local database', err);
  }
  return null;
}



export async function loadLocalPhotos(): Promise<PhotoItem[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        const stored = (req.result as PhotoItem[]) || [];
        resolve(stored);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function loadPhotos(): Promise<PhotoItem[]> {
  // 1. MySQL 服务端为唯一数据源, 优先展示接口返回的相册
  const serverData = await fetchServerWeddingData();
  if (serverData && serverData.photos && serverData.photos.length > 0) {
    await savePhotosLocally(serverData.photos);
    return serverData.photos;
  }

  // 2. 离线时回退到本地缓存
  const localPhotos = await loadLocalPhotos();
  if (localPhotos.length > 0) {
    return localPhotos;
  }

  // 3. 最终回退到内置初始照片
  return INITIAL_PHOTOS;
}

async function savePhotosLocally(photos: PhotoItem[]): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      const store = tx.objectStore(STORE_PHOTOS);
      store.clear();
      photos.forEach((photo) => store.put(photo));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore local storage error
  }
}

export async function savePhotos(photos: PhotoItem[]): Promise<PhotoItem[]> {
  // Save locally first for instantaneous UI update
  await savePhotosLocally(photos);

  // 仅管理员登录后同步到服务器, 访客页面只做本地缓存
  if (!getAdminToken()) {
    return photos;
  }

  try {
    const res = await fetch(resolveApiUrl('/api/photos'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ photos }),
    });
    if (res.status === 401) {
      notifyAdminUnauthorized();
      throw new Error('登录已过期，请重新登录');
    }
    if (res.ok) {
      const data = await res.json();
      if (data.photos && Array.isArray(data.photos) && data.photos.length > 0) {
        await savePhotosLocally(data.photos);
        return data.photos;
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('登录已过期')) {
      throw err;
    }
    console.error('Failed to sync photos to server', err);
  }
  return photos;
}

export async function syncPhotoLike(photoId: string): Promise<void> {
  try {
    await fetch(resolveApiUrl(`/api/photos/${photoId}/like`), { method: 'POST' });
  } catch {
    // Ignore network error on like
  }
}

export async function saveCustomAudio(file: File): Promise<{ url: string; fileName: string }> {
  // 1. Immediately create a fast, native Blob Object URL
  const objectUrl = URL.createObjectURL(file);

  // 2. Save raw File/Blob to local IndexedDB (instant, reliable, no base64 memory overhead)
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_AUDIO);
    store.put({
      id: 'custom_audio',
      blob: file,
      fileName: file.name,
      mimeType: file.type || 'audio/mpeg',
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('IndexedDB audio save error', err);
  }

  // 3. Notify all listeners (MusicPlayer) immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('wedding_audio_updated', {
        detail: { url: objectUrl, fileName: file.name },
      })
    );
  }

  // 4. Send binary file to server in background so other devices and guests can listen (需管理员登录)
  if (getAdminToken()) {
    try {
      const res = await fetch(resolveApiUrl(`/api/music/upload?fileName=${encodeURIComponent(file.name)}`), {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'audio/mpeg',
          ...getAuthHeaders(),
        },
        body: file,
      });
      if (res.status === 401) {
        notifyAdminUnauthorized();
        throw new Error('登录已过期，请重新登录');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('登录已过期')) {
        throw err;
      }
      console.warn('Background server music upload failed', err);
    }
  }

  return { url: objectUrl, fileName: file.name };
}

export async function loadCustomAudio(): Promise<{ url: string; fileName: string } | null> {
  // 1. Try local IndexedDB first (fastest, keeps original blob quality)
  try {
    const db = await openDatabase();
    const localResult = await new Promise<any>((resolve) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const store = tx.objectStore(STORE_AUDIO);
      const req = store.get('custom_audio');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });

    if (localResult) {
      if (localResult.blob) {
        const url = URL.createObjectURL(localResult.blob);
        return { url, fileName: localResult.fileName || '自选结婚主题曲' };
      }
      if (localResult.data) {
        return { url: localResult.data, fileName: localResult.fileName || '自选结婚主题曲' };
      }
    }
  } catch {
    // Proceed to server check
  }

  // 2. Try server audio stream
  try {
    const serverData = await fetchServerWeddingData();
    if (serverData) {
      if (
        (serverData as any).hasCustomAudio ||
        (serverData as any).customAudioUrl ||
        serverData.music?.source === 'uploaded'
      ) {
        return {
          url: resolveMediaUrl('/api/music/audio'),
          fileName: serverData.music?.fileName || (serverData as any).customAudioFileName || '自选结婚主题曲',
        };
      }
      if (serverData.customAudio?.data) {
        return {
          url: serverData.customAudio.data,
          fileName: serverData.customAudio.fileName || '自选结婚主题曲',
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export async function clearCustomAudio(): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_AUDIO);
    store.delete('custom_audio');
  } catch {
    // Ignore
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wedding_audio_cleared'));
  }

  try {
    const res = await fetch(resolveApiUrl('/api/music'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({
        music: {
          source: 'builtin',
          title: 'Serenade of Love (浪漫钢琴曲)',
          artist: 'Wedding Acoustic Melody',
          volume: 0.7,
        },
        customAudioDataUrl: null,
      }),
    });
    if (res.status === 401) {
      notifyAdminUnauthorized();
      throw new Error('登录已过期，请重新登录');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('登录已过期')) {
      throw err;
    }
  }
}

export async function saveCoupleLocally(couple: CoupleInfo): Promise<void> {
  try {
    localStorage.setItem('wedding_couple_info_v2', JSON.stringify(couple));
  } catch {
    // ignore
  }

  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COUPLE, 'readwrite');
      const store = tx.objectStore(STORE_COUPLE);
      store.put({ id: 'couple_main', ...couple, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB couple save failed', err);
  }
}

export async function loadCoupleLocally(): Promise<CoupleInfo | null> {
  // 1. Try IndexedDB first
  try {
    const db = await openDatabase();
    const result = await new Promise<any>((resolve) => {
      const tx = db.transaction(STORE_COUPLE, 'readonly');
      const store = tx.objectStore(STORE_COUPLE);
      const req = store.get('couple_main');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    if (result && result.partner1 && result.partner2) {
      return {
        partner1: result.partner1,
        partner2: result.partner2,
        date: result.date || '2026.11.13 农历十月初五',
        venue: result.venue || '安阳市汤阴县中翊酒店水晶厅',
        quote: result.quote || '执子之手，与子偕老',
        vowSnippet: result.vowSnippet || '',
      };
    }
  } catch {
    // fallback to localStorage
  }

  // 2. Fallback to localStorage
  try {
    const raw = localStorage.getItem('wedding_couple_info_v2');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }

  return null;
}

export function loadCoupleInfo(): CoupleInfo {
  try {
    const raw = localStorage.getItem('wedding_couple_info_v2');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return INITIAL_COUPLE;
}

export async function saveCoupleInfo(info: CoupleInfo): Promise<CoupleInfo> {
  // 1. Save to local database (IndexedDB + localStorage) immediately
  await saveCoupleLocally(info);

  // 2. Dispatch custom event for all active UI listeners
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wedding_couple_updated', { detail: info }));
  }

  // 3. 已登录管理员才同步到服务器 / MySQL 数据库
  if (getAdminToken()) {
    try {
      const res = await fetch(resolveApiUrl('/api/couple'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          couple: info,
          partner1: info.partner1,
          partner2: info.partner2,
          date: info.date,
          venue: info.venue,
          quote: info.quote,
          vowSnippet: info.vowSnippet,
        }),
      });

      if (res.status === 401) {
        notifyAdminUnauthorized();
        throw new Error('登录已过期，请重新登录');
      }
      if (res.ok) {
        const resData = await res.json();
        if (resData && resData.couple) {
          await saveCoupleLocally(resData.couple);
          return resData.couple;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('登录已过期')) {
        throw err;
      }
      console.warn('Sync couple info to server failed, preserved in local database', err);
    }
  }

  return info;
}

export function loadMusicSettings(): MusicTrackConfig {
  try {
    const raw = localStorage.getItem('wedding_music_settings');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    source: 'builtin',
    title: 'Serenade of Love (浪漫钢琴曲)',
    artist: 'Wedding Acoustic Melody',
    volume: 0.7,
  };
}

export function saveMusicSettings(settings: MusicTrackConfig): void {
  try {
    localStorage.setItem('wedding_music_settings', JSON.stringify(settings));
  } catch {
    // ignore
  }

  // 仅管理员登录后同步音乐配置到服务器
  if (getAdminToken()) {
    fetch(resolveApiUrl('/api/music'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ music: settings }),
    })
      .then((res) => {
        if (res.status === 401) {
          notifyAdminUnauthorized();
        }
      })
      .catch(() => {});
  }
}
