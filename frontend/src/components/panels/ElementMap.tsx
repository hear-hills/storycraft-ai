// frontend/src/components/panels/ElementMap.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { CORE_GUARDIAN_ORDER, GUARDIANS, type GuardianElement } from '@/types';

interface ElementScore {
  element: GuardianElement;
  score: number; // 0-100
  trend: 'up' | 'down' | 'stable';
}

interface ElementMapProps {
  scores?: ElementScore[];
  activeElement?: GuardianElement | null;
  onElementClick?: (element: GuardianElement) => void;
  className?: string;
}

const defaultScores: ElementScore[] = CORE_GUARDIAN_ORDER.map((element) => ({
  element,
  score: Math.floor(Math.random() * 40 + 50),
  trend: (['up', 'down', 'stable'] as const)[Math.floor(Math.random() * 3)],
}));

export const ElementMap: React.FC<ElementMapProps> = ({
  scores = defaultScores,
  activeElement,
  onElementClick,
  className,
}) => {
  const trendIcons = {
    up: '↑',
    down: '↓',
    stable: '→',
  };
  const trendColors = {
    up: 'text-green-400',
    down: 'text-red-400',
    stable: 'text-gray-500',
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">
        故事元素分析
      </div>

      <div className="space-y-2">
        {scores.map((item) => {
          const guardian = GUARDIANS[item.element];
          const isActive = activeElement === item.element;

          return (
            <motion.button
              key={item.element}
              whileHover={{ x: 2 }}
              onClick={() => onElementClick?.(item.element)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors',
                isActive
                  ? 'bg-gray-800 border border-gray-700'
                  : 'hover:bg-gray-800/50'
              )}
            >
              <span className="text-base">{guardian.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-300 font-medium">{guardian.name}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-400">{item.score}</span>
                    <span className={cn('text-[10px]', trendColors[item.trend])}>
                      {trendIcons[item.trend]}
                    </span>
                  </div>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-gray-800 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.score}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: guardian.color }}
                  />
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
