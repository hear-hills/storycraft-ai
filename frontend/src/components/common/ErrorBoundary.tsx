// frontend/src/components/common/ErrorBoundary.tsx
// 增强版错误边界 - 支持错误日志上报、重试机制、错误详情展示

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ExclamationTriangleIcon, ArrowPathIcon, BugAntIcon } from '@heroicons/react/24/outline';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  /** 错误回调 */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** 组件名称（用于错误日志标识） */
  componentName?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  retryCount: number;
}

// 错误日志存储
interface ErrorLogEntry {
  timestamp: number;
  componentName: string;
  error: string;
  stack?: string;
}

const MAX_ERROR_LOGS = 50;
let errorLogs: ErrorLogEntry[] = [];

export function getErrorLogs(): ErrorLogEntry[] {
  return [...errorLogs];
}

export function clearErrorLogs(): void {
  errorLogs = [];
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    retryCount: 0,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { onError, componentName = 'Unknown' } = this.props;

    // 记录错误日志
    const entry: ErrorLogEntry = {
      timestamp: Date.now(),
      componentName,
      error: error.message,
      stack: error.stack,
    };

    errorLogs = [entry, ...errorLogs].slice(0, MAX_ERROR_LOGS);

    // 控制台输出
    console.error(`[ErrorBoundary:${componentName}]`, error, errorInfo);

    // 回调
    onError?.(error, errorInfo);

    this.setState({ errorInfo });
  }

  private handleRetry = () => {
    const { retryCount } = this.state;
    if (retryCount >= 3) return;

    this.setState({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      retryCount: retryCount + 1,
    });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { error, retryCount } = this.state;
      const canRetry = retryCount < 3;

      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
          <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mb-4">
            <ExclamationTriangleIcon className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-semibold text-gray-200 mb-2">出现了一些问题</h2>
          <p className="text-gray-400 mb-2 text-center max-w-md">
            {error?.message || '发生了未知错误'}
          </p>
          {error?.stack && (
            <details className="mb-4 max-w-lg">
              <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-400 flex items-center gap-1">
                <BugAntIcon className="w-3 h-3" />
                错误详情
              </summary>
              <pre className="mt-2 p-3 rounded-lg bg-gray-900 border border-gray-800 text-xs text-gray-400 overflow-x-auto max-h-40">
                {error.stack}
              </pre>
            </details>
          )}

          <div className="flex items-center gap-3">
            {canRetry && (
              <button
                onClick={this.handleRetry}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
              >
                <ArrowPathIcon className="w-4 h-4" />
                重试 ({3 - retryCount})
              </button>
            )}
            <button
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm transition-colors"
            >
              重新加载页面
            </button>
          </div>
          {!canRetry && (
            <p className="mt-3 text-xs text-gray-500">
              多次重试后仍然失败，建议重新加载页面
            </p>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
