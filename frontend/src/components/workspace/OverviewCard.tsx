// frontend/src/components/workspace/OverviewCard.tsx
// 通用全览卡片容器组件 — 支持展开为独立详情页

import React, { type ReactNode } from 'react';
import { ArrowsPointingOutIcon } from '@heroicons/react/24/outline';

type OverviewCardProps = {
  icon?: ReactNode;
  title: string;
  count?: number | string;
  countLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  onTitleClick?: () => void;
  onExpand?: () => void;
};

export const OverviewCard: React.FC<OverviewCardProps> = ({
  icon,
  title,
  count,
  countLabel,
  children,
  footer,
  className = '',
  onTitleClick,
  onExpand,
}) => {
  return (
    <section
      className={`rounded-xl border border-gray-800 bg-gray-900/70 shadow-lg shadow-black/30 transition-all hover:border-gray-700/80 ${className}`}
    >
      {/* 标题栏 */}
      <div className="flex items-center justify-between rounded-t-xl bg-gradient-to-r from-gray-800/50 to-transparent px-4 py-3">
        <div className="flex items-center gap-2">
          {icon && <span className="text-gray-400">{icon}</span>}
          {onTitleClick ? (
            <button
              type="button"
              onClick={onTitleClick}
              className="text-sm font-medium text-gray-200 hover:text-gray-100 transition-colors"
            >
              {title}
            </button>
          ) : (
            <h2 className="text-sm font-medium text-gray-200">{title}</h2>
          )}
        </div>
        <div className="flex items-center gap-2">
          {count !== undefined && (
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-indigo-400">{count}</span>
              {countLabel && <span className="text-[11px] text-gray-500">{countLabel}</span>}
            </div>
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="ml-2 rounded-md p-1.5 text-gray-500 hover:bg-gray-700/50 hover:text-gray-300 transition-colors"
              title="展开查看详情"
            >
              <ArrowsPointingOutIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 内容区 */}
      <div className="px-4 pb-4 pt-2">
        {children}
      </div>

      {/* 底部栏 */}
      {footer && (
        <div className="border-t border-gray-800/50 px-4 py-2">
          {footer}
        </div>
      )}
    </section>
  );
};
