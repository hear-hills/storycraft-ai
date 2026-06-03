// frontend/src/components/agents/AgentDialogue.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { GUARDIANS, type GuardianElement } from '@/types';

interface AgentDialogueProps {
  agentElement: GuardianElement;
  content: string;
  isStreaming?: boolean;
  timestamp?: number;
  className?: string;
}

export const AgentDialogue: React.FC<AgentDialogueProps> = ({
  agentElement,
  content,
  isStreaming = false,
  timestamp,
  className,
}) => {
  const guardian = GUARDIANS[agentElement];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex gap-3', className)}
    >
      {/* Agent 头像 */}
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
        style={{ backgroundColor: `${guardian.color}20` }}
      >
        {guardian.emoji}
      </div>

      {/* 内容 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium" style={{ color: guardian.color }}>
            {guardian.name}
          </span>
          {timestamp && (
            <span className="text-[10px] text-gray-600">
              {new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
        <div className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
          {content}
          {isStreaming && (
            <motion.span
              animate={{ opacity: [1, 0] }}
              transition={{ repeat: Infinity, duration: 0.8 }}
              className="inline-block w-0.5 h-4 ml-0.5 align-text-bottom"
              style={{ backgroundColor: guardian.color }}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
};
