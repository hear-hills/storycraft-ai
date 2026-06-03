// frontend/src/components/workspace/EventFlowCard.tsx
// 事件流卡片 — 保留"梦入神机"的章节介绍 + 因果边编辑（支持展开为全屏详情）

import React from 'react';
import { BoltIcon } from '@heroicons/react/24/outline';
import { OverviewCard } from './OverviewCard';

type EventNode = {
  id: string;
  title: string;
  detail: string;
  chapterNumber: number;
};

type CausalEdge = {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
};

type Props = {
  events: EventNode[];
  causalEdges: CausalEdge[];
  onSelectEvent: (id: string) => void;
  onEdgeLabelChange: (edgeId: string, label: string) => void;
  onExpand?: () => void;
};

const EDGE_LABELS = ['推进', '触发', '冲突升级', '反转', '收束'];

/** 紧凑视图：横向滚动卡片（卡片内使用） */
const CompactEventFlow: React.FC<{
  events: EventNode[];
  causalEdges: CausalEdge[];
  onSelectEvent: (id: string) => void;
  onEdgeLabelChange: (edgeId: string, label: string) => void;
}> = ({ events, causalEdges, onSelectEvent, onEdgeLabelChange }) => (
  <>
    <p className="mb-3 text-[11px] text-gray-500">
      横向滑动查看章节推进，卡片会尽量保留更完整的叙事摘要。
    </p>
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max items-stretch gap-4">
        {events.map((event, idx) => (
          <React.Fragment key={event.id}>
            <button
              type="button"
              onClick={() => onSelectEvent(event.id)}
              className="w-80 shrink-0 rounded-lg border border-gray-600/60 bg-gradient-to-br from-gray-900/60 via-gray-950/80 to-gray-950/90 p-4 text-left shadow-lg shadow-black/40 transition-all hover:border-gray-500 hover:shadow-xl hover:shadow-black/50 hover:-translate-y-0.5"
            >
              <div className="flex items-baseline gap-2">
                <p className="text-xs font-bold text-indigo-400/90 tracking-wide">第 {event.chapterNumber} 章</p>
              </div>
              <p className="mt-2.5 text-sm font-bold text-gray-50 leading-tight">
                {event.title || `第 ${event.chapterNumber} 章`}
              </p>
              <p className="mt-3.5 text-xs leading-relaxed text-gray-300/90">{event.detail}</p>
              <div className="mt-3 pt-3 border-t border-gray-700/40 text-[10px] text-gray-500/80">
                点击查看详情
              </div>
            </button>
            {idx < events.length - 1 && (
              <div className="flex shrink-0 items-center pt-12 text-gray-500/70">→</div>
            )}
          </React.Fragment>
        ))}
        {events.length === 0 && (
          <div className="w-80 shrink-0 rounded-lg border border-dashed border-gray-700/50 bg-gradient-to-br from-gray-900/40 to-gray-950/60 p-4 text-sm text-gray-500/80 flex items-center justify-center h-44">
            暂无事件数据，请补充章节摘要后查看。
          </div>
        )}
      </div>
    </div>

    {/* 因果边编辑 */}
    <div className="mt-4 rounded-xl border border-gray-700 bg-gray-950/70 p-4">
      <h3 className="text-xs font-medium text-gray-300">因果边编辑</h3>
      <div className="mt-2 space-y-2">
        {causalEdges.length === 0 && (
          <p className="text-xs text-gray-500">暂无可编辑的因果边（至少需要两条事件）。</p>
        )}
        {causalEdges.map((edge) => {
          const source = events.find((item) => item.id === edge.sourceId);
          const target = events.find((item) => item.id === edge.targetId);
          if (!source || !target) return null;
          return (
            <div key={edge.id} className="grid items-center gap-2 md:grid-cols-[1fr_160px]">
              <p className="truncate text-xs text-gray-400">
                <span className="text-indigo-400/80">第{source.chapterNumber}章</span> {source.title}
                {' → '}
                <span className="text-indigo-400/80">第{target.chapterNumber}章</span> {target.title}
              </p>
              <select
                value={edge.label}
                onChange={(e) => onEdgeLabelChange(edge.id, e.target.value)}
                className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-200"
              >
                {EDGE_LABELS.map((label) => (
                  <option key={label} value={label}>{label}</option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  </>
);

/** 展开视图：全事件流 + 完整因果链（全屏使用） */
export const ExpandedEventFlow: React.FC<{
  events: EventNode[];
  causalEdges: CausalEdge[];
  onSelectEvent: (id: string) => void;
  onEdgeLabelChange: (edgeId: string, label: string) => void;
}> = ({ events, causalEdges, onSelectEvent, onEdgeLabelChange }) => {
  if (events.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-gray-500">
        暂无事件数据，请补充章节摘要后查看。
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 事件流时间线 — 纵向布局 */}
      <div className="relative">
        {/* 纵向时间轴线 */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-indigo-500/60 via-gray-700 to-gray-800" />

        <div className="space-y-6">
          {events.map((event, idx) => {
            const edge = causalEdges.find((e) => e.sourceId === event.id);
            return (
              <div key={event.id} className="relative pl-16">
                {/* 时间节点 */}
                <div className="absolute left-5 top-2 h-6 w-6 rounded-full border-2 border-indigo-400 bg-gray-950 flex items-center justify-center">
                  <span className="text-[10px] font-bold text-indigo-400">{event.chapterNumber}</span>
                </div>

                {/* 事件卡片 */}
                <button
                  type="button"
                  onClick={() => onSelectEvent(event.id)}
                  className="w-full rounded-xl border border-gray-700/60 bg-gradient-to-br from-gray-900/80 via-gray-950/90 to-gray-950 p-5 text-left shadow-lg shadow-black/30 transition-all hover:border-gray-600 hover:shadow-xl"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span className="rounded-md bg-indigo-900/40 px-2 py-0.5 text-xs font-bold text-indigo-300">
                      第 {event.chapterNumber} 章
                    </span>
                    {edge && (
                      <span className="rounded-md bg-gray-800 px-2 py-0.5 text-[10px] text-gray-400">
                        {edge.label}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-gray-100 mb-2">
                    {event.title || `第 ${event.chapterNumber} 章`}
                  </h3>
                  <p className="text-sm leading-relaxed text-gray-300/90">{event.detail}</p>
                </button>

                {/* 因果箭头 */}
                {idx < events.length - 1 && (
                  <div className="absolute left-[29px] top-10 text-gray-600 text-xs">
                    ↓
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 因果边编辑区 */}
      <div className="rounded-xl border border-gray-700 bg-gray-950/70 p-5">
        <h3 className="text-sm font-medium text-gray-200 mb-4">因果边编辑</h3>
        {causalEdges.length === 0 ? (
          <p className="text-sm text-gray-500">暂无可编辑的因果边（至少需要两条事件）。</p>
        ) : (
          <div className="space-y-3">
            {causalEdges.map((edge) => {
              const source = events.find((item) => item.id === edge.sourceId);
              const target = events.find((item) => item.id === edge.targetId);
              if (!source || !target) return null;
              return (
                <div
                  key={edge.id}
                  className="grid items-center gap-3 rounded-lg border border-gray-800 bg-gray-900/50 p-3 md:grid-cols-[1fr_200px]"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span className="rounded bg-indigo-900/30 px-1.5 py-0.5 text-xs text-indigo-300">
                      第{source.chapterNumber}章
                    </span>
                    <span className="text-gray-300 truncate">{source.title}</span>
                    <span className="text-gray-600">→</span>
                    <span className="rounded bg-indigo-900/30 px-1.5 py-0.5 text-xs text-indigo-300">
                      第{target.chapterNumber}章
                    </span>
                    <span className="text-gray-300 truncate">{target.title}</span>
                  </div>
                  <select
                    value={edge.label}
                    onChange={(e) => onEdgeLabelChange(edge.id, e.target.value)}
                    className="rounded-md border border-gray-700 bg-gray-900 px-3 py-1.5 text-sm text-gray-200"
                  >
                    {EDGE_LABELS.map((label) => (
                      <option key={label} value={label}>{label}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const EventFlowCard: React.FC<Props> = ({
  events,
  causalEdges,
  onSelectEvent,
  onEdgeLabelChange,
  onExpand,
}) => {
  return (
    <OverviewCard
      icon={<BoltIcon className="h-4 w-4" />}
      title="事件链路 · 剧情事件流"
      count={events.length}
      countLabel="事件节点"
      onExpand={onExpand}
    >
      <CompactEventFlow
        events={events}
        causalEdges={causalEdges}
        onSelectEvent={onSelectEvent}
        onEdgeLabelChange={onEdgeLabelChange}
      />
    </OverviewCard>
  );
};
