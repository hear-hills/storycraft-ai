// frontend/src/components/editor/RichTextEditor.tsx
// 轻量级富文本编辑器 - 基于 contenteditable，支持加粗、斜体、标题、列表等

import React, { useRef, useEffect, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  editorRef?: React.RefObject<HTMLDivElement>;
  onSelect?: () => void;
}

type FormatType = 'bold' | 'italic' | 'underline' | 'strike' | 'h1' | 'h2' | 'h3' | 'blockquote' | 'ul' | 'ol' | 'code';

interface ToolbarButton {
  format: FormatType;
  label: string;
  icon: string;
  shortcut?: string;
}

const TOOLBAR_BUTTONS: ToolbarButton[] = [
  { format: 'bold', label: '加粗', icon: 'B', shortcut: 'Ctrl+B' },
  { format: 'italic', label: '斜体', icon: 'I', shortcut: 'Ctrl+I' },
  { format: 'underline', label: '下划线', icon: 'U', shortcut: 'Ctrl+U' },
  { format: 'strike', label: '删除线', icon: 'S', shortcut: 'Ctrl+Shift+S' },
  { format: 'h1', label: '标题1', icon: 'H1' },
  { format: 'h2', label: '标题2', icon: 'H2' },
  { format: 'h3', label: '标题3', icon: 'H3' },
  { format: 'blockquote', label: '引用', icon: '❝' },
  { format: 'ul', label: '无序列表', icon: '•' },
  { format: 'ol', label: '有序列表', icon: '1.' },
  { format: 'code', label: '代码', icon: '</>' },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = '开始你的故事…',
  className,
  editorRef: externalEditorRef,
  onSelect,
}) => {
  const internalEditorRef = useRef<HTMLDivElement>(null);
  const editorEl = externalEditorRef || internalEditorRef;
  const [activeFormats, setActiveFormats] = useState<Set<FormatType>>(new Set());
  const [showToolbar, setShowToolbar] = useState(true);
  const isUpdatingRef = useRef(false);

  // 初始化内容
  useEffect(() => {
    if (editorEl.current && !isUpdatingRef.current) {
      const needsUpdate = editorEl.current.innerHTML !== value;
      if (needsUpdate && value) {
        editorEl.current.innerHTML = value;
      }
    }
  }, [value]);

  // 处理输入
  const handleInput = useCallback(() => {
    if (!editorEl.current) return;
    isUpdatingRef.current = true;
    onChange(editorEl.current.innerHTML);
    setTimeout(() => { isUpdatingRef.current = false; }, 0);
  }, [onChange, editorEl]);

  // 执行格式化命令
  const execFormat = useCallback((format: FormatType) => {
    document.execCommand('styleWithCSS', false);
    
    switch (format) {
      case 'bold':
        document.execCommand('bold');
        break;
      case 'italic':
        document.execCommand('italic');
        break;
      case 'underline':
        document.execCommand('underline');
        break;
      case 'strike':
        document.execCommand('strikeThrough');
        break;
      case 'h1':
        document.execCommand('formatBlock', false, '<h1>');
        break;
      case 'h2':
        document.execCommand('formatBlock', false, '<h2>');
        break;
      case 'h3':
        document.execCommand('formatBlock', false, '<h3>');
        break;
      case 'blockquote':
        document.execCommand('formatBlock', false, '<blockquote>');
        break;
      case 'ul':
        document.execCommand('insertUnorderedList');
        break;
      case 'ol':
        document.execCommand('insertOrderedList');
        break;
      case 'code':
        document.execCommand('insertHTML', false, '<code>');
        break;
    }

    editorEl.current?.focus();
    handleInput();
    updateActiveFormats();
  }, [handleInput, editorEl]);

  // 更新当前激活的格式
  const updateActiveFormats = useCallback(() => {
    const active = new Set<FormatType>();
    if (document.queryCommandState('bold')) active.add('bold');
    if (document.queryCommandState('italic')) active.add('italic');
    if (document.queryCommandState('underline')) active.add('underline');
    if (document.queryCommandState('strikeThrough')) active.add('strike');
    
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const node = selection.anchorNode;
      if (node) {
        let parent: HTMLElement | null = node.nodeType === 3 ? node.parentElement : node as HTMLElement;
        while (parent && parent !== editorEl.current) {
          const tag = parent.tagName?.toLowerCase();
          if (tag === 'h1') active.add('h1');
          if (tag === 'h2') active.add('h2');
          if (tag === 'h3') active.add('h3');
          if (tag === 'blockquote') active.add('blockquote');
          if (tag === 'ul' || tag === 'li') active.add('ul');
          if (tag === 'ol' || tag === 'li') active.add('ol');
          if (tag === 'code' || tag === 'pre') active.add('code');
          parent = parent.parentElement;
        }
      }
    }
    setActiveFormats(active);
  }, [editorEl]);

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editorEl.current || document.activeElement !== editorEl.current) return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        execFormat('bold');
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
        e.preventDefault();
        execFormat('italic');
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'u') {
        e.preventDefault();
        execFormat('underline');
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') {
        e.preventDefault();
        execFormat('strike');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [editorEl, execFormat]);

  // 监听选区变化
  useEffect(() => {
    const handleSelectionChange = () => {
      if (document.activeElement === editorEl.current) {
        updateActiveFormats();
        onSelect?.();
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [editorEl, updateActiveFormats, onSelect]);

  // 处理粘贴（清理格式）
  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  }, []);

  // 处理拖放
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* 工具栏 */}
      {showToolbar && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-0.5 px-3 py-2 border-b border-gray-800 bg-gray-900/80 overflow-x-auto flex-shrink-0"
        >
          {TOOLBAR_BUTTONS.map((btn) => (
            <button
              key={btn.format}
              onClick={() => execFormat(btn.format)}
              title={`${btn.label}${btn.shortcut ? ` (${btn.shortcut})` : ''}`}
              className={cn(
                'px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap',
                activeFormats.has(btn.format)
                  ? 'bg-purple-600/30 text-purple-300 border border-purple-500/30'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800 border border-transparent'
              )}
            >
              {btn.icon}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={() => setShowToolbar(false)}
              className="p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-gray-800"
              title="隐藏工具栏"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}

      {/* 隐藏工具栏按钮 */}
      {!showToolbar && (
        <div className="flex items-center px-3 py-1 border-b border-gray-800/50 bg-gray-900/40">
          <button
            onClick={() => setShowToolbar(true)}
            className="text-[10px] text-gray-500 hover:text-gray-300"
          >
            显示格式工具栏
          </button>
        </div>
      )}

      {/* 编辑区 */}
      <div
        ref={editorEl}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onPaste={handlePaste}
        onDrop={handleDrop}
        onMouseUp={onSelect}
        onKeyUp={onSelect}
        data-placeholder={placeholder}
        className={cn(
          'flex-1 w-full px-8 py-6 overflow-y-auto focus:outline-none',
          'text-gray-200 text-lg leading-relaxed font-serif',
          'empty:before:content-[attr(data-placeholder)] empty:before:text-gray-700 empty:before:cursor-text',
          // 富文本样式
          '[&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-gray-100 [&_h1]:mb-4 [&_h1]:mt-6',
          '[&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-gray-100 [&_h2]:mb-3 [&_h2]:mt-5',
          '[&_h3]:text-xl [&_h3]:font-medium [&_h3]:text-gray-100 [&_h3]:mb-2 [&_h3]:mt-4',
          '[&_blockquote]:border-l-4 [&_blockquote]:border-purple-500/50 [&_blockquote]:pl-4 [&_blockquote]:py-1 [&_blockquote]:my-3 [&_blockquote]:text-gray-400 [&_blockquote]:italic',
          '[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2',
          '[&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2',
          '[&_li]:my-1',
          '[&_code]:bg-gray-800 [&_code]:text-purple-300 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono',
          '[&_pre]:bg-gray-800/80 [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:my-3 [&_pre]:overflow-x-auto',
          '[&_pre_code]:bg-transparent [&_pre_code]:p-0',
          '[&_strong]:text-gray-100 [&_strong]:font-bold',
          '[&_em]:italic',
          '[&_u]:underline [&_u]:decoration-gray-500',
          '[&_s]:line-through [&_s]:text-gray-500',
          'selection:bg-purple-600/40'
        )}
        style={{ fontFamily: '"Noto Serif SC", "Source Han Serif SC", serif', minHeight: '320px' }}
      />
    </div>
  );
};
