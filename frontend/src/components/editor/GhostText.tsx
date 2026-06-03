// frontend/src/components/editor/GhostText.tsx
// 增强版幽灵文本组件 - 支持光标位置感知、流式逐字显示

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface GhostTextProps {
  text: string;
  isVisible: boolean;
  cursorPosition: number;       // 光标在文本中的位置
  editorElement: HTMLTextAreaElement | null;
  onAccept?: () => void;
  onDismiss?: () => void;
  /** 流式逐字显示速度 (ms/字)，0 表示立即显示 */
  streamSpeed?: number;
}

export const GhostText: React.FC<GhostTextProps> = ({
  text,
  isVisible,
  cursorPosition,
  editorElement,
  onAccept,
  onDismiss,
  streamSpeed = 30,
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const streamRef = useRef<ReturnType<typeof setInterval>>();
  const indexRef = useRef(0);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({});

  // 流式逐字显示
  useEffect(() => {
    if (!isVisible || !text) {
      setDisplayedText('');
      setIsStreaming(false);
      indexRef.current = 0;
      return;
    }

    if (streamSpeed <= 0) {
      setDisplayedText(text);
      setIsStreaming(false);
      return;
    }

    setIsStreaming(true);
    indexRef.current = 0;
    setDisplayedText('');

    streamRef.current = setInterval(() => {
      indexRef.current += 1;
      if (indexRef.current >= text.length) {
        setDisplayedText(text);
        setIsStreaming(false);
        if (streamRef.current) clearInterval(streamRef.current);
      } else {
        setDisplayedText(text.slice(0, indexRef.current));
      }
    }, streamSpeed);

    return () => {
      if (streamRef.current) clearInterval(streamRef.current);
    };
  }, [text, isVisible, streamSpeed]);

  // 计算光标位置对应的屏幕坐标
  const updatePosition = useCallback(() => {
    if (!editorElement || !isVisible) return;

    const { selectionStart } = editorElement;
    const textBefore = editorElement.value.slice(0, selectionStart);
    const lines = textBefore.split('\n');
    const currentLineIndex = lines.length - 1;
    const currentLineText = lines[currentLineIndex] || '';

    // 创建镜像元素测量文本宽度
    const mirror = document.createElement('div');
    const style = window.getComputedStyle(editorElement);
    mirror.style.cssText = `
      position: absolute;
      top: -9999px;
      left: -9999px;
      white-space: pre-wrap;
      word-wrap: break-word;
      overflow-wrap: break-word;
      font-family: ${style.fontFamily};
      font-size: ${style.fontSize};
      font-weight: ${style.fontWeight};
      letter-spacing: ${style.letterSpacing};
      line-height: ${style.lineHeight};
      padding: ${style.padding};
      width: ${editorElement.clientWidth}px;
    `;
    mirror.textContent = currentLineText;
    document.body.appendChild(mirror);

    const textWidth = mirror.offsetWidth;
    const lineHeight = parseInt(style.lineHeight) || 32;
    document.body.removeChild(mirror);

    const editorRect = editorElement.getBoundingClientRect();
    const scrollTop = editorElement.scrollTop;

    // 计算光标位置
    const cursorX = editorRect.left + textWidth + 4;
    const cursorY = editorRect.top + (currentLineIndex * lineHeight) - scrollTop + lineHeight;

    setPopupStyle({
      position: 'fixed',
      left: Math.min(cursorX, window.innerWidth - 320),
      top: Math.min(cursorY + 8, window.innerHeight - 120),
      zIndex: 1000,
    });
  }, [editorElement, isVisible]);

  useEffect(() => {
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [updatePosition, cursorPosition, text]);

  if (!isVisible || !text) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="ghost-text-popup"
        initial={{ opacity: 0, y: -8, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -4, scale: 0.95 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        style={popupStyle}
        className="pointer-events-auto"
      >
        <div className="rounded-xl border border-purple-500/30 bg-gray-900/95 backdrop-blur-sm shadow-2xl shadow-purple-900/20 overflow-hidden min-w-[240px] max-w-[400px]">
          {/* 幽灵文本内容 */}
          <div className="px-4 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
              <span className="text-[10px] text-purple-400 font-medium uppercase tracking-wider">
                {isStreaming ? 'AI 生成中...' : 'AI 建议'}
              </span>
            </div>
            <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap font-serif">
              {displayedText}
              {isStreaming && (
                <motion.span
                  animate={{ opacity: [1, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className="inline-block w-0.5 h-4 bg-purple-400 ml-0.5 align-middle"
                />
              )}
            </p>
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center justify-between px-4 py-2 bg-gray-800/80 border-t border-gray-700/50">
            <div className="flex items-center gap-2">
              <button
                onClick={onAccept}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                采纳
                <kbd className="ml-1 px-1 py-0.5 rounded bg-purple-700/50 text-[9px] text-purple-200">Tab</kbd>
              </button>
              <button
                onClick={onDismiss}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs font-medium transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                忽略
                <kbd className="ml-1 px-1 py-0.5 rounded bg-gray-600/50 text-[9px] text-gray-400">Esc</kbd>
              </button>
            </div>
            {isStreaming && (
              <span className="text-[10px] text-gray-500">
                {displayedText.length}/{text.length}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
