// frontend/src/components/agents/ComparisonCard.tsx

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { CheckIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface ComparisonOption {
  id: string;
  label: string;
  content: string;
  pros?: string[];
  cons?: string[];
}

interface ComparisonCardProps {
  title: string;
  description?: string;
  options: ComparisonOption[];
  onSelect?: (optionId: string) => void;
  className?: string;
}

export const ComparisonCard: React.FC<ComparisonCardProps> = ({
  title,
  description,
  options,
  onSelect,
  className,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    onSelect?.(id);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border border-gray-700 bg-gray-800/60 overflow-hidden',
        className
      )}
    >
      <div className="px-4 py-3 border-b border-gray-700/50">
        <div className="flex items-center gap-2">
          <span className="text-sm">⚖️</span>
          <h4 className="text-sm font-medium text-gray-200">{title}</h4>
        </div>
        {description && (
          <p className="text-xs text-gray-500 mt-1">{description}</p>
        )}
      </div>

      <div className="divide-y divide-gray-700/30">
        {options.map((opt, i) => {
          const isSelected = selectedId === opt.id;

          return (
            <button
              key={opt.id}
              onClick={() => handleSelect(opt.id)}
              className={cn(
                'w-full text-left px-4 py-3 transition-colors',
                isSelected
                  ? 'bg-purple-600/10 border-l-2 border-purple-500'
                  : 'hover:bg-gray-700/30 border-l-2 border-transparent'
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-300">{opt.label}</span>
                {isSelected && (
                  <CheckIcon className="w-4 h-4 text-purple-400" />
                )}
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">{opt.content}</p>

              {(opt.pros || opt.cons) && (
                <div className="flex gap-4 mt-2">
                  {opt.pros && opt.pros.length > 0 && (
                    <div className="flex-1">
                      {opt.pros.map((p, j) => (
                        <div key={j} className="flex items-center gap-1 text-[10px] text-green-500/80">
                          <CheckIcon className="w-2.5 h-2.5" />
                          {p}
                        </div>
                      ))}
                    </div>
                  )}
                  {opt.cons && opt.cons.length > 0 && (
                    <div className="flex-1">
                      {opt.cons.map((c, j) => (
                        <div key={j} className="flex items-center gap-1 text-[10px] text-red-500/80">
                          <XMarkIcon className="w-2.5 h-2.5" />
                          {c}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};
