// frontend/src/components/workspace/RelationshipGraph.tsx
// 人物关系图组件 — 力导向布局 + 交互式 SVG

import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';

/* ---------- 类型定义 ---------- */

export type CharacterRel = {
  targetId: string;
  targetName: string;
  type: string;
};

export type CharacterItem = {
  id: string;
  name: string;
  role: string;
  relationships: CharacterRel[];
};

type GraphNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
};

type GraphLink = {
  source: string;
  target: string;
  type: string;
};

type Props = {
  characters: CharacterItem[];
  onSelectCharacter?: (id: string) => void;
  selectedCharacterId?: string;
};

/* ---------- 工具函数 ---------- */

const roleColor = (role: string) => {
  const r = (role || '').toLowerCase();
  if (r.includes('protagonist') || r.includes('主角')) return '#f59e0b';
  if (r.includes('antagonist') || r.includes('反派')) return '#ef4444';
  if (r.includes('support')) return '#3b82f6';
  return '#94a3b8';
};

const roleLabel = (role: string) => {
  const r = (role || '').toLowerCase();
  if (r.includes('protagonist') || r.includes('主角')) return '主角';
  if (r.includes('antagonist') || r.includes('反派')) return '反派';
  if (r.includes('support')) return '配角';
  return '其他';
};

const relationshipColor = (type: string) => {
  const t = type.toLowerCase();
  if (t.includes('敌对') || t.includes('仇') || t.includes('对抗')) return '#ef4444';
  if (t.includes('爱情') || t.includes('恋') || t.includes('夫妻') || t.includes('情侣')) return '#ec4899';
  if (t.includes('亲情') || t.includes('父母') || t.includes('兄弟') || t.includes('姐妹') || t.includes('家人')) return '#f59e0b';
  if (t.includes('友情') || t.includes('朋友') || t.includes('伙伴')) return '#22c55e';
  if (t.includes('师徒') || t.includes('师生') || t.includes('上下级')) return '#a855f7';
  return '#64748b';
};

/* ---------- 力导向模拟 ---------- */

const WIDTH = 500;
const HEIGHT = 380;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;
const REPULSION = 6000;
const ATTRACTION = 0.005;
const DAMPING = 0.85;
const MIN_DISTANCE = 50;

function simulateForceDirected(
  nodes: GraphNode[],
  links: GraphLink[],
  iterations: number = 80
): GraphNode[] {
  const result = nodes.map((n) => ({ ...n }));

  for (let iter = 0; iter < iterations; iter++) {
    // 电荷斥力
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i];
        const b = result[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) dist = 1;
        const force = REPULSION / (dist * dist);
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;
      }
    }

    // 弹簧引力
    for (const link of links) {
      const source = result.find((n) => n.id === link.source);
      const target = result.find((n) => n.id === link.target);
      if (!source || !target) continue;
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) continue;
      const force = (dist - MIN_DISTANCE) * ATTRACTION;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      source.vx += fx;
      source.vy += fy;
      target.vx -= fx;
      target.vy -= fy;
    }

    // 中心引力（防止飞出去）
    for (const node of result) {
      const dx = CENTER_X - node.x;
      const dy = CENTER_Y - node.y;
      node.vx += dx * 0.001;
      node.vy += dy * 0.001;
    }

    // 更新位置 + 阻尼
    for (const node of result) {
      node.vx *= DAMPING;
      node.vy *= DAMPING;
      node.x += node.vx;
      node.y += node.vy;
      // 边界约束
      node.x = Math.max(30, Math.min(WIDTH - 30, node.x));
      node.y = Math.max(30, Math.min(HEIGHT - 30, node.y));
    }
  }

  return result;
}

/* ---------- 关系类型标签映射 ---------- */

const RELATIONSHIP_TYPE_MAP: Record<string, string> = {
  'friend': '朋友',
  'friends': '朋友',
  'friendship': '友情',
  'enemy': '敌对',
  'enemies': '敌对',
  'rival': '对手',
  'love': '爱情',
  'lover': '恋人',
  'lovers': '恋人',
  'couple': '夫妻',
  'family': '家人',
  'parent': '父母',
  'child': '子女',
  'sibling': '兄弟姐妹',
  'mentor': '师徒',
  'student': '师徒',
  'master': '师徒',
  'ally': '盟友',
  'allies': '盟友',
  'partner': '伙伴',
  'partners': '伙伴',
};

const normalizeRelationType = (type: string): string => {
  const key = type.toLowerCase().trim();
  return RELATIONSHIP_TYPE_MAP[key] || type;
};

const normalizeName = (value: string): string => String(value || '').trim().toLowerCase();

/* ---------- 主组件 ---------- */

export const RelationshipGraph: React.FC<Props> = ({
  characters,
  onSelectCharacter,
  selectedCharacterId,
}) => {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = useState<{ source: string; target: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // 构建图数据
  const { nodes, links } = useMemo(() => {
    const limited = characters.slice(0, 16);
    const rawNodes: GraphNode[] = limited.map((c, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(limited.length, 1);
      return {
        id: c.id,
        label: c.name,
        x: CENTER_X + 140 * Math.cos(angle),
        y: CENTER_Y + 100 * Math.sin(angle),
        vx: 0,
        vy: 0,
        color: roleColor(c.role),
        radius: c.id === selectedCharacterId ? 14 : 11,
      };
    });

    const idSet = new Set(rawNodes.map((n) => n.id));
    const nameToId = new Map(rawNodes.map((n) => [normalizeName(n.label), n.id]));

    const rawLinks: GraphLink[] = [];
    limited.forEach((c) => {
      (c.relationships || []).forEach((rel) => {
        const targetIdRaw = String((rel as any)?.targetId || (rel as any)?.target_id || '').trim();
        const targetNameRaw = String(
          (rel as any)?.targetName ||
          (rel as any)?.target_name ||
          (rel as any)?.character_name ||
          (rel as any)?.name ||
          ''
        ).trim();

        const byId = targetIdRaw && idSet.has(targetIdRaw) ? targetIdRaw : '';
        const byName = targetNameRaw && nameToId.has(normalizeName(targetNameRaw))
          ? nameToId.get(normalizeName(targetNameRaw)) || ''
          : '';
        const targetId = byId || byName;
        if (!targetId || targetId === c.id) return;
        // 去重
        const exists = rawLinks.some(
          (l) =>
            (l.source === c.id && l.target === targetId) ||
            (l.source === targetId && l.target === c.id)
        );
        if (!exists) {
          rawLinks.push({ source: c.id, target: targetId, type: normalizeRelationType(rel.type) });
        }
      });
    });

    const simulatedNodes = simulateForceDirected(rawNodes, rawLinks, 100);
    return { nodes: simulatedNodes, links: rawLinks };
  }, [characters, selectedCharacterId]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  // 高亮相关节点
  const highlightedIds = useMemo(() => {
    if (!hoveredNode && !hoveredLink) return null;
    const set = new Set<string>();
    if (hoveredNode) {
      set.add(hoveredNode);
      links.forEach((l) => {
        if (l.source === hoveredNode) set.add(l.target);
        if (l.target === hoveredNode) set.add(l.source);
      });
    }
    if (hoveredLink) {
      set.add(hoveredLink.source);
      set.add(hoveredLink.target);
    }
    return set;
  }, [hoveredNode, hoveredLink, links]);

  const handleNodeClick = useCallback(
    (id: string) => {
      onSelectCharacter?.(id);
    },
    [onSelectCharacter]
  );

  if (characters.length === 0) {
    return (
      <div className="h-72 w-full rounded-lg border border-dashed border-gray-700 bg-gray-950/80 flex items-center justify-center">
        <div className="text-center px-4">
          <p className="text-sm text-gray-300">暂无具体人物关系</p>
          <p className="mt-1 text-xs text-gray-500">当前为关系空图（已加载人物 0 个）</p>
        </div>
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div className="h-72 w-full rounded-lg bg-gray-950/80 border border-dashed border-gray-700 flex items-center justify-center">
        <div className="text-center px-4">
          <p className="text-sm text-gray-300">暂无具体人物关系</p>
          <p className="mt-1 text-xs text-gray-500">当前为关系空图（已加载人物 {characters.length} 个）</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-72 w-full rounded-lg bg-gray-950/80"
      >
        {/* 关系连线 */}
        {links.map((link, idx) => {
          const source = nodeMap.get(link.source);
          const target = nodeMap.get(link.target);
          if (!source || !target) return null;

          const isHighlighted =
            highlightedIds === null ||
            (highlightedIds.has(link.source) && highlightedIds.has(link.target));
          const isHovered =
            hoveredLink?.source === link.source && hoveredLink?.target === link.target;

          return (
            <g key={`link_${idx}`}>
              {/* 连线 */}
              <line
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke={isHovered ? relationshipColor(link.type) : '#475569'}
                strokeWidth={isHovered ? 2.5 : isHighlighted ? 1.8 : 0.6}
                opacity={isHighlighted ? 0.9 : 0.15}
                className="transition-all duration-200"
              />
              {/* 关系类型标签（中间位置） */}
              {isHovered && (
                <text
                  x={(source.x + target.x) / 2}
                  y={(source.y + target.y) / 2 - 6}
                  textAnchor="middle"
                  fill={relationshipColor(link.type)}
                  fontSize="10"
                  fontWeight="bold"
                  className="select-none"
                >
                  {link.type}
                </text>
              )}
              {/* 不可见的热区用于 hover */}
              <line
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke="transparent"
                strokeWidth={12}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredLink({ source: link.source, target: link.target })}
                onMouseLeave={() => setHoveredLink(null)}
              />
            </g>
          );
        })}

        {/* 人物节点 */}
        {nodes.map((node) => {
          const isHighlighted = highlightedIds === null || highlightedIds.has(node.id);
          const isHovered = hoveredNode === node.id;
          const isSelected = node.id === selectedCharacterId;

          return (
            <g
              key={node.id}
              onClick={() => handleNodeClick(node.id)}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              className="cursor-pointer"
              style={{ cursor: 'pointer' }}
            >
              {/* 选中光环 */}
              {isSelected && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.radius + 5}
                  fill="none"
                  stroke={node.color}
                  strokeWidth={2}
                  opacity={0.5}
                  className="animate-pulse"
                />
              )}
              {/* 节点圆 */}
              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? node.radius + 3 : node.radius}
                fill={node.color}
                opacity={isHighlighted ? 1 : 0.2}
                className="transition-all duration-200"
                stroke={isHovered ? '#fff' : 'none'}
                strokeWidth={isHovered ? 2 : 0}
              />
              {/* 角色定位小标签 */}
              <text
                x={node.x}
                y={node.y + 3}
                textAnchor="middle"
                fill="#fff"
                fontSize="7"
                fontWeight="bold"
                className="pointer-events-none select-none"
                opacity={isHighlighted ? 1 : 0.2}
              >
                {roleLabel(characters.find((c) => c.id === node.id)?.role || '')}
              </text>
              {/* 名字 */}
              <text
                x={node.x}
                y={node.y + node.radius + 14}
                textAnchor="middle"
                fill={isHovered ? '#e2e8f0' : '#94a3b8'}
                fontSize={isHovered ? '11' : '10'}
                fontWeight={isHovered ? 'bold' : 'normal'}
                className="pointer-events-none select-none transition-all duration-200"
                opacity={isHighlighted ? 1 : 0.2}
              >
                {node.label.length > 6 ? node.label.slice(0, 5) + '…' : node.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* 图例 */}
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-gray-500">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" /> 主角
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-400" /> 反派
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-400" /> 配角
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-gray-400" /> 其他
        </span>
        <span className="ml-2 text-gray-600">|</span>
        <span className="text-gray-600">悬停连线查看关系类型</span>
      </div>
    </div>
  );
};
