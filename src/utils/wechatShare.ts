import { CoupleInfo, PhotoItem } from '../types/wedding.ts';
import { resolveApiUrl } from './apiConfig.ts';

const WECHAT_SDK_URL = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';

let sdkPromise: Promise<any> | null = null;
let wxReadyPromise: Promise<any | null> | null = null;

export function isWeChatBrowser(): boolean {
  return typeof navigator !== 'undefined' && /micromessenger/i.test(navigator.userAgent);
}

function loadWeChatSdk(): Promise<any> {
  const existing = (window as any).wx;
  if (existing) return Promise.resolve(existing);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = WECHAT_SDK_URL;
      script.async = true;
      script.onload = () => resolve((window as any).wx);
      script.onerror = () => reject(new Error('微信 JS-SDK 加载失败'));
      document.head.appendChild(script);
    });
  }
  return sdkPromise;
}

function absoluteUrl(url: string): string {
  if (!url) return window.location.origin;
  if (/^https?:\/\//i.test(url)) return url;
  return new URL(url, window.location.origin).href;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export interface ShareCardPayload {
  title: string;
  desc: string;
  link: string;
  imgUrl: string;
}

export function getShareCardPayload(couple: CoupleInfo, photo?: PhotoItem): ShareCardPayload {
  const title = `${couple.partner1} ＆ ${couple.partner2} · 婚礼相册邀请函`;
  const desc = `诚邀见证 ${couple.date}${couple.venue ? ` · ${couple.venue}` : ''}`;
  return {
    title,
    desc,
    link: window.location.href.split('#')[0],
    imgUrl: absoluteUrl(photo?.url || ''),
  };
}

export function updateShareMeta(payload: ShareCardPayload): void {
  document.title = payload.title;
  upsertMeta('name', 'description', payload.desc);
  upsertMeta('property', 'og:title', payload.title);
  upsertMeta('property', 'og:description', payload.desc);
  upsertMeta('property', 'og:image', payload.imgUrl);
  upsertMeta('property', 'og:url', payload.link);
  upsertMeta('name', 'twitter:image', payload.imgUrl);
}

/**
 * 页面加载后调用: 更新分享 meta, 并在微信内通过 JS-SDK 配置分享卡片
 * (自定义标题/描述/缩略图, 点击卡片跳转本相册)。未配置公众号时自动跳过。
 */
export async function setupWeChatShare(couple: CoupleInfo, photo?: PhotoItem): Promise<void> {
  const payload = getShareCardPayload(couple, photo);
  updateShareMeta(payload);

  if (!isWeChatBrowser()) return;

  try {
    const res = await fetch(
      resolveApiUrl(`/api/wechat/jsapi-signature?url=${encodeURIComponent(payload.link)}`)
    );
    const cfg = await res.json();
    if (!cfg?.enabled) return;

    const wx = await loadWeChatSdk();
    if (!wx) return;

    if (!wxReadyPromise) {
      wxReadyPromise = new Promise((resolve) => {
        wx.config({
          debug: false,
          appId: cfg.appId,
          timestamp: cfg.timestamp,
          nonceStr: cfg.nonceStr,
          signature: cfg.signature,
          jsApiList: [
            'updateAppMessageShareData',
            'updateTimelineShareData',
            'onMenuShareAppMessage',
            'onMenuShareTimeline',
          ],
        });
        wx.ready(() => resolve(wx));
        wx.error(() => resolve(null));
      });
    }
    const readyWx = await wxReadyPromise;
    if (!readyWx) return;

    const messageData = {
      title: payload.title,
      desc: payload.desc,
      link: payload.link,
      imgUrl: payload.imgUrl,
    };
    const timelineData = {
      title: payload.title,
      link: payload.link,
      imgUrl: payload.imgUrl,
    };
    readyWx.updateAppMessageShareData?.(messageData);
    readyWx.updateTimelineShareData?.(timelineData);
    // 兼容微信 6.x 旧版客户端
    readyWx.onMenuShareAppMessage?.(messageData);
    readyWx.onMenuShareTimeline?.(timelineData);
  } catch (err) {
    console.warn('微信分享卡片配置失败, 已使用默认链接分享', err);
  }
}