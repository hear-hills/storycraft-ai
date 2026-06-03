// frontend/src/components/workspace/TimelineCard.tsx
// 时间线卡片 — 章节时间线（支持展开为蛇形蜿蜒布局）

import React from 'react';
import { ClockIcon } from '@heroicons/react/24/outline';
import { OverviewCard } from './OverviewCard';

type ChapterItem = {
  id: string;
  title: string;
  chapterNumber: number;
  summary: string;
};

type TimelinePoint = ChapterItem & { xPercent: number };

type Props = {
  points: TimelinePoint[];
  onSelectChapter: (id: string) => void;
  onExpand?: () => void;
};

/** 紧凑视图：水平直线布局（卡片内使用） */
const CompactTimeline: React.FC<{ points: TimelinePoint[]; onSelectChapter: (id: string) => void }> = ({
  points,
  onSelectChapter,
}) => (
  <div className="relative h-36">
    <div className="absolute left-0 right-0 top-6 h-[2px] bg-gray-700" />
    {points.map((point) => (
      <button
        key={point.id}
        type="button"
        onClick={() => onSelectChapter(point.id)}
        className="absolute -translate-x-1/2"
        style={{ left: `${point.xPercent}%`, top: '8px' }}
      >
        <div className="h-4 w-4 rounded-full border-2 border-sky-400 bg-gray-950 hover:bg-sky-400 transition-colors" />
        <div className="mt-2 w-28 -translate-x-1/2 text-center">
          <p className="truncate text-xs text-gray-200">{point.title}</p>
          <p className="text-[11px] text-gray-500">第{point.chapterNumber}章</p>
        </div>
      </button>
    ))}
    {points.length === 0 && (
      <div className="pt-8 text-sm text-gray-500">暂无章节数据，请先在写作页创建章节。</div>
    )}
  </div>
);

/** 展开视图：蛇形蜿蜒布局（全屏使用） */
export const ExpandedTimeline: React.FC<{ points: TimelinePoint[]; onSelectChapter: (id: string) => void }> = ({
  points,
  onSelectChapter,
}) => {
  if (points.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-gray-500">
        暂无章节数据，请先在写作页创建章节。
      </div>
    );
  }

  // 蛇形布局参数
  const ITEMS_PER_ROW = 5;
  const rows: TimelinePoint[][] = [];
  for (let i = 0; i < points.length; i += ITEMS_PER_ROW) {
    rows.push(points.slice(i, i + ITEMS_PER_ROW));
  }

  return (
    <div className="space-y-0">
      {rows.map((row, rowIdx) => {
        const isReverse = rowIdx % 2 === 1; // 偶数行从左到右，奇数行从右到左
        const sortedRow = isReverse ? [...row].reverse() : row;

        return (
          <div key={rowIdx} className="relative">
            {/* 蛇形连接线 */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ minHeight: '120px' }}>
              {/* 行内水平线 */}
              {sortedRow.map((_, colIdx) => {
                if (colIdx === sortedRow.length - 1) return null;
                const x1 = (colIdx / (ITEMS_PER_ROW - 1)) * 100;
                const x2 = ((colIdx + 1) / (ITEMS_PER_ROW - 1)) * 100;
                return (
                  <line
                    key={`h_${rowIdx}_${colIdx}`}
                    x1={`${x1}%`} y1="40"
                    x2={`${x2}%`} y2="40"
                    stroke="#374151"
                    strokeWidth="2"
                  />
                );
              })}
              {/* 行间蛇形拐弯线 */}
              {rowIdx < rows.length - 1 && (
                <path
                  d={isReverse
                    ? `M 0% 40 L 0% 100 L ${((ITEMS_PER_ROW - 1) / (ITEMS_PER_ROW - 1)) * 100}% 100 L ${((ITEMS_PER_ROW - 1) / (ITEMS_PER_ROW - 1)) * 100}% 40`
                    : `M 100% 40 L 100% 100 L 0% 100 L 0% 40`
                  }
                  stroke="#374151"
                  strokeWidth="2"
                  fill="none"
                  strokeDasharray="6,4"
                />
              )}
            </svg>

            {/* 行内节点 */}
            <div className="flex justify-between relative" style={{ minHeight: '120px' }}>
              {sortedRow.map((point, colIdx) => {
                const position = isReverse
                  ? { left: `${((ITEMS_PER_ROW - 1 - colIdx) / (ITEMS_PER_ROW - 1)) * 100}%` }
                  : { left: `${(colIdx / (ITEMS_PER_ROW - 1)) * 100}%` };

                return (
                  <button
                    key={point.id}
                    type="button"
                    onClick={() => onSelectChapter(point.id)}
                    className="flex flex-col items-center relative"
                    style={{ width: `${100 / ITEMS_PER_ROW}%` }}
                  >
                    {/* 节点圆 */}
                    <div className="h-5 w-5 rounded-full border-2 border-sky-400 bg-gray-950 hover:bg-sky-400 transition-colors z-10" />
                    {/* 标签 */}
                    <div className="mt-3 text-center px-1">
                      <p className="text-sm font-medium text-gray-200 truncate">{point.title}</p>
                      <p className="text-xs text-indigo-400/80 mt-0.5">第{point.chapterNumber}章</p>
                      {point.summary && (
                        <p className="text-[11px] text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                          {point.summary}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const TimelineCard: React.FC<Props> = ({ points, onSelectChapter, onExpand }) => {
  return (
    <OverviewCard
      icon={<ClockIcon className="h-4 w-4" />}
      title="时间顺序 · 章节时间线"
      count={points.length}
      countLabel="章节节点"
      onExpand={onExpand}
    >
      <CompactTimeline points={points} onSelectChapter={onSelectChapter} />
    </OverviewCard>
  );
};
