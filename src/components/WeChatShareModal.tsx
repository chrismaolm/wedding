import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { PhotoItem, CoupleInfo } from '../types/wedding.ts';
import { getShareCardPayload } from '../utils/wechatShare.ts';
import { X, Download, Copy, Check, Share2, Sparkles, Image as ImageIcon } from 'lucide-react';

interface WeChatShareModalProps {
  couple: CoupleInfo;
  activePhoto: PhotoItem;
  onClose: () => void;
}

export const WeChatShareModal: React.FC<WeChatShareModalProps> = ({
  couple,
  activePhoto,
  onClose,
}) => {
  const [isWeChat, setIsWeChat] = useState<boolean>(false);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shareCard = getShareCardPayload(couple, activePhoto);

  useEffect(() => {
    // Detect WeChat environment
    const ua = navigator.userAgent.toLowerCase();
    setIsWeChat(ua.includes('micromessenger'));

    // Generate wedding invitation share poster
    generatePoster();
  }, [couple, activePhoto]);

  const generatePoster = async () => {
    setIsGenerating(true);
    try {
      const currentUrl = window.location.href;
      // Generate QR Code data URL
      const qrDataUrl = await QRCode.toDataURL(currentUrl, {
        width: 180,
        margin: 1,
        color: {
          dark: '#2C221E',
          light: '#FFFFFF',
        },
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const posterWidth = 750;
      const posterHeight = 1200;
      canvas.width = posterWidth;
      canvas.height = posterHeight;

      // 1. Draw elegant cream silk background
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(0, 0, posterWidth, posterHeight);

      // Subtle border frame
      ctx.strokeStyle = '#E8D5CE';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, posterWidth - 56, posterHeight - 56);

      ctx.strokeStyle = '#C9A86A';
      ctx.lineWidth = 1;
      ctx.strokeRect(36, 36, posterWidth - 72, posterHeight - 72);

      // 2. Top Header Title
      ctx.fillStyle = '#C9A86A';
      ctx.font = '22px serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦  WEDDING INVITATION  ✦', posterWidth / 2, 85);

      // Couple Names
      ctx.fillStyle = '#1C1917';
      ctx.font = 'bold 54px serif';
      ctx.fillText(`${couple.partner1}  ＆  ${couple.partner2}`, posterWidth / 2, 160);

      // Poetic line
      ctx.fillStyle = '#78716C';
      ctx.font = 'italic 24px serif';
      const motto = (couple.quote || '执子之手，与子偕老').replace(/[，,]/g, ' · ');
      ctx.fillText(`“${motto}”`, posterWidth / 2, 205);

      // 3. Main Wedding Photo
      const photoImg = new Image();
      photoImg.crossOrigin = 'anonymous';

      await new Promise<void>((resolve) => {
        photoImg.onload = () => resolve();
        photoImg.onerror = () => resolve();
        photoImg.src = activePhoto.url;
      });

      const photoX = 64;
      const photoY = 240;
      const photoW = posterWidth - 128;
      const photoH = 600;

      // Draw rounded card shadow
      ctx.save();
      ctx.shadowColor = 'rgba(40, 30, 25, 0.18)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 24);
      ctx.fill();
      ctx.restore();

      // Clip photo with rounded corners
      ctx.save();
      drawRoundedRect(ctx, photoX + 8, photoY + 8, photoW - 16, photoH - 16, 20);
      ctx.clip();
      if (photoImg.complete && photoImg.naturalWidth > 0) {
        drawImageCover(ctx, photoImg, photoX + 8, photoY + 8, photoW - 16, photoH - 16);
      } else {
        ctx.fillStyle = '#E8D5CE';
        ctx.fillRect(photoX + 8, photoY + 8, photoW - 16, photoH - 16);
      }
      ctx.restore();

      // 4. Time & Venue Block
      const detailsY = 880;
      ctx.fillStyle = '#1C1917';
      ctx.font = '600 28px serif';
      ctx.textAlign = 'center';
      ctx.fillText(couple.date || '2026.11.13 农历十月初五', posterWidth / 2, detailsY);

      ctx.fillStyle = '#57534E';
      ctx.font = '22px serif';
      ctx.fillText(couple.venue || '河南省安阳市汤阴县 · 中翊酒店水晶厅', posterWidth / 2, detailsY + 36);

      // Thin divider
      ctx.strokeStyle = 'rgba(201, 168, 106, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(posterWidth / 2 - 120, detailsY + 60);
      ctx.lineTo(posterWidth / 2 + 120, detailsY + 60);
      ctx.stroke();

      // 5. QR Code & Scan text
      const qrImg = new Image();
      await new Promise<void>((resolve) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => resolve();
        qrImg.src = qrDataUrl;
      });

      const qrSize = 130;
      const qrX = posterWidth / 2 - qrSize / 2;
      const qrY = 980;

      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = '#A8A29E';
      ctx.font = '20px sans-serif';
      ctx.fillText('长按识别二维码 · 开启电子相册', posterWidth / 2, 1145);

      const generatedData = canvas.toDataURL('image/jpeg', 0.92);
      setPosterUrl(generatedData);
    } catch (err) {
      console.error('Failed to generate poster', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };

  const drawImageCover = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const destRatio = w / h;
    let sX = 0,
      sY = 0,
      sW = img.naturalWidth,
      sH = img.naturalHeight;

    if (imgRatio > destRatio) {
      sW = img.naturalHeight * destRatio;
      sX = (img.naturalWidth - sW) / 2;
    } else {
      sH = img.naturalWidth / destRatio;
      sY = (img.naturalHeight - sH) / 2;
    }
    ctx.drawImage(img, sX, sY, sW, sH, x, y, w, h);
  };

  // Copy share text to clipboard
  const handleCopyText = () => {
    const text = `诚邀见证 🕊️ | ${couple.partner1} ＆ ${couple.partner2} 的婚礼电子相册\n\n📅 时间：${couple.date}\n📍 地点：${couple.venue}\n\n点击开启浪漫相册：${window.location.href}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2600);
  };

  // Download / Save poster image
  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `${couple.partner1}_${couple.partner2}_婚礼朋友圈海报.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-200">
      {/* WeChat Floating Arrow Prompt if in WeChat browser */}
      {isWeChat && (
        <div className="fixed top-2 right-4 z-60 pointer-events-none flex flex-col items-end animate-bounce">
          <div className="text-amber-300 text-3xl font-bold">↗</div>
          <div className="bg-stone-900/90 text-white text-xs px-3 py-1.5 rounded-xl backdrop-blur-md shadow-xl border border-white/20 -mt-1">
            点击右上角「···」发送给朋友
          </div>
        </div>
      )}

      <div className="w-full sm:max-w-md max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl border border-stone-200 overflow-y-auto flex flex-col animate-in slide-in-from-bottom-6 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h3 className="font-serif-luxury text-base font-semibold text-stone-900">
              分享到微信
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>

        {/* WeChat link card preview */}
        <div className="mt-3">
          <p className="text-[10px] text-stone-400 tracking-widest text-center mb-2">
            微信分享卡片 · 效果预览
          </p>
          <div className="rounded-2xl bg-[#EDEDED] p-3">
            <div className="bg-white rounded-lg p-2.5 flex gap-2.5 shadow-sm">
              <img
                src={activePhoto.url}
                alt="分享缩略图"
                className="w-[56px] h-[56px] rounded object-cover bg-stone-100 shrink-0"
              />
              <div className="min-w-0 flex flex-col justify-center">
                <p className="text-[12px] font-medium text-stone-900 leading-snug line-clamp-2">
                  {shareCard.title}
                </p>
                <p className="text-[10px] text-stone-500 mt-1 truncate">{shareCard.desc}</p>
                <p className="text-[9px] text-stone-400 mt-0.5">婚礼电子相册</p>
              </div>
            </div>
          </div>
          <div className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200/60 p-2.5 text-[11px] leading-relaxed text-stone-600">
            {isWeChat
              ? '卡片已准备就绪：点击右上角「···」→「发送给朋友」，好友将收到带缩略图的邀请卡片，点击卡片即可进入本相册。'
              : '请复制下方链接，在微信中打开本页；再点击右上角「···」发送给朋友，即可分享带缩略图的卡片，好友点击直达相册。'}
          </div>
        </div>

        {/* Poster Preview Card */}
        <div className="my-3 flex flex-col items-center">
          <div className="relative w-56 sm:w-64 aspect-[9/14.5] rounded-xl overflow-hidden shadow-xl border border-stone-200/80 bg-stone-50 flex items-center justify-center">
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center text-stone-400 gap-2">
                <Sparkles size={20} className="animate-spin text-[#C9A86A]" />
                <span className="text-xs">正在渲染朋友圈海报...</span>
              </div>
            ) : posterUrl ? (
              <img
                src={posterUrl}
                alt="朋友圈邀请海报"
                className="w-full h-full object-contain select-none"
              />
            ) : null}
          </div>
          <p className="text-[11px] text-stone-500 mt-2">
            长按图片可直接保存，或点击下方按钮保存发送至朋友圈
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2 border-t border-stone-100">
          <button
            onClick={handleDownloadPoster}
            disabled={!posterUrl}
            className="w-full py-2.5 px-4 rounded-xl bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 active:scale-98 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Download size={14} className="text-[#C9A86A]" />
            <span>保存高清海报发朋友圈</span>
          </button>

          <button
            onClick={handleCopyText}
            className="w-full py-2.5 px-4 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-medium active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check size={14} className="text-emerald-600" />
                <span className="text-emerald-600 font-semibold">
                  已复制邀请词与链接，去微信粘贴！
                </span>
              </>
            ) : (
              <>
                <Copy size={14} className="text-stone-500" />
                <span>一键复制微信邀请语与链接</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
