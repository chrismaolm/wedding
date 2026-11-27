import React, { useState, useEffect, useCallback } from 'react';
import { AdminLoginScreen } from './AdminLoginScreen.tsx';
import { AdminDashboard } from './AdminDashboard.tsx';
import { fetchAdminMe } from '../utils/adminApi.ts';
import { getAdminToken, getAdminUsername } from '../utils/apiConfig.ts';

type AuthState = 'checking' | 'guest' | 'authenticated';

export const AdminApp: React.FC = () => {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [username, setUsername] = useState<string>(getAdminUsername());

  const verifySession = useCallback(async () => {
    if (!getAdminToken()) {
      setAuthState('guest');
      return;
    }
    const me = await fetchAdminMe();
    if (me) {
      setUsername(me.username);
      setAuthState('authenticated');
    } else {
      setAuthState('guest');
    }
  }, []);

  useEffect(() => {
    verifySession();

    const handleUnauthorized = () => setAuthState('guest');
    window.addEventListener('wedding_admin_unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('wedding_admin_unauthorized', handleUnauthorized);
    };
  }, [verifySession]);

  if (authState === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#C9A86A]/30 border-t-[#C9A86A] rounded-full animate-spin" />
          <p className="font-art-serif text-xs tracking-widest text-stone-500">正在验证登录状态...</p>
        </div>
      </div>
    );
  }

  if (authState === 'guest') {
    return (
      <AdminLoginScreen
        onLoggedIn={(name) => {
          setUsername(name);
          setAuthState('authenticated');
        }}
      />
    );
  }

  return (
    <AdminDashboard
      username={username}
      onLoggedOut={() => setAuthState('guest')}
    />
  );
};