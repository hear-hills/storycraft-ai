// frontend/src/hooks/useAuth.ts

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/services/api';

interface User {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  role: string;
  subscriptionTier: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  desktopLogin: () => Promise<boolean>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
}

interface RegisterData {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const response = await api.post('/auth/login', { email, password });
          const { access_token, refresh_token, user } = response.data;
          
          set({
            user,
            accessToken: access_token,
            refreshToken: refresh_token,
            isAuthenticated: true,
            isLoading: false,
          });
          
          // 设置API默认头部
          api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      desktopLogin: async (): Promise<boolean> => {
        // 单机桌面模式：免密码自动登录。失败（如桌面模式未启用）时返回 false。
        try {
          const response = await api.post('/auth/desktop-login');
          const { access_token, refresh_token, user } = response.data;

          set({
            user,
            accessToken: access_token,
            refreshToken: refresh_token,
            isAuthenticated: true,
            isLoading: false,
          });

          api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
          return true;
        } catch {
          return false;
        }
      },

      register: async (data: RegisterData) => {
        set({ isLoading: true });
        try {
          // 将前端驼峰字段映射为后端下划线字段
          const payload = {
            email: data.email,
            username: data.username,
            password: data.password,
            display_name: data.displayName,
          };
          const response = await api.post('/auth/register', payload);
          const { access_token, refresh_token, user } = response.data;
          
          set({
            user,
            accessToken: access_token,
            refreshToken: refresh_token,
            isAuthenticated: true,
            isLoading: false,
          });
          
          api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        const { refreshToken } = get();
        try {
          await api.post('/auth/logout', { refresh_token: refreshToken });
        } catch {
          // 即使登出请求失败，也清除本地状态
        } finally {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
          delete api.defaults.headers.common['Authorization'];
        }
      },

      refreshAuth: async () => {
        const { refreshToken } = get();
        if (!refreshToken) {
          set({ isAuthenticated: false });
          throw new Error('缺少刷新令牌');
        }

        try {
          const response = await api.post('/auth/refresh', {
            refresh_token: refreshToken,
          });

          const { access_token } = response.data;
          set({ accessToken: access_token });
          api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
        } catch (error) {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
          throw error; // 让调用方知道刷新失败
        }
      },

      updateProfile: async (data: Partial<User>) => {
        const response = await api.put('/auth/me', data);
        set({ user: response.data });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);