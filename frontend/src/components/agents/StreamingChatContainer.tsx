// frontend/src/components/agents/StreamingChatContainer.tsx

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StreamingMessage } from './StreamingMessage';
import { useAgentStream } from '@/hooks/useAgentStream';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { CORE_GUARDIAN_ORDER, GUARDIANS, type GuardianElement } from '@/types';

interface StreamingChatContainerProps {
  projectId: string;
  className?: string;
}

interface MentionGuardian {
  element: GuardianElement;
  name: string;
  emoji: string;
}

const FALLBACK_CORE_GUARDIANS: MentionGuardian[] = CORE_GUARDIAN_ORDER.map((element) => ({
  element,
  name: GUARDIANS[element].name,
  emoji: GUARDIANS[element].emoji,
}));

export const StreamingChatContainer: React.FC<StreamingChatContainerProps> = ({
  projectId,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [showSupportGuardians, setShowSupportGuardians] = useState(false);
  const [mentionGuardians, setMentionGuardians] = useState<MentionGuardian[]>(FALLBACK_CORE_GUARDIANS);
  
  const {
    messages,
    isStreaming,
    currentPhase,
    currentGuardian,
    sendMessage,
    stopStreaming,
    retryMessage,
    adoptContent,
    discardContent,
    editContent,
    autoApplyMessage,
  } = useAgentStream({ projectId });

  // 虚拟滚动优化性能
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 200,
    overscan: 5,
  });

  // 自动滚动逻辑
  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
    setAutoScroll(isAtBottom);
  }, []);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, autoScroll]);

  useEffect(() => {
    const fetchGuardians = async () => {
      try {
        const response = await api.get('/chat/guardians', {
          params: { include_support: showSupportGuardians },
        });
        const nextGuardians: MentionGuardian[] = Array.isArray(response.data)
          ? response.data
              .filter((item: any) => typeof item?.element === 'string' && item.element in GUARDIANS)
              .map((item: any) => ({
                element: item.element as GuardianElement,
                name: item.name || GUARDIANS[item.element as GuardianElement].name,
                emoji: item.emoji || GUARDIANS[item.element as GuardianElement].emoji,
              }))
          : [];

        setMentionGuardians(nextGuardians.length > 0 ? nextGuardians : FALLBACK_CORE_GUARDIANS);
      } catch {
        setMentionGuardians(FALLBACK_CORE_GUARDIANS);
      }
    };

    void fetchGuardians();
  }, [showSupportGuardians]);

  const guardianPickerItems = useMemo(() => mentionGuardians, [mentionGuardians]);

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Esc 停止生成
      if (e.key === 'Escape' && isStreaming) {
        stopStreaming();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStreaming, stopStreaming]);

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* 流式状态栏 */}
      <StreamingStatusBar
        isStreaming={isStreaming}
        currentPhase={currentPhase}
        currentGuardian={currentGuardian}
        onStop={stopStreaming}
      />

      {/* 消息列表 */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-2"
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualItem) => {
            const message = messages[virtualItem.index];
            return (
              <div
                key={message.id}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              >
                <StreamingMessage
                  messageId={message.id}
                  phase={message.phase}
                  guardian={message.guardian}
                  content={message.content}
                  metadata={message.metadata}
                  cardData={message.cardData}
                  isLastMessage={virtualItem.index === messages.length - 1}
                  onRetry={() => retryMessage(message.id)}
                  onAdopt={(content) => adoptContent(message.id, content)}
                  onDiscard={() => discardContent(message.id)}
                  onEdit={(content) => editContent(message.id, content)}
                  onAutoApply={(target, strategy) => autoApplyMessage(message.id, target, strategy)}
                />
              </div>
            );
          })}
        </div>

        {/* 空状态 */}
        {messages.length === 0 && (
          <EmptyChatState onSendMessage={sendMessage} />
        )}
      </div>

      {/* 输入区域 */}
      <ChatInput
        onSend={sendMessage}
        isStreaming={isStreaming}
        onStop={stopStreaming}
        guardians={guardianPickerItems}
        showSupportGuardians={showSupportGuardians}
        onToggleShowSupportGuardians={setShowSupportGuardians}
      />
    </div>
  );
};

// 流式状态栏
const StreamingStatusBar: React.FC<{
  isStreaming: boolean;
  currentPhase: string;
  currentGuardian?: { name: string; emoji: string; color: string };
  onStop: () => void;
}> = ({ isStreaming, currentPhase, currentGuardian, onStop }) => {
  if (!isStreaming) return null;

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="px-4 py-2 bg-gradient-to-r from-purple-900/50 to-blue-900/50 border-b border-white/10"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* 动态进度条 */}
          <div className="flex items-center gap-1">
            {[...Array(4)].map((_, i) => (
              <motion.div
                key={i}
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: currentGuardian?.color || '#8E44AD' }}
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.5, 1, 0.5],
                }}
                transition={{
                  delay: i * 0.2,
                  duration: 1.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>
          
          <span className="text-sm text-gray-300">
            {currentGuardian?.emoji} {currentGuardian?.name} 正在生成...
          </span>
        </div>

        <button
          onClick={onStop}
          className="px-3 py-1 text-xs rounded-md bg-white/10 hover:bg-white/20 text-gray-300 transition-colors"
        >
          停止生成
        </button>
      </div>
    </motion.div>
  );
};

// 空状态组件
const EmptyChatState: React.FC<{ onSendMessage: (msg: string) => void }> = ({ onSendMessage }) => {
  const suggestions = [
    { icon: '👤', text: '帮我创建一个女主角', color: '#4A90D9' },
    { icon: '🎬', text: '分析当前章节的冲突密度', color: '#E67E22' },
    { icon: '🌍', text: '描述修真坊市的场景', color: '#27AE60' },
    { icon: '💡', text: '给我3个情节反转的灵感', color: '#F1C40F' },
    { icon: '🔴', text: '检查本章的情感曲线', color: '#E74C3C' },
    { icon: '⏱️', text: '分析当前段落的节奏', color: '#F39C12' },
  ];

  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', damping: 15 }}
        className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-3xl mb-6"
      >
        🐱
      </motion.div>
      
      <h3 className="text-lg font-medium text-gray-200 mb-2">
        开始与主编对话
      </h3>
      <p className="text-sm text-gray-400 mb-6 max-w-md">
        你可以@召唤任意要素守护者，或直接描述你的创作需求。
        AI会以幽灵文本的形式提供建议，按Tab采纳，按Esc丢弃。
      </p>

      <div className="grid grid-cols-2 gap-2 max-w-lg">
        {suggestions.map((suggestion, i) => (
          <motion.button
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSendMessage(suggestion.text)}
            className="flex items-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 hover:border-white/20 text-left transition-colors"
          >
            <span>{suggestion.icon}</span>
            <span className="text-xs text-gray-300">{suggestion.text}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
};

// 输入组件
const ChatInput: React.FC<{
  onSend: (message: string) => void;
  isStreaming: boolean;
  onStop: () => void;
  guardians: MentionGuardian[];
  showSupportGuardians: boolean;
  onToggleShowSupportGuardians: (enabled: boolean) => void;
}> = ({ onSend, isStreaming, onStop, guardians, showSupportGuardians, onToggleShowSupportGuardians }) => {
  const [input, setInput] = useState('');
  const [showGuardianPicker, setShowGuardianPicker] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    onSend(input.trim());
    setInput('');
    setShowGuardianPicker(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 检测@符号触发守护者选择器
  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart || 0;
    setInput(value);
    setCursorPosition(cursorPos);

    // 检测是否输入了@
    const beforeCursor = value.slice(0, cursorPos);
    const atMatch = beforeCursor.match(/@([\w\u4e00-\u9fa5]*)$/);
    
    if (atMatch) {
      setShowGuardianPicker(true);
    } else {
      setShowGuardianPicker(false);
    }
  };

  const selectGuardian = (guardian: typeof guardians[0]) => {
    const beforeCursor = input.slice(0, cursorPosition);
    const afterCursor = input.slice(cursorPosition);
    const atIndex = beforeCursor.lastIndexOf('@');
    
    if (atIndex !== -1) {
      const newInput = beforeCursor.slice(0, atIndex) + 
        `@${guardian.name} ` + 
        afterCursor;
      setInput(newInput);
    }
    
    setShowGuardianPicker(false);
    inputRef.current?.focus();
  };

  return (
    <div className="relative p-4 border-t border-white/10">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-gray-500">@提及列表默认展示核心守护者</span>
        <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showSupportGuardians}
            onChange={(e) => onToggleShowSupportGuardians(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-600 bg-gray-900 text-purple-500 focus:ring-purple-500/40"
          />
          显示辅助 Agent
        </label>
      </div>

      {/* 守护者选择器 */}
      <AnimatePresence>
        {showGuardianPicker && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full left-4 mb-2 p-2 rounded-lg bg-gray-800 border border-gray-700 shadow-xl"
          >
            <div className="grid grid-cols-2 gap-1">
              {guardians.map((guardian) => (
                <button
                  key={guardian.element}
                  onClick={() => selectGuardian(guardian)}
                  className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-white/10 text-left transition-colors"
                >
                  <span>{guardian.emoji}</span>
                  <span className="text-sm text-gray-300">{guardian.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-end gap-3">
        <textarea
          ref={inputRef}
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="输入消息... 输入 @ 召唤守护者，Shift+Enter 换行"
          rows={1}
          className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-gray-200 placeholder-gray-500 resize-y focus:outline-none focus:border-purple-500/50 transition-colors min-h-[2.5rem]"
          style={{ maxHeight: '120px' }}
        />
        
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={isStreaming ? onStop : handleSend}
          className={cn(
            'px-4 py-3 rounded-lg font-medium transition-colors',
            isStreaming
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-purple-600 hover:bg-purple-500 text-white'
          )}
        >
          {isStreaming ? '停止' : '发送'}
        </motion.button>
      </div>
    </div>
  );
};