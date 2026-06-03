// frontend/src/components/layout/ThreePanelLayout.tsx
// 三面板布局 - 支持移动端响应式

import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

interface ThreePanelLayoutProps {
  left?: React.ReactNode;
  center: React.ReactNode;
  right?: React.ReactNode;
  leftTitle?: string;
  rightTitle?: string;
  leftWidth?: number;
  rightWidth?: number;
  className?: string;
  /** 移动端默认显示的面板: 'center' | 'left' | 'right' */
  mobileDefaultPanel?: 'center' | 'left' | 'right';
}

export const ThreePanelLayout: React.FC<ThreePanelLayoutProps> = ({
  left,
  center,
  right,
  leftTitle = '导航',
  rightTitle = '面板',
  leftWidth = 260,
  rightWidth = 320,
  className,
  mobileDefaultPanel = 'center',
}) => {
  const [isLeftOpen, setIsLeftOpen] = useState(true);
  const [isRightOpen, setIsRightOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'left' | 'center' | 'right'>(mobileDefaultPanel);

  // 检测移动端
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // 移动端：面板切换
  const switchMobilePanel = useCallback((panel: 'left' | 'center' | 'right') => {
    setMobilePanel(panel);
  }, []);

  // 桌面端渲染
  if (!isMobile) {
    return (
      <div className={cn('flex h-full overflow-hidden', className)}>
        {/* ── 左面板 ─────────────────────────── */}
        {left && (
          <>
            <motion.aside
              animate={{ width: isLeftOpen ? leftWidth : 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="flex-shrink-0 overflow-hidden border-r border-gray-800 bg-gray-900/60"
            >
              <div
                className="h-full overflow-y-auto"
                style={{ width: leftWidth }}
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
                  <span className="text-sm font-medium text-gray-300">{leftTitle}</span>
                </div>
                <div className="p-3">{left}</div>
              </div>
            </motion.aside>

            <button
              onClick={() => setIsLeftOpen(v => !v)}
              className="flex-shrink-0 w-5 flex items-center justify-center bg-gray-900 hover:bg-gray-800 border-r border-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
            >
              {isLeftOpen ? (
                <ChevronLeftIcon className="w-3.5 h-3.5" />
              ) : (
                <ChevronRightIcon className="w-3.5 h-3.5" />
              )}
            </button>
          </>
        )}

        {/* ── 中心内容 ─────────────────────────── */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-gray-950">
          {center}
        </main>

        {/* ── 右面板 ─────────────────────────── */}
        {right && (
          <>
            <button
              onClick={() => setIsRightOpen(v => !v)}
              className="flex-shrink-0 w-5 flex items-center justify-center bg-gray-900 hover:bg-gray-800 border-l border-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
            >
              {isRightOpen ? (
                <ChevronRightIcon className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeftIcon className="w-3.5 h-3.5" />
              )}
            </button>

            <motion.aside
              animate={{ width: isRightOpen ? rightWidth : 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="flex-shrink-0 overflow-hidden border-l border-gray-800 bg-gray-900/60"
            >
              <div
                className="h-full overflow-y-auto"
                style={{ width: rightWidth }}
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
                  <span className="text-sm font-medium text-gray-300">{rightTitle}</span>
                </div>
                <div className="p-3">{right}</div>
              </div>
            </motion.aside>
          </>
        )}
      </div>
    );
  }

  // ── 移动端渲染 ─────────────────────────────
  return (
    <div className={cn('flex flex-col h-full overflow-hidden', className)}>
      {/* 移动端面板切换标签 */}
      <div className="flex items-center border-b border-gray-800 bg-gray-900/90 flex-shrink-0">
        {left && (
          <button
            onClick={() => switchMobilePanel('left')}
            className={cn(
              'flex-1 px-3 py-2.5 text-xs font-medium transition-colors',
              mobilePanel === 'left'
                ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-600/10'
                : 'text-gray-500 hover:text-gray-300'
            )}
          >
            {leftTitle}
          </button>
        )}
        <button
          onClick={() => switchMobilePanel('center')}
          className={cn(
            'flex-1 px-3 py-2.5 text-xs font-medium transition-colors',
            mobilePanel === 'center'
              ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-600/10'
              : 'text-gray-500 hover:text-gray-300'
          )}
        >
          编辑器
        </button>
        {right && (
          <button
            onClick={() => switchMobilePanel('right')}
            className={cn(
              'flex-1 px-3 py-2.5 text-xs font-medium transition-colors',
              mobilePanel === 'right'
                ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-600/10'
                : 'text-gray-500 hover:text-gray-300'
            )}
          >
            {rightTitle}
          </button>
        )}
      </div>

      {/* 移动端面板内容 */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {mobilePanel === 'left' && left && (
            <motion.div
              key="mobile-left"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 overflow-y-auto bg-gray-950"
            >
              <div className="p-3">{left}</div>
            </motion.div>
          )}

          {mobilePanel === 'center' && (
            <motion.div
              key="mobile-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 overflow-y-auto bg-gray-950"
            >
              {center}
            </motion.div>
          )}

          {mobilePanel === 'right' && right && (
            <motion.div
              key="mobile-right"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 overflow-y-auto bg-gray-950"
            >
              <div className="p-3">{right}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
