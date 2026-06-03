// frontend/src/components/agents/InquiryCard.tsx

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ChatBubbleLeftEllipsisIcon, PaperAirplaneIcon } from '@heroicons/react/24/outline';

interface InquiryCardProps {
  question: string;
  context?: string;
  suggestions?: string[];
  onAnswer?: (answer: string) => void;
  className?: string;
}

export const InquiryCard: React.FC<InquiryCardProps> = ({
  question,
  context,
  suggestions = [],
  onAnswer,
  className,
}) => {
  const [answer, setAnswer] = useState('');

  const handleSubmit = () => {
    const text = answer.trim();
    if (!text) return;
    onAnswer?.(text);
    setAnswer('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border border-amber-500/30 bg-amber-500/5 overflow-hidden',
        className
      )}
    >
      <div className="px-4 py-3">
        <div className="flex items-start gap-2">
          <ChatBubbleLeftEllipsisIcon className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm text-gray-200 leading-relaxed">{question}</p>
            {context && (
              <p className="text-xs text-gray-500 mt-1">{context}</p>
            )}
          </div>
        </div>
      </div>

      {/* 快捷建议 */}
      {suggestions.length > 0 && (
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => onAnswer?.(s)}
              className="px-2.5 py-1 rounded-full text-xs bg-gray-800 text-gray-400 border border-gray-700 hover:border-amber-500/50 hover:text-amber-400 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* 自由回答 */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 bg-gray-800/50 rounded-lg border border-gray-700 px-2.5 py-1.5">
          <input
            type="text"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder="输入你的回答…"
            className="flex-1 bg-transparent text-xs text-gray-200 outline-none placeholder-gray-600"
          />
          <button
            onClick={handleSubmit}
            disabled={!answer.trim()}
            className={cn(
              'p-1 rounded transition-colors',
              answer.trim()
                ? 'text-amber-400 hover:bg-amber-500/20'
                : 'text-gray-600 cursor-not-allowed'
            )}
          >
            <PaperAirplaneIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
