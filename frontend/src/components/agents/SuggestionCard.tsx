// frontend/src/components/agents/SuggestionCard.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { GUARDIANS, type GuardianElement } from '@/types';
import { CheckIcon, ClipboardDocumentIcon, HandThumbUpIcon, HandThumbDownIcon } from '@heroicons/react/24/outline';

interface SuggestionCardProps {
  element?: GuardianElement;
  title: string;
  content: string;
  originalText?: string;
  suggestedText?: string;
  onAccept?: () => void;
  onReject?: () => void;
  onCopy?: () => void;
  className?: string;
}

export const SuggestionCard: React.FC<SuggestionCardProps> = ({
  element,
  title,
  content,
  originalText,
  suggestedText,
  onAccept,
  onReject,
  onCopy,
  className,
}) => {
  const guardian = element ? GUARDIANS[element] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border bg-gray-800/50 overflow-hidden',
        guardian ? 'border-gray-700' : 'border-gray-700',
        className
      )}
      style={guardian ? { borderColor: `${guardian.color}30` } : undefined}
    >
      {/* 头部 */}
      <div className="px-4 py-2.5 border-b border-gray-700/50 flex items-center gap-2">
        {guardian && <span className="text-sm">{guardian.emoji}</span>}
        <span className="text-xs font-medium text-gray-200">{title}</span>
        {guardian && (
          <span
            className="text-[10px] px-1.5 py-0.5 rounded-full"
            style={{ backgroundColor: `${guardian.color}15`, color: guardian.color }}
          >
            {guardian.name}
          </span>
        )}
      </div>

      {/* 内容 */}
      <div className="px-4 py-3">
        <p className="text-xs text-gray-300 leading-relaxed">{content}</p>

        {/* 对比视图 */}
        {originalText && suggestedText && (
          <div className="mt-3 space-y-2">
            <div className="rounded-lg bg-red-500/5 border border-red-500/20 px-3 py-2">
              <div className="text-[10px] text-red-400/70 mb-1">原文</div>
              <p className="text-xs text-gray-400 line-through">{originalText}</p>
            </div>
            <div className="rounded-lg bg-green-500/5 border border-green-500/20 px-3 py-2">
              <div className="text-[10px] text-green-400/70 mb-1">建议</div>
              <p className="text-xs text-gray-300">{suggestedText}</p>
            </div>
          </div>
        )}
      </div>

      {/* 操作 */}
      <div className="px-4 py-2 border-t border-gray-700/30 flex items-center gap-1">
        {onAccept && (
          <button
            onClick={onAccept}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-green-400 hover:bg-green-500/10 transition-colors"
          >
            <CheckIcon className="w-3.5 h-3.5" />
            采纳
          </button>
        )}
        {onReject && (
          <button
            onClick={onReject}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-gray-400 hover:bg-gray-700 transition-colors"
          >
            <HandThumbDownIcon className="w-3.5 h-3.5" />
            忽略
          </button>
        )}
        {onCopy && (
          <button
            onClick={onCopy}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-gray-400 hover:bg-gray-700 transition-colors ml-auto"
          >
            <ClipboardDocumentIcon className="w-3.5 h-3.5" />
            复制
          </button>
        )}
      </div>
    </motion.div>
  );
};
