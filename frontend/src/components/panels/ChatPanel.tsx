// frontend/src/components/panels/ChatPanel.tsx

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { GUARDIANS, type GuardianElement, type AgentMessage } from '@/types';
import {
  PaperAirplaneIcon,
  StopIcon,
  TrashIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';

interface ChatPanelProps {
  messages: AgentMessage[];
  isLoading: boolean;
  currentGuardian?: string | null;
  onSendMessage: (text: string) => void;
  onClear?: () => void;
  className?: string;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  isLoading,
  currentGuardian,
  onSendMessage,
  onClear,
  className,
}) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = () => {
    const text = input.trim();
    if (!text || isLoading) return;
    onSendMessage(text);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const guardian = currentGuardian ? GUARDIANS[currentGuardian as GuardianElement] : null;

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-medium text-gray-200">AI 助手</span>
          {guardian && (
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ backgroundColor: `${guardian.color}20`, color: guardian.color }}
            >
              {guardian.emoji} {guardian.name}
            </span>
          )}
        </div>
        {onClear && messages.length > 0 && (
          <button
            onClick={onClear}
            className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
            title="清空对话"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-gray-600 text-sm">
            <SparklesIcon className="w-8 h-8 mb-3 text-gray-700" />
            <p>向 AI 助手提问，获取写作建议</p>
            <p className="text-xs mt-1 text-gray-700">可以选中文本后再提问</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              'rounded-xl px-3 py-2.5 text-sm leading-relaxed',
              msg.role === 'user'
                ? 'bg-purple-600/20 text-gray-200 ml-8'
                : 'bg-gray-800/60 text-gray-300 mr-4 border border-gray-700/50'
            )}
          >
            {msg.role === 'agent' && msg.agentName && (
              <div className="text-xs text-gray-500 mb-1">{msg.agentName}</div>
            )}
            <div className="whitespace-pre-wrap">{msg.content}</div>
          </motion.div>
        ))}

        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-gray-500 text-sm px-3"
          >
            <div className="flex gap-1">
              <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0 }} className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            </div>
            <span>思考中…</span>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 输入区 */}
      <div className="px-4 py-3 border-t border-gray-800">
        <div className="flex items-end gap-2 bg-gray-800/50 rounded-xl border border-gray-700 px-3 py-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入你的问题…"
            rows={1}
            className="flex-1 bg-transparent text-gray-200 text-sm outline-none resize-y placeholder-gray-600 min-h-[2.5rem] max-h-40"
            style={{ minHeight: '1.5rem' }}
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className={cn(
              'p-1.5 rounded-lg transition-colors flex-shrink-0',
              input.trim() && !isLoading
                ? 'bg-purple-600 hover:bg-purple-500 text-white'
                : 'text-gray-600 cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <StopIcon className="w-4 h-4" />
            ) : (
              <PaperAirplaneIcon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
