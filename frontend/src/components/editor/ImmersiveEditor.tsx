// frontend/src/components/editor/ImmersiveEditor.tsx
// 增强版沉浸式编辑器 - 集成富文本编辑器 + 增强幽灵文本

import React, { useRef, useEffect, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useEditor } from '@/hooks/useEditor';
import { RichTextEditor } from './RichTextEditor';
import { GhostText } from './GhostText';

interface ImmersiveEditorProps {
  projectId: string;
  className?: string;
  placeholder?: string;
  autoSaveInterval?: number;
  /** 是否启用富文本模式 */
  richText?: boolean;
  /** 外部幽灵文本控制 */
  ghostText?: {
    text: string;
    visible: boolean;
    position: number;
  };
  onGhostAccept?: () => void;
  onGhostDismiss?: () => void;
  /** 外部编辑器引用（用于幽灵文本定位） */
  externalEditorRef?: React.RefObject<HTMLTextAreaElement | HTMLDivElement>;
}

export const ImmersiveEditor: React.FC<ImmersiveEditorProps> = ({
  projectId,
  className,
  placeholder = '开始你的故事…',
  autoSaveInterval = 30000,
  richText = false,
  ghostText: ghostTextProp,
  onGhostAccept,
  onGhostDismiss,
  externalEditorRef,
}) => {
  const {
    content,
    title,
    wordCount,
    isDirty,
    isSaving,
    lastSavedAt,
    setContent,
    setTitle,
    saveContent,
    setSelectedText,
  } = useEditor();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const richTextRef = useRef<HTMLDivElement>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setInterval>>();
  const [cursorPosition, setCursorPosition] = useState(0);

  // 自动保存
  useEffect(() => {
    autoSaveTimerRef.current = setInterval(() => {
      if (isDirty) {
        saveContent(projectId).catch(console.error);
      }
    }, autoSaveInterval);

    return () => {
      if (autoSaveTimerRef.current) clearInterval(autoSaveTimerRef.current);
    };
  }, [isDirty, projectId, saveContent, autoSaveInterval]);

  // Ctrl+S 手动保存
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveContent(projectId).catch(console.error);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [projectId, saveContent]);

  // 处理选区变化（普通textarea模式）
  const handleSelect = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const selected = ta.value.substring(ta.selectionStart, ta.selectionEnd);
    if (selected) {
      setSelectedText(selected, ta.selectionStart, ta.selectionEnd);
    }
    setCursorPosition(ta.selectionStart);
  }, [setSelectedText]);

  // 处理富文本选区变化
  const handleRichSelect = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const text = sel.toString();
    if (text) {
      setSelectedText(text, 0, text.length);
    }
  }, [setSelectedText]);

  // 富文本内容变化
  const handleRichContentChange = useCallback((html: string) => {
    setContent(html);
  }, [setContent]);

  const formatTime = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  // 获取当前编辑器元素（用于幽灵文本定位）
  const getEditorElement = useCallback(() => {
    if (richText) return richTextRef.current;
    return textareaRef.current;
  }, [richText]);

  return (
    <div className={cn('flex flex-col h-full relative', className)}>
      {/* 标题 */}
      <input
        type="text"
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="章节标题"
        className="w-full px-8 pt-8 pb-4 bg-transparent text-3xl font-bold text-gray-100 placeholder-gray-600 outline-none border-none"
      />

      {/* 正文编辑区 */}
      <div className="flex-1 relative overflow-hidden">
        {richText ? (
          <RichTextEditor
            value={content}
            onChange={handleRichContentChange}
            placeholder={placeholder}
            editorRef={richTextRef as React.RefObject<HTMLDivElement>}
            onSelect={handleRichSelect}
          />
        ) : (
          <textarea
            ref={textareaRef}
            value={content}
            onChange={e => setContent(e.target.value)}
            onSelect={handleSelect}
            onClick={handleSelect}
            onKeyUp={handleSelect}
            placeholder={placeholder}
            className="w-full h-full px-8 py-4 bg-transparent text-gray-200 text-lg leading-relaxed resize-none outline-none placeholder-gray-700 selection:bg-purple-600/40"
            style={{ fontFamily: '"Noto Serif SC", "Source Han Serif SC", serif' }}
          />
        )}

        {/* 增强幽灵文本 */}
        {ghostTextProp && (
          <GhostText
            text={ghostTextProp.text}
            isVisible={ghostTextProp.visible}
            cursorPosition={ghostTextProp.position}
            editorElement={richText ? richTextRef.current : textareaRef.current}
            onAccept={onGhostAccept}
            onDismiss={onGhostDismiss}
            streamSpeed={30}
          />
        )}
      </div>

      {/* 底部状态栏 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-between px-8 py-3 border-t border-gray-800/50 text-xs text-gray-500"
      >
        <div className="flex items-center gap-4">
          <span>{wordCount.toLocaleString()} 字</span>
          {richText && <span className="text-purple-400/70">● 富文本</span>}
          {isDirty && <span className="text-amber-500">● 未保存</span>}
          {isSaving && <span className="text-blue-400">保存中...</span>}
          {!isDirty && !isSaving && lastSavedAt && (
            <span className="text-green-500/70">✓ 已保存 {formatTime(lastSavedAt)}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700 text-[10px]">Ctrl+S</kbd>
          <span>保存</span>
        </div>
      </motion.div>
    </div>
  );
};
