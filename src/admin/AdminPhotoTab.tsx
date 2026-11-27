import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ImagePlus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  PencilLine,
  Check,
  X,
  Sparkles,
  ImageOff,
} from 'lucide-react';
import { PhotoItem } from '../types/wedding.ts';
import { INITIAL_PHOTOS, getRandomLoveQuote } from '../data/initialData.ts';
import { adminFetch } from '../utils/adminApi.ts';

interface AdminPhotoTabProps {
  photos: PhotoItem[];
  onPersist: (photos: PhotoItem[]) => Promise<void>;
}

const compressImage = (file: File): Promise<string> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = (e.target?.result as string) || '';
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

export const AdminPhotoTab: React.FC<AdminPhotoTabProps> = ({ photos, onPersist }) => {
  const [photoList, setPhotoList] = useState<PhotoItem[]>([...photos]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPhotoList([...photos]);
    setSelectedIds((prev) => prev.filter((id) => photos.some((p) => p.id === id)));
  }, [photos]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setErrorMessage('');
    window.setTimeout(() => setStatusMessage(''), 3500);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setStatusMessage('');
  };

  const persist = useCallback(
    async (list: PhotoItem[]) => {
      setIsBusy(true);
      try {
        await onPersist(list);
      } catch (err) {
        showError(err instanceof Error ? err.message : '保存失败，请稍后重试');
      } finally {
        setIsBusy(false);
      }
    },
    [onPersist]
  );

  const updateList = (list: PhotoItem[], successMessage?: string) => {
    setPhotoList(list);
    persist(list);
    if (successMessage) showStatus(successMessage);
  };

  // === 上传照片: 前端压缩 → 服务端静态文件 → 写入数据库 ===
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setErrorMessage('');
    const newItems: PhotoItem[] = [];
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatusMessage(`正在压缩并上传照片 (${i + 1}/${files.length})...`);
        const dataUrl = await compressImage(file);

        const res = await adminFetch('/api/photos/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        if (!res.ok) {
          throw new Error(`照片「${file.name}」上传失败`);
        }
        const resJson = await res.json();

        newItems.push({
          id: `custom-photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: resJson.url || dataUrl,
          title: file.name.replace(/\.[^/.]+$/, ''),
          quote: getRandomLoveQuote(),
          caption: '',
          date: todayStr,
          location: '',
          likes: 0,
          isCustomUpload: true,
        });
      }

      const updated = [...photoList, ...newItems];
      setPhotoList(updated);
      await persist(updated);
      showStatus(`成功添加 ${newItems.length} 张照片，已保存至数据库`);
    } catch (err) {
      showError(err instanceof Error ? err.message : '照片上传失败，请重试');
    } finally {
      setIsUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const allSelected = photoList.length > 0 && selectedIds.length === photoList.length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : photoList.map((p) => p.id));
  };

  const handleBatchDelete = () => {
    if (selectedIds.length === 0) return;
    if (selectedIds.length >= photoList.length) {
      showError('请至少保留一张相册照片');
      return;
    }
    if (!window.confirm(`确定要删除选中的 ${selectedIds.length} 张照片吗？该操作将同步到数据库。`)) return;

    const updated = photoList.filter((p) => !selectedIds.includes(p.id));
    const removed = photoList.length - updated.length;
    if (editingId && selectedIds.includes(editingId)) setEditingId(null);
    setSelectedIds([]);
    updateList(updated, `已删除 ${removed} 张照片`);
  };

  const handleMove = (index: number, direction: 'left' | 'right') => {
    const targetIdx = direction === 'left' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= photoList.length) return;
    const updated = [...photoList];
    [updated[index], updated[targetIdx]] = [updated[targetIdx], updated[index]];
    updateList(updated);
  };

  const handleUpdateField = (id: string, field: keyof PhotoItem, value: string | number) => {
    setPhotoList((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const handleFinishEdit = () => {
    setEditingId(null);
    persist(photoList);
    showStatus('照片信息已保存');
  };

  const handleReset = () => {
    if (!window.confirm('确定要恢复为初始示范相册吗？当前照片列表将被替换。')) return;
    setSelectedIds([]);
    setEditingId(null);
    updateList([...INITIAL_PHOTOS], '已恢复初始示范相册');
  };

  return (
    <div className="space-y-4">
      {/* 工具栏 */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleUpload}
            className="hidden"
          />
          <button
            onClick={() => uploadInputRef.current?.click()}
            disabled={isUploading || isBusy}
            className="px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 active:scale-[0.98] transition-all flex items-center gap-1.5 disabled:opacity-50"
          >
            <ImagePlus size={14} className="text-[#E3C98F]" />
            <span>{isUploading ? '上传处理中...' : '上传新照片'}</span>
          </button>

          <label className="flex items-center gap-1.5 px-2.5 py-2.5 text-xs text-stone-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              disabled={photoList.length === 0}
              className="w-3.5 h-3.5 accent-[#C9A86A] cursor-pointer"
            />
            <span>全选</span>
          </label>

          <button
            onClick={handleBatchDelete}
            disabled={selectedIds.length === 0 || isBusy}
            className="px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-50 text-rose-600 text-xs flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            <Trash2 size={13} />
            <span>批量删除{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
          </button>

          <button
            onClick={handleReset}
            disabled={isBusy}
            className="px-3 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RotateCcw size={12} />
            <span>重置</span>
          </button>

          <span className="ml-auto text-[11px] text-stone-400">
            共 {photoList.length} 张照片
          </span>
        </div>

        {statusMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Check size={13} className="text-emerald-600 shrink-0" />
            <span className="truncate">{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <X size={13} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* 照片列表 */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden divide-y divide-stone-100">
        {photoList.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-400">相册暂无照片，请先上传</div>
        ) : (
          photoList.map((photo, index) => {
            const isEditing = editingId === photo.id;
            const isSelected = selectedIds.includes(photo.id);

            return (
              <div key={photo.id} className={isSelected ? 'bg-amber-50/40' : ''}>
                <div className="flex items-center gap-2.5 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(photo.id)}
                    disabled={isBusy}
                    aria-label={`选择照片 ${index + 1}`}
                    className="w-3.5 h-3.5 accent-[#C9A86A] shrink-0 cursor-pointer"
                  />
                  <span className="w-5 shrink-0 text-[10px] text-stone-400 font-mono text-right">
                    {index + 1}
                  </span>
                  <div className="w-12 h-16 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                    {photo.url ? (
                      <img
                        src={photo.url}
                        alt={photo.title || '婚纱照'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-300">
                        <ImageOff size={16} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif-luxury text-sm font-medium text-stone-900 truncate">
                      {photo.title || `照片 ${index + 1}`}
                    </h4>
                    <p className="text-[11px] text-stone-500 italic truncate mt-0.5">
                      {photo.quote || '愿执子之手，与子偕老，此生共白头'}
                    </p>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">
                      {[photo.location, photo.date].filter(Boolean).join(' · ') || '未填写拍摄信息'}
                      {` · ${photo.likes || 0} 赞`}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleMove(index, 'left')}
                      disabled={index === 0 || isBusy}
                      title="前移"
                      className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-stone-900 disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      onClick={() => handleMove(index, 'right')}
                      disabled={index === photoList.length - 1 || isBusy}
                      title="后移"
                      className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-stone-900 disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <ArrowRight size={12} />
                    </button>
                    <button
                      onClick={() => setEditingId(isEditing ? null : photo.id)}
                      disabled={isBusy}
                      className={`p-1.5 rounded-lg border text-[11px] flex items-center gap-1 transition-colors disabled:opacity-30 ${
                        isEditing
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 text-[#B08D4F] hover:text-stone-900'
                      }`}
                      title={isEditing ? '收起编辑' : '修改'}
                    >
                      <PencilLine size={12} />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="px-3 pb-3.5 pl-[4.75rem] space-y-2">
                    <input
                      type="text"
                      value={photo.title || ''}
                      onChange={(e) => handleUpdateField(photo.id, 'title', e.target.value)}
                      placeholder="照片标题"
                      className="text-xs font-medium text-stone-800 border border-stone-300 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={photo.quote || ''}
                        onChange={(e) => handleUpdateField(photo.id, 'quote', e.target.value)}
                        placeholder="爱情寄语（显示在相册卡片上）"
                        className="text-xs text-stone-800 border border-stone-300 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                      />
                      <button
                        onClick={() => handleUpdateField(photo.id, 'quote', getRandomLoveQuote())}
                        title="随机换一句"
                        className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 text-[#C9A86A] shrink-0"
                      >
                        <Sparkles size={12} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={photo.caption || ''}
                      onChange={(e) => handleUpdateField(photo.id, 'caption', e.target.value)}
                      placeholder="副标题 / 长语录"
                      className="text-xs text-stone-700 border border-stone-300 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={photo.location || ''}
                        onChange={(e) => handleUpdateField(photo.id, 'location', e.target.value)}
                        placeholder="拍摄地点"
                        className="text-xs text-stone-600 border border-stone-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                      />
                      <input
                        type="text"
                        value={photo.date || ''}
                        onChange={(e) => handleUpdateField(photo.id, 'date', e.target.value)}
                        placeholder="拍摄日期"
                        className="text-xs text-stone-600 border border-stone-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-stone-500">祝福点赞数</label>
                      <input
                        type="number"
                        min={0}
                        value={photo.likes || 0}
                        onChange={(e) =>
                          handleUpdateField(photo.id, 'likes', Math.max(0, parseInt(e.target.value, 10) || 0))
                        }
                        className="w-24 text-xs text-stone-700 border border-stone-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#C9A86A]"
                      />
                      <button
                        onClick={handleFinishEdit}
                        disabled={isBusy}
                        className="ml-auto px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs flex items-center gap-1 disabled:opacity-50"
                      >
                        <Check size={12} className="text-[#E3C98F]" />
                        保存
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};