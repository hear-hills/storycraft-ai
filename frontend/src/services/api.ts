// frontend/src/services/api.ts
// 增强版API服务 - 支持重试机制、离线检测、统一错误处理

import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

// 重试配置
interface RetryConfig {
  maxRetries: number;
  retryDelay: number;
  retryableStatuses: number[];
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 2,
  retryDelay: 1000,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
};

// 错误类型
export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string,
    public hint?: string,
    public isNetworkError: boolean = false,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// 离线检测
let isOnline = navigator.onLine;
window.addEventListener('online', () => { isOnline = true; });
window.addEventListener('offline', () => { isOnline = false; });

export function isOnlineStatus(): boolean {
  return isOnline;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 — 仅做离线检测，Authorization 由 AuthContext 统一设置
api.interceptors.request.use(
  (config) => {
    // 离线检测
    if (!isOnline) {
      return Promise.reject(new ApiError(
        '网络已断开，请检查网络连接后重试',
        undefined,
        'NETWORK_OFFLINE',
        undefined,
        true
      ));
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean; _retryCount?: number };
    const requestUrl = String(originalRequest?.url || '');

    // 网络层错误（无响应）要优先处理，避免认证接口直接落入“未知错误”。
    if (!error.response) {
      if (error.code === 'ECONNABORTED' || /timeout/i.test(String(error.message || ''))) {
        return Promise.reject(new ApiError(
          '请求超时，请检查网络或稍后重试',
          undefined,
          'REQUEST_TIMEOUT',
          '请确认后端服务可访问，或提高网络稳定性',
          true
        ));
      }

      if (error.message === 'Network Error') {
        return Promise.reject(new ApiError(
          '网络连接失败，请检查服务器是否运行',
          undefined,
          'NETWORK_ERROR',
          '请确认后端服务已启动，或检查 API 地址配置',
          true
        ));
      }

      return Promise.reject(new ApiError(
        error.message || '请求未到达服务器，请检查网络连接',
        undefined,
        'REQUEST_FAILED',
        undefined,
        true
      ));
    }

    // 认证相关接口出错时，不自动重试（由调用方处理）
    if (requestUrl.includes('/auth/login') || 
        requestUrl.includes('/auth/register') || 
        requestUrl.includes('/auth/refresh') ||
        requestUrl.includes('/auth/logout')) {
      return Promise.reject(formatError(error));
    }

    const status = error.response.status;

    // 402错误 - 授权过期，跳转激活页
    if (status === 402) {
      if (!window.location.pathname.includes('/activation')) {
        window.location.href = '/activation';
      }
      return Promise.reject(new ApiError('试用期已结束，请激活软件', 402, 'LICENSE_EXPIRED'));
    }

    // 401错误 - 自动刷新token
    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { refreshAuth } = useAuth.getState();
        await refreshAuth();

        const { accessToken } = useAuth.getState();
        if (!accessToken) {
          throw new Error('刷新后未拿到访问令牌');
        }

        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        const { logout } = useAuth.getState();
        await logout();
        window.location.href = '/login';
        return Promise.reject(new ApiError('登录已过期，请重新登录', 401, 'AUTH_EXPIRED'));
      }
    }

    // 可重试的状态码
    const retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG;
    if (
      retryConfig.retryableStatuses.includes(status) &&
      originalRequest &&
      !originalRequest._retry &&
      (originalRequest._retryCount || 0) < retryConfig.maxRetries
    ) {
      originalRequest._retry = true;
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;

      // 延迟重试
      await new Promise(resolve => setTimeout(resolve, retryConfig.retryDelay * (originalRequest._retryCount || 1)));

      return api(originalRequest);
    }

    return Promise.reject(formatError(error));
  }
);

// 格式化错误
function formatError(error: AxiosError): ApiError {
  const status = error.response?.status;
  const data = error.response?.data as any;
  const detail = data?.detail || data;

  let message = `请求失败 (${status || '未知'})`;
  let code: string | undefined;
  let hint: string | undefined;

  if (detail) {
    if (typeof detail === 'string') {
      message = detail;
    } else if (Array.isArray(detail)) {
      // Pydantic 验证错误返回数组格式
      const firstError = detail[0];
      if (firstError) {
        message = firstError.msg || firstError.message || message;
        // 提取字段名
        const field = firstError.loc?.slice(1).join('.') || '';
        if (field) {
          message = `${field}: ${message}`;
        }
      }
      code = 'VALIDATION_ERROR';
    } else if (typeof detail === 'object') {
      message = detail.message || detail.msg || message;
      code = detail.code;
      hint = detail.hint;
    }
  }

  // 无响应时优先透传更有价值的底层报错信息
  if (!status && error.message) {
    message = error.message;
  }

  // 常见状态码映射
  if (!code) {
    switch (status) {
      case 400:
        message = detail || '请求参数错误';
        code = 'BAD_REQUEST';
        break;
      case 401:
        message = detail || '认证失败，请检查邮箱和密码';
        code = 'UNAUTHORIZED';
        break;
      case 403:
        message = '没有权限执行此操作';
        code = 'FORBIDDEN';
        break;
      case 404:
        message = '请求的资源不存在';
        code = 'NOT_FOUND';
        break;
      case 409:
        message = detail || '资源冲突';
        code = 'CONFLICT';
        break;
      case 422:
        message = detail || '请求数据验证失败';
        code = 'VALIDATION_ERROR';
        break;
      case 429:
        message = '请求过于频繁，请稍后重试';
        code = 'RATE_LIMITED';
        hint = '请等待一段时间后再试';
        break;
      case 500:
        message = '服务器内部错误';
        code = 'SERVER_ERROR';
        hint = '请稍后重试，或联系管理员';
        break;
      case 502:
      case 503:
        message = '服务暂时不可用';
        code = 'SERVICE_UNAVAILABLE';
        hint = '服务器正在维护或过载，请稍后重试';
        break;
    }
  }

  return new ApiError(message, status, code, hint);
}

// 带 toast 提示的错误处理包装
export async function apiCall<T>(
  request: () => Promise<T>,
  options?: {
    errorMessage?: string;
    showToast?: boolean;
  }
): Promise<T> {
  const { errorMessage, showToast = true } = options || {};
  try {
    return await request();
  } catch (error) {
    if (error instanceof ApiError) {
      if (showToast && !error.isNetworkError) {
        toast.error(errorMessage || error.message, {
          duration: 4000,
        });
      }
      // 网络错误特殊处理
      if (error.isNetworkError) {
        toast.error('⚠️ ' + error.message, {
          duration: 6000,
          icon: '📡',
        });
      }
    } else if (error instanceof Error) {
      if (showToast) {
        toast.error(errorMessage || error.message);
      }
    }
    throw error;
  }
}

// 流式请求
export async function chatStream(payload: Record<string, unknown>): Promise<ReadableStreamDefaultReader<Uint8Array>> {
  if (!isOnline) {
    throw new ApiError(
      '网络已断开，请检查网络连接后重试',
      undefined,
      'NETWORK_OFFLINE',
      undefined,
      true
    );
  }

  const { accessToken } = useAuth.getState();
  const response = await fetch(`${API_BASE_URL}/chat/message/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok || !response.body) {
    const detail = await response.json().catch(() => null);
    throw new ApiError(
      detail?.detail?.message || `Stream request failed (${response.status})`,
      response.status,
      detail?.detail?.code,
      detail?.detail?.hint
    );
  }

  return response.body.getReader();
}
