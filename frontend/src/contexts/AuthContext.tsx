// frontend/src/contexts/AuthContext.tsx

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { useAuth as useAuthStore } from '@/hooks/useAuth';
import { api } from '@/services/api';

interface AuthContextType {
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({ isLoading: true });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, refreshAuth, accessToken } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const initializedRef = useRef(false);

  useEffect(() => {
    // 防止 StrictMode 下重复执行
    if (initializedRef.current) return;
    initializedRef.current = true;

    const initAuth = async () => {
      let authed = false;
      if (accessToken) {
        try {
          await refreshAuth();
          authed = true;
        } catch (e) {
          console.debug('Token 刷新失败:', (e as Error).message);
        }
      }
      // 单机桌面模式：未登录时尝试免密码自动登录。
      // 若后端桌面模式未启用，desktopLogin 返回 false，回落到正常登录流程。
      if (!authed && !useAuthStore.getState().isAuthenticated) {
        await useAuthStore.getState().desktopLogin();
      }
      setIsLoading(false);
    };

    initAuth();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 仅在 mount 时执行一次

  // 设置API拦截器（仅设置一次）
  useEffect(() => {
    const interceptorId = api.interceptors.request.use((config) => {
      const token = useAuthStore.getState().accessToken;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    return () => {
      api.interceptors.request.eject(interceptorId);
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
          <p className="text-gray-400">正在加载...</p>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => useContext(AuthContext);
