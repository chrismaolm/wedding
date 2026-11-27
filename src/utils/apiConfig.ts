/**
 * API 配置与路由解析工具
 * 支持前后端分离架构：
 * 1. 本地独立部署模式：通过 VITE_API_BASE_URL (如 http://localhost:8000) 直连 Python 后端
 * 2. 容器同源部署模式：当 VITE_API_BASE_URL 为空时，自动使用相对路径 /api/*
 */

export function getApiBaseUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  return '';
}

// ================= 管理员登录态 =================
const ADMIN_TOKEN_KEY = 'wedding_admin_token';
const ADMIN_USERNAME_KEY = 'wedding_admin_username';

export function getAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getAdminUsername(): string {
  try {
    return localStorage.getItem(ADMIN_USERNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminSession(token: string, username: string): void {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    localStorage.setItem(ADMIN_USERNAME_KEY, username);
  } catch {
    // ignore
  }
}

export function clearAdminSession(): void {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USERNAME_KEY);
  } catch {
    // ignore
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** 登录失效时清除本地登录态并广播事件, 由后台页面跳回登录界面 */
export function notifyAdminUnauthorized(): void {
  clearAdminSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wedding_admin_unauthorized'));
  }
}

export function resolveApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return cleanPath;
  return `${baseUrl}${cleanPath}`;
}

export function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }
  const baseUrl = getApiBaseUrl();
  if (baseUrl && (url.startsWith('/api/uploads/') || url.startsWith('/api/music/audio'))) {
    return `${baseUrl}${url}`;
  }
  return url;
}
