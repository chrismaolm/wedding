import {
  resolveApiUrl,
  getAdminToken,
  getAdminUsername,
  setAdminSession,
  clearAdminSession,
  notifyAdminUnauthorized,
} from './apiConfig.ts';

export interface AdminLoginResult {
  token: string;
  username: string;
  expiresAt?: string;
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.detail === 'string') return data.detail;
    if (data && typeof data.error === 'string') return data.error;
  } catch {
    // ignore
  }
  return `请求失败 (HTTP ${res.status})`;
}

export async function adminLogin(username: string, password: string): Promise<AdminLoginResult> {
  let res: Response;
  try {
    res = await fetch(resolveApiUrl('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new Error('无法连接后端服务，请确认 Python 后端已启动');
  }

  if (!res.ok) {
    throw new Error(await parseError(res));
  }

  const data = await res.json();
  if (!data?.token) {
    throw new Error('登录响应异常，请稍后重试');
  }
  setAdminSession(data.token, data.username || username);
  return data;
}

/** 校验当前登录态; 无效时返回 null */
export async function fetchAdminMe(): Promise<{ username: string } | null> {
  const token = getAdminToken();
  if (!token) return null;

  try {
    const res = await fetch(resolveApiUrl('/api/admin/me'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      clearAdminSession();
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    return { username: data.username };
  } catch {
    return null;
  }
}

export async function adminLogout(): Promise<void> {
  const token = getAdminToken();
  clearAdminSession();
  if (!token) return;
  try {
    await fetch(resolveApiUrl('/api/admin/logout'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // 本地登出已完成, 忽略网络错误
  }
}

export async function adminChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const token = getAdminToken();
  if (!token) throw new Error('登录已过期，请重新登录');

  let res: Response;
  try {
    res = await fetch(resolveApiUrl('/api/admin/change-password'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  } catch {
    throw new Error('无法连接后端服务，请稍后重试');
  }

  if (res.status === 401) {
    notifyAdminUnauthorized();
    throw new Error('登录已过期，请重新登录');
  }
  if (!res.ok) {
    throw new Error(await parseError(res));
  }

  const data = await res.json();
  if (data?.token) {
    setAdminSession(data.token, getAdminUsername());
  }
}

/** 带管理员鉴权的 fetch, 登录失效时自动清除登录态并抛出错误 */
export async function adminFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getAdminToken();
  if (!token) throw new Error('登录已过期，请重新登录');

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    notifyAdminUnauthorized();
    throw new Error('登录已过期，请重新登录');
  }
  return res;
}