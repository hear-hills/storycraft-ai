// frontend/src/components/workspace/GeographyCard.tsx
// 地理位置卡片 — SVG 地点关系图（支持展开为全屏大图）

import React from 'react';
import { GlobeAltIcon } from '@heroicons/react/24/outline';
import { OverviewCard } from './OverviewCard';

type GraphNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
};

type GraphLink = {
  source: string;
  target: string;
};

type Props = {
  nodes: GraphNode[];
  links: GraphLink[];
  nodeMap: Map<string, GraphNode>;
  onSelectWorld: (id: string) => void;
  onExpand?: () => void;
};

/** 紧凑视图：小 SVG（卡片内使用） */
const CompactGeography: React.FC<{
  nodes: GraphNode[];
  links: GraphLink[];
  nodeMap: Map<string, GraphNode>;
  onSelectWorld: (id: string) => void;
}> = ({ nodes, links, nodeMap, onSelectWorld }) => (
  <>
    <svg viewBox="0 0 360 240" className="mt-1 h-64 w-full rounded-lg bg-gray-950/80">
      {links.map((link, idx) => {
        const source = nodeMap.get(link.source);
        const target = nodeMap.get(link.target);
        if (!source || !target) return null;
        return (
          <line
            key={`world_link_${idx}`}
            x1={source.x} y1={source.y}
            x2={target.x} y2={target.y}
            stroke="#475569" strokeWidth="1.5" opacity="0.8"
          />
        );
      })}
      {nodes.map((node) => (
        <g key={node.id} onClick={() => onSelectWorld(node.id)} className="cursor-pointer">
          <circle cx={node.x} cy={node.y} r={9} fill={node.color} className="hover:opacity-80 transition-opacity" />
          <text x={node.x + 12} y={node.y + 4} fill="#cbd5e1" fontSize="10">
            {node.label.slice(0, 8)}
          </text>
        </g>
      ))}
    </svg>
    {nodes.length === 0 && <p className="mt-2 text-sm text-gray-500">暂无世界设定数据。</p>}
  </>
);

/** 展开视图：大 SVG + 图例 + 描述（全屏使用） */
export const ExpandedGeography: React.FC<{
  nodes: GraphNode[];
  links: GraphLink[];
  nodeMap: Map<string, GraphNode>;
  onSelectWorld: (id: string) => void;
}> = ({ nodes, links, nodeMap, onSelectWorld }) => {
  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-gray-500">
        暂无世界设定数据。
      </div>
    );
  }

  // 计算边界以自适应缩放
  const padding = 60;
  const minX = Math.min(...nodes.map((n) => n.x)) - padding;
  const maxX = Math.max(...nodes.map((n) => n.x)) + padding;
  const minY = Math.min(...nodes.map((n) => n.y)) - padding;
  const maxY = Math.max(...nodes.map((n) => n.y)) + padding;
  const svgW = maxX - minX;
  const svgH = maxY - minY;
  const aspectRatio = svgW / svgH;

  return (
    <div className="space-y-6">
      {/* 大 SVG 地图 */}
      <div className="rounded-xl border border-gray-800 bg-gray-950/90 p-4">
        <svg
          viewBox={`${minX} ${minY} ${svgW} ${svgH}`}
          className="w-full rounded-lg"
          style={{ minHeight: '400px', maxHeight: '600px' }}
        >
          {/* 网格背景 */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1f2937" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* 连接线 */}
          {links.map((link, idx) => {
            const source = nodeMap.get(link.source);
            const target = nodeMap.get(link.target);
            if (!source || !target) return null;
            return (
              <line
                key={`world_link_${idx}`}
                x1={source.x} y1={source.y}
                x2={target.x} y2={target.y}
                stroke="#4b5563" strokeWidth="2" opacity="0.7"
                className="hover:stroke-indigo-500 transition-colors"
              />
            );
          })}

          {/* 节点 */}
          {nodes.map((node) => (
            <g key={node.id} onClick={() => onSelectWorld(node.id)} className="cursor-pointer">
              <circle cx={node.x} cy={node.y} r={14} fill={node.color} opacity="0.9"
                className="hover:opacity-100 transition-opacity" stroke="#1f2937" strokeWidth="2" />
              <text x={node.x} y={node.y + 4} textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold"
                className="pointer-events-none select-none">
                {node.label.slice(0, 4)}
              </text>
              <text x={node.x} y={node.y + 22} textAnchor="middle" fill="#cbd5e1" fontSize="11"
                className="pointer-events-none select-none">
                {node.label.length > 10 ? node.label.slice(0, 9) + '…' : node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap gap-4 text-xs text-gray-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-green-500" /> 地理/地点
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-amber-500" /> 历史
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-purple-500" /> 文化
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-gray-500" /> 其他
        </span>
        <span className="text-gray-600">|</span>
        <span className="text-gray-500">共 {nodes.length} 个地点，{links.length} 条关联</span>
      </div>

      {/* 地点列表 */}
      <div className="rounded-xl border border-gray-800 bg-gray-900/70 p-4">
        <h3 className="text-sm font-medium text-gray-200 mb-3">地点列表</h3>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectWorld(node.id)}
              className="flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-950/50 px-3 py-2 text-left hover:border-gray-700 transition-colors"
            >
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: node.color }} />
              <span className="text-sm text-gray-300 truncate">{node.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const GeographyCard: React.FC<Props> = ({ nodes, links, nodeMap, onSelectWorld, onExpand }) => {
  return (
    <OverviewCard
      icon={<GlobeAltIcon className="h-4 w-4" />}
      title="地理位置 · 地点关系图"
      count={nodes.length}
      countLabel="世界设定条目"
      onExpand={onExpand}
    >
      <CompactGeography nodes={nodes} links={links} nodeMap={nodeMap} onSelectWorld={onSelectWorld} />
    </OverviewCard>
  );
};
