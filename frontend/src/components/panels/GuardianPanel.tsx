// frontend/src/components/panels/GuardianPanel.tsx

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { GUARDIANS, type GuardianElement } from '@/types';
import { ChevronDownIcon, SparklesIcon } from '@heroicons/react/24/outline';

interface GuardianFeedback {
  element: GuardianElement;
  summary: string;
  suggestions: string[];
}

interface GuardianPanelProps {
  feedbacks?: GuardianFeedback[];
  activeGuardian?: GuardianElement | null;
  onGuardianSelect?: (element: GuardianElement) => void;
  className?: string;
}

const placeholderFeedbacks: GuardianFeedback[] = [
  {
    element: 'theme',
    summary: '当前主题表达清晰，但深层象征可以进一步挖掘。',
    suggestions: ['考虑通过反复出现的意象强化主题', '角色弧线与主题呼应度可以加强'],
  },
  {
    element: 'emotion',
    summary: '情感节奏整体流畅，高潮部分可加强。',
    suggestions: ['在关键场景前铺垫更多情感蓄力', '考虑添加意外的情感转折'],
  },
  {
    element: 'rhythm',
    summary: '叙事节奏稳定，但部分段落偏平。',
    suggestions: ['交替使用长短句来制造张力', '在动作场景中加快叙述节奏'],
  },
  {
    element: 'inspiration',
    summary: '当前素材有可拓展潜力，可尝试跨主题组合。',
    suggestions: ['把关键意象与角色执念绑定', '将单点灵感扩展成三段式冲突'],
  },
  {
    element: 'publication',
    summary: '成稿可读性良好，排版与章节摘要可再优化。',
    suggestions: ['统一章节小标题句式', '补齐每章一句话摘要便于导出'],
  },
];

export const GuardianPanel: React.FC<GuardianPanelProps> = ({
  feedbacks = placeholderFeedbacks,
  activeGuardian,
  onGuardianSelect,
  className,
}) => {
  const [expandedElements, setExpandedElements] = useState<Set<string>>(new Set(['theme']));
  const [showSupportGuardians, setShowSupportGuardians] = useState(false);

  const visibleFeedbacks = feedbacks.filter((fb) => {
    const guardian = GUARDIANS[fb.element];
    if (!guardian) return false;
    if (showSupportGuardians) return true;
    return guardian.group === 'core';
  });

  const toggleExpand = (element: string) => {
    setExpandedElements(prev => {
      const next = new Set(prev);
      if (next.has(element)) next.delete(element);
      else next.add(element);
      return next;
    });
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 text-xs font-medium text-gray-500 uppercase tracking-wider">
          <SparklesIcon className="w-3.5 h-3.5" />
          守护者反馈
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none normal-case tracking-normal">
          <input
            type="checkbox"
            checked={showSupportGuardians}
            onChange={(e) => setShowSupportGuardians(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-600 bg-gray-900 text-purple-500 focus:ring-purple-500/40"
          />
          显示辅助 Agent
        </label>
      </div>

      {visibleFeedbacks.map((fb) => {
        const guardian = GUARDIANS[fb.element];
        const isExpanded = expandedElements.has(fb.element);
        const isActive = activeGuardian === fb.element;

        return (
          <motion.div
            key={fb.element}
            layout
            className={cn(
              'rounded-xl border transition-colors overflow-hidden',
              isActive
                ? 'border-current/30 bg-gray-800/50'
                : 'border-gray-800 bg-gray-900/50 hover:border-gray-700'
            )}
            style={isActive ? { borderColor: `${guardian.color}40` } : undefined}
          >
            <button
              onClick={() => {
                toggleExpand(fb.element);
                onGuardianSelect?.(fb.element);
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left"
            >
              <span className="text-base">{guardian.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-gray-200">{guardian.name}</div>
              </div>
              <ChevronDownIcon
                className={cn(
                  'w-3.5 h-3.5 text-gray-500 transition-transform',
                  isExpanded && 'rotate-180'
                )}
              />
            </button>

            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="px-3 pb-3 pt-1 space-y-2">
                    <p className="text-xs text-gray-400 leading-relaxed">{fb.summary}</p>
                    {fb.suggestions.length > 0 && (
                      <ul className="space-y-1">
                        {fb.suggestions.map((s, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-xs text-gray-500">
                            <span className="text-gray-600 mt-0.5">•</span>
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}

      {visibleFeedbacks.length === 0 && (
        <div className="rounded-xl border border-gray-800 bg-gray-900/50 px-3 py-3 text-xs text-gray-500">
          当前筛选下暂无守护者反馈。
        </div>
      )}
    </div>
  );
};
