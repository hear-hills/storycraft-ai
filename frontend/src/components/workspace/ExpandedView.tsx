// frontend/src/components/workspace/ExpandedView.tsx
// 全览卡片展开详情页 — 全屏展示，提供充足空间查看图形细节

import React, { type ReactNode } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';

type ExpandedViewProps = {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export const ExpandedView: React.FC<ExpandedViewProps> = ({
  title,
  icon,
  onClose,
  children,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gray-950/98 backdrop-blur-sm">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
        <div className="flex items-center gap-3">
          {icon && <span className="text-gray-400">{icon}</span>}
          <h2 className="text-lg font-semibold text-gray-100">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-700 bg-gray-800/50 px-3 py-1.5 text-sm text-gray-300 hover:bg-gray-700/50 transition-colors flex items-center gap-1.5"
        >
          <XMarkIcon className="h-4 w-4" />
          关闭
        </button>
      </div>

      {/* 内容区 — 全屏滚动 */}
      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-6xl">
          {children}
        </div>
      </div>
    </div>
  );
};
