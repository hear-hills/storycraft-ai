// frontend/src/components/workspace/CharacterRelationCard.tsx
// 人物关系卡片 — 关系网络图（支持展开为全屏大图）

import React from 'react';
import { UserGroupIcon } from '@heroicons/react/24/outline';
import { OverviewCard } from './OverviewCard';
import { RelationshipGraph } from './RelationshipGraph';

type CharacterRel = {
  targetId: string;
  targetName: string;
  type: string;
};

type CharacterItem = {
  id: string;
  name: string;
  role: string;
  relationships: CharacterRel[];
};

type Props = {
  characters: CharacterItem[];
  relationshipEdgeCount: number;
  selectedCharacterId: string;
  onSelectCharacter: (id: string) => void;
  onExpand?: () => void;
};

/** 展开视图：大关系图 + 人物列表（全屏使用） */
export const ExpandedCharacterRelation: React.FC<{
  characters: CharacterItem[];
  relationshipEdgeCount: number;
  selectedCharacterId: string;
  onSelectCharacter: (id: string) => void;
}> = ({ characters, relationshipEdgeCount, selectedCharacterId, onSelectCharacter }) => {
  if (characters.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-gray-500">
        暂无人物数据。
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 大关系图 */}
      <div className="rounded-xl border border-gray-800 bg-gray-950/90 p-4">
        <RelationshipGraph
          characters={characters}
          onSelectCharacter={onSelectCharacter}
          selectedCharacterId={selectedCharacterId === 'all' ? undefined : selectedCharacterId}
        />
      </div>

      {/* 统计信息 */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-gray-800 bg-gray-900/50 p-3 text-center">
          <p className="text-2xl font-bold text-indigo-400">{characters.length}</p>
          <p className="text-xs text-gray-500 mt-1">人物节点</p>
        </div>
        <div className="rounded-lg border border-gray-800 bg-gray-900/50 p-3 text-center">
          <p className="text-2xl font-bold text-amber-400">{relationshipEdgeCount}</p>
          <p className="text-xs text-gray-500 mt-1">关系边</p>
        </div>
        <div className="rounded-lg border border-gray-800 bg-gray-900/50 p-3 text-center">
          <p className="text-2xl font-bold text-green-400">
            {characters.filter((c) => (c.relationships || []).length > 0).length}
          </p>
          <p className="text-xs text-gray-500 mt-1">有关联的角色</p>
        </div>
      </div>

      {/* 人物列表 */}
      <div className="rounded-xl border border-gray-800 bg-gray-900/70 p-4">
        <h3 className="text-sm font-medium text-gray-200 mb-3">人物列表</h3>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {characters.map((character) => {
            const roleColors: Record<string, string> = {
              protagonist: 'bg-amber-500',
              antagonist: 'bg-red-500',
              supporting: 'bg-blue-500',
            };
            const roleColor = roleColors[character.role?.toLowerCase()] || 'bg-gray-500';
            return (
              <button
                key={character.id}
                type="button"
                onClick={() => onSelectCharacter(character.id)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                  selectedCharacterId === character.id
                    ? 'border-indigo-500 bg-indigo-900/20'
                    : 'border-gray-800 bg-gray-950/50 hover:border-gray-700'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${roleColor}`} />
                <div className="min-w-0">
                  <p className="text-sm text-gray-300 truncate">{character.name}</p>
                  <p className="text-[10px] text-gray-500">{character.role || '未知'}</p>
                </div>
                <span className="ml-auto text-[10px] text-gray-600">
                  {(character.relationships || []).length} 关系
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const CharacterRelationCard: React.FC<Props> = ({
  characters,
  relationshipEdgeCount,
  selectedCharacterId,
  onSelectCharacter,
  onExpand,
}) => {
  return (
    <OverviewCard
      icon={<UserGroupIcon className="h-4 w-4" />}
      title="人物关系 · 关系网络图"
      count={characters.length}
      countLabel="角色节点"
      onExpand={onExpand}
      footer={
        <p className="text-[11px] text-gray-500">
          当前显示 {characters.length} 个人物节点，{relationshipEdgeCount} 条关系边。
          {relationshipEdgeCount === 0 && ' 若关系边为 0，将显示"关系空图"提示。'}
        </p>
      }
    >
      <RelationshipGraph
        characters={characters}
        onSelectCharacter={onSelectCharacter}
        selectedCharacterId={selectedCharacterId === 'all' ? undefined : selectedCharacterId}
      />
    </OverviewCard>
  );
};
