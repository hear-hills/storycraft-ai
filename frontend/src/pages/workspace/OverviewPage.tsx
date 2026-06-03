import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import {
  FunnelIcon,
  XMarkIcon,
  ClockIcon,
  GlobeAltIcon,
  UserGroupIcon,
  BoltIcon,
} from '@heroicons/react/24/outline';
import { TimelineCard, ExpandedTimeline } from '@/components/workspace/TimelineCard';
import { GeographyCard, ExpandedGeography } from '@/components/workspace/GeographyCard';
import { CharacterRelationCard, ExpandedCharacterRelation } from '@/components/workspace/CharacterRelationCard';
import { EventFlowCard, ExpandedEventFlow } from '@/components/workspace/EventFlowCard';
import { ExpandedView } from '@/components/workspace/ExpandedView';

type ChapterItem = {
  id: string;
  title: string;
  chapterNumber: number;
  summary: string;
};

type WorldItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  parentId?: string;
};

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

type SelectedNode = {
  kind: 'chapter' | 'world' | 'character' | 'event';
  id: string;
};

type GraphNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
};

type ExpandedViewKind = 'timeline' | 'geography' | 'character' | 'eventflow' | null;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const hashString = (input: string) => {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
};

const worldColor = (category: string) => {
  const c = (category || '').toLowerCase();
  if (c.includes('geography') || c.includes('location') || c.includes('city')) return '#22c55e';
  if (c.includes('history')) return '#f59e0b';
  if (c.includes('culture')) return '#a855f7';
  return '#64748b';
};

const normalizeRelation = (rel: any): CharacterRel => ({
  targetId: String(
    rel?.targetId ||
    rel?.target_id ||
    rel?.to_id ||
    rel?.related_character_id ||
    rel?.character_id ||
    rel?.to ||
    ''
  ),
  targetName: String(
    rel?.targetName ||
    rel?.target_name ||
    rel?.character_name ||
    rel?.name ||
    rel?.to_name ||
    ''
  ),
  type: String(rel?.type || rel?.relation || rel?.relationship || '关联'),
});

const EXPANDED_ICONS: Record<NonNullable<ExpandedViewKind>, React.ReactNode> = {
  timeline: <ClockIcon className="h-5 w-5" />,
  geography: <GlobeAltIcon className="h-5 w-5" />,
  character: <UserGroupIcon className="h-5 w-5" />,
  eventflow: <BoltIcon className="h-5 w-5" />,
};

const EXPANDED_TITLES: Record<NonNullable<ExpandedViewKind>, string> = {
  timeline: '时间顺序 · 章节时间线（展开详情）',
  geography: '地理位置 · 地点关系图（展开详情）',
  character: '人物关系 · 关系网络图（展开详情）',
  eventflow: '事件链路 · 剧情事件流（展开详情）',
};

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [worldItems, setWorldItems] = useState<WorldItem[]>([]);
  const [characters, setCharacters] = useState<CharacterItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCharacterId, setSelectedCharacterId] = useState('all');
  const [selectedWorldCategory, setSelectedWorldCategory] = useState('all');
  const [chapterRange, setChapterRange] = useState<{ from: number; to: number }>({ from: 1, to: 1 });
  const [selectedNode, setSelectedNode] = useState<SelectedNode | null>(null);
  const [causalEdges, setCausalEdges] = useState<CausalEdge[]>([]);
  const [stateHydrated, setStateHydrated] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [expandedView, setExpandedView] = useState<ExpandedViewKind>(null);
  const saveTimerRef = useRef<number | null>(null);
  const saveErrorShownRef = useRef(false);

  useEffect(() => {
    if (!projectId) return;

    const loadOverviewData = async () => {
      setIsLoading(true);
      try {
        const [chapterResult, worldResult, characterResult] = await Promise.allSettled([
          api.get(`/editor/project/${projectId}/chapters`),
          api.get(`/world/${projectId}`),
          api.get(`/character/${projectId}`),
        ]);

        const overviewStateResp = await api
          .get(`/projects/${projectId}/overview-state`)
          .catch(() => ({ data: { filters: {}, causal_edges: [] } }));

        const chapterPayload = chapterResult.status === 'fulfilled'
          ? (chapterResult.value.data?.chapters || [])
          : [];
        const worldPayload = worldResult.status === 'fulfilled'
          ? (worldResult.value.data?.items || [])
          : [];
        const characterPayload = characterResult.status === 'fulfilled'
          ? (characterResult.value.data?.characters || [])
          : [];

        const chapterList: ChapterItem[] = chapterPayload.map((item: any, index: number) => ({
          id: String(item?.id || `chapter_${index}`),
          title: item?.title || `第${index + 1}章`,
          chapterNumber: Number(item?.chapter_number || item?.chapterNumber || index + 1),
          summary: String(item?.summary || item?.notes || '').slice(0, 140),
        }));

        const worldList: WorldItem[] = worldPayload.map((item: any, index: number) => ({
          id: String(item?.id || `world_${index}`),
          name: item?.name || `地点 ${index + 1}`,
          category: item?.category || 'other',
          description: String(item?.description || item?.details || ''),
          parentId: item?.parent_id || item?.parentId || undefined,
        }));

        const characterList: CharacterItem[] = characterPayload.map((item: any, index: number) => ({
          id: String(item?.id || `character_${index}`),
          name: item?.name || `角色 ${index + 1}`,
          role: item?.role || item?.type || 'supporting',
          relationships: Array.isArray(item?.relationships)
            ? item.relationships.map((rel: any) => normalizeRelation(rel))
            : [],
        }));

        chapterList.sort((a, b) => a.chapterNumber - b.chapterNumber);
        setChapters(chapterList);
        setWorldItems(worldList);
        setCharacters(characterList);
        const minChapter = chapterList[0]?.chapterNumber || 1;
        const maxChapter = chapterList[chapterList.length - 1]?.chapterNumber || 1;
        const savedFilters = overviewStateResp.data?.filters || {};
        const savedFrom = Number(savedFilters.chapter_from || minChapter);
        const savedTo = Number(savedFilters.chapter_to || maxChapter);
        setChapterRange({
          from: Number.isFinite(savedFrom) ? clamp(savedFrom, minChapter, maxChapter) : minChapter,
          to: Number.isFinite(savedTo) ? clamp(savedTo, minChapter, maxChapter) : maxChapter,
        });

        const savedCharacterId = String(savedFilters.selected_character_id || 'all');
        const savedWorldCategory = String(savedFilters.selected_world_category || 'all');
        const hasCharacter = savedCharacterId === 'all' || characterList.some((item) => item.id === savedCharacterId);
        const worldCategorySet = new Set(worldList.map((item) => item.category));
        const hasWorldCategory = savedWorldCategory === 'all' || worldCategorySet.has(savedWorldCategory);
        setSelectedCharacterId(hasCharacter ? savedCharacterId : 'all');
        setSelectedWorldCategory(hasWorldCategory ? savedWorldCategory : 'all');

        const savedEdges = Array.isArray(overviewStateResp.data?.causal_edges)
          ? overviewStateResp.data.causal_edges
          : [];
        setCausalEdges(
          savedEdges
            .map((edge: any) => ({
              id: String(edge?.id || ''),
              sourceId: String(edge?.sourceId || ''),
              targetId: String(edge?.targetId || ''),
              label: String(edge?.label || '推进'),
            }))
            .filter((edge: CausalEdge) => edge.id && edge.sourceId && edge.targetId)
        );

        const failedParts: string[] = [];
        if (chapterResult.status === 'rejected') failedParts.push('章节');
        if (worldResult.status === 'rejected') failedParts.push('世界设定');
        if (characterResult.status === 'rejected') failedParts.push('人物');
        if (failedParts.length > 0) {
          toast.error(`部分数据加载失败：${failedParts.join('、')}，其余内容已展示`);
        }

        setStateHydrated(true);
      } catch {
        toast.error('全览数据加载失败');
      } finally {
        setIsLoading(false);
      }
    };

    void loadOverviewData();
  }, [projectId]);

  const events = useMemo<EventNode[]>(() => {
    return chapters.map((chapter) => ({
      id: `event_${chapter.id}`,
      title: chapter.title,
      detail: chapter.summary || '无摘要，建议补充章节摘要以增强事件图可读性。',
      chapterNumber: chapter.chapterNumber,
    }));
  }, [chapters]);

  useEffect(() => {
    const next = events
      .slice(0, Math.max(events.length - 1, 0))
      .map((event, index) => ({
        id: `${event.id}->${events[index + 1].id}`,
        sourceId: event.id,
        targetId: events[index + 1].id,
        label: '推进',
      }));

    setCausalEdges((prev) => {
      const oldMap = new Map(prev.map((edge) => [edge.id, edge]));
      return next.map((edge) => oldMap.get(edge.id) || edge);
    });
  }, [events]);

  useEffect(() => {
    if (!projectId || !stateHydrated) return;

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      void api.put(`/projects/${projectId}/overview-state`, {
        filters: {
          chapter_from: chapterRange.from,
          chapter_to: chapterRange.to,
          selected_character_id: selectedCharacterId,
          selected_world_category: selectedWorldCategory,
        },
        causal_edges: causalEdges,
      }).then(() => {
        saveErrorShownRef.current = false;
      }).catch(() => {
        if (!saveErrorShownRef.current) {
          toast.error('全览状态保存失败，稍后会自动重试');
          saveErrorShownRef.current = true;
        }
      });
    }, 600);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [
    projectId,
    stateHydrated,
    chapterRange.from,
    chapterRange.to,
    selectedCharacterId,
    selectedWorldCategory,
    causalEdges,
  ]);

  const filteredChapters = useMemo(() => {
    const inRange = chapters.filter(
      (chapter) => chapter.chapterNumber >= chapterRange.from && chapter.chapterNumber <= chapterRange.to
    );
    if (selectedCharacterId === 'all') return inRange;
    const selectedCharacter = characters.find((item) => item.id === selectedCharacterId);
    if (!selectedCharacter) return inRange;
    const keyword = selectedCharacter.name.trim();
    if (!keyword) return inRange;
    return inRange.filter(
      (chapter) => chapter.title.includes(keyword) || chapter.summary.includes(keyword)
    );
  }, [chapters, chapterRange.from, chapterRange.to, selectedCharacterId, characters]);

  const filteredWorldItems = useMemo(() => {
    if (selectedWorldCategory === 'all') return worldItems;
    return worldItems.filter((item) => item.category === selectedWorldCategory);
  }, [worldItems, selectedWorldCategory]);

  const filteredCharacters = useMemo(() => {
    if (selectedCharacterId === 'all') return characters;
    const selected = characters.find((item) => item.id === selectedCharacterId);
    if (!selected) return characters;
    const relatedIds = new Set<string>([selected.id]);
    (selected.relationships || []).forEach((rel) => {
      if (rel.targetId) relatedIds.add(rel.targetId);
    });
    return characters.filter((item) => relatedIds.has(item.id));
  }, [characters, selectedCharacterId]);

  const relationshipEdgeCount = useMemo(() => {
    const idSet = new Set(filteredCharacters.map((item) => item.id));
    const dedupe = new Set<string>();

    filteredCharacters.forEach((character) => {
      (character.relationships || []).forEach((rel) => {
        const targetId = String(rel.targetId || '').trim();
        if (!targetId || !idSet.has(targetId) || targetId === character.id) return;
        const pairKey = [character.id, targetId].sort().join('::');
        dedupe.add(pairKey);
      });
    });

    return dedupe.size;
  }, [filteredCharacters]);

  const filteredEvents = useMemo(() => {
    const chapterIdSet = new Set(filteredChapters.map((chapter) => chapter.id));
    return events.filter((event) => chapterIdSet.has(event.id.replace('event_', '')));
  }, [events, filteredChapters]);

  const worldGraph = useMemo(() => {
    const base = filteredWorldItems.slice(0, 14);
    const nodes: GraphNode[] = base.map((item) => {
      const seedX = hashString(`${item.id}_x`) % 300;
      const seedY = hashString(`${item.id}_y`) % 180;
      return {
        id: item.id,
        label: item.name,
        x: clamp(seedX + 30, 30, 330),
        y: clamp(seedY + 30, 30, 210),
        color: worldColor(item.category),
      };
    });

    const links = base
      .filter((item) => item.parentId)
      .map((item) => ({ source: item.parentId as string, target: item.id }));

    return { nodes, links };
  }, [filteredWorldItems]);

  const timelinePoints = useMemo(() => {
    const total = filteredChapters.length;
    return filteredChapters.map((chapter, idx) => ({
      ...chapter,
      xPercent: total <= 1 ? 50 : Math.round((idx / (total - 1)) * 100),
    }));
  }, [filteredChapters]);

  const filteredCausalEdges = useMemo(() => {
    const eventIdSet = new Set(filteredEvents.map((event) => event.id));
    return causalEdges.filter((edge) => eventIdSet.has(edge.sourceId) && eventIdSet.has(edge.targetId));
  }, [causalEdges, filteredEvents]);

  const selectedDetail = useMemo(() => {
    if (!selectedNode) return null;
    if (selectedNode.kind === 'chapter') {
      const chapter = chapters.find((item) => item.id === selectedNode.id);
      if (!chapter) return null;
      return {
        title: chapter.title,
        lines: [`类型：章节`, `序号：第 ${chapter.chapterNumber} 章`, `摘要：${chapter.summary || '暂无摘要'}`],
      };
    }
    if (selectedNode.kind === 'world') {
      const world = worldItems.find((item) => item.id === selectedNode.id);
      if (!world) return null;
      return {
        title: world.name,
        lines: [`类型：地点/设定`, `分类：${world.category}`, `说明：${world.description || '暂无描述'}`],
      };
    }
    if (selectedNode.kind === 'character') {
      const character = characters.find((item) => item.id === selectedNode.id);
      if (!character) return null;
      return {
        title: character.name,
        lines: [
          `类型：人物`,
          `角色定位：${character.role || 'unknown'}`,
          `关系数：${(character.relationships || []).length}`,
        ],
      };
    }
    const event = events.find((item) => item.id === selectedNode.id);
    if (!event) return null;
    return {
      title: event.title,
      lines: [`类型：事件`, `章节：第 ${event.chapterNumber} 章`, `详情：${event.detail}`],
    };
  }, [selectedNode, chapters, worldItems, characters, events]);

  const selectedChapterNumber = useMemo(() => {
    if (!selectedNode) return null;
    if (selectedNode.kind === 'chapter') {
      return chapters.find((item) => item.id === selectedNode.id)?.chapterNumber ?? null;
    }
    if (selectedNode.kind === 'event') {
      return events.find((item) => item.id === selectedNode.id)?.chapterNumber ?? null;
    }
    return null;
  }, [selectedNode, chapters, events]);

  const worldNodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    worldGraph.nodes.forEach((node) => map.set(node.id, node));
    return map;
  }, [worldGraph.nodes]);

  const handleSelectCharacter = useCallback((id: string) => {
    setSelectedCharacterId(id);
  }, []);

  const handleEdgeLabelChange = useCallback((edgeId: string, label: string) => {
    setCausalEdges((prev) => prev.map((item) => (
      item.id === edgeId ? { ...item, label } : item
    )));
  }, []);

  // 展开视图内容
  const renderExpandedContent = () => {
    switch (expandedView) {
      case 'timeline':
        return (
          <ExpandedTimeline
            points={timelinePoints}
            onSelectChapter={(id) => setSelectedNode({ kind: 'chapter', id })}
          />
        );
      case 'geography':
        return (
          <ExpandedGeography
            nodes={worldGraph.nodes}
            links={worldGraph.links}
            nodeMap={worldNodeMap}
            onSelectWorld={(id) => setSelectedNode({ kind: 'world', id })}
          />
        );
      case 'character':
        return (
          <ExpandedCharacterRelation
            characters={filteredCharacters}
            relationshipEdgeCount={relationshipEdgeCount}
            selectedCharacterId={selectedCharacterId}
            onSelectCharacter={handleSelectCharacter}
          />
        );
      case 'eventflow':
        return (
          <ExpandedEventFlow
            events={filteredEvents}
            causalEdges={filteredCausalEdges}
            onSelectEvent={(id) => setSelectedNode({ kind: 'event', id })}
            onEdgeLabelChange={handleEdgeLabelChange}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full overflow-auto bg-gray-950 p-4 md:p-6">
      <div className="mx-auto max-w-7xl">
        {/* 页面标题 */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-gray-100">故事全览</h1>
            <p className="mt-1 text-sm text-gray-400">从时间、地点、人物关系和事件流四个视角掌握小说全貌。点击卡片右上角 <span className="text-gray-500">⤢</span> 展开查看详情。</p>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-lg border border-gray-700 bg-gray-800/50 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700/50 transition-colors"
          >
            {showFilters ? (
              <><XMarkIcon className="h-3.5 w-3.5" /> 收起筛选</>
            ) : (
              <><FunnelIcon className="h-3.5 w-3.5" /> 筛选器</>
            )}
          </button>
        </div>

        {/* 折叠式筛选器 */}
        {showFilters && (
          <section className="mb-6 rounded-xl border border-gray-800 bg-gray-900/70 p-4 transition-all">
            <h2 className="text-sm font-medium text-gray-200">筛选器</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-4">
              <label className="space-y-1 text-xs text-gray-400">
                <span>起始章节</span>
                <input
                  type="number"
                  min={1}
                  value={chapterRange.from}
                  onChange={(e) => setChapterRange((prev) => ({
                    ...prev,
                    from: Math.min(Number(e.target.value || 1), prev.to),
                  }))}
                  className="w-full rounded-md border border-gray-700 bg-gray-950 px-2 py-1 text-gray-200"
                />
              </label>
              <label className="space-y-1 text-xs text-gray-400">
                <span>结束章节</span>
                <input
                  type="number"
                  min={chapterRange.from}
                  value={chapterRange.to}
                  onChange={(e) => setChapterRange((prev) => ({
                    ...prev,
                    to: Math.max(Number(e.target.value || prev.from), prev.from),
                  }))}
                  className="w-full rounded-md border border-gray-700 bg-gray-950 px-2 py-1 text-gray-200"
                />
              </label>
              <label className="space-y-1 text-xs text-gray-400">
                <span>人物焦点筛选</span>
                <select
                  value={selectedCharacterId}
                  onChange={(e) => setSelectedCharacterId(e.target.value)}
                  className="w-full rounded-md border border-gray-700 bg-gray-950 px-2 py-1 text-gray-200"
                >
                  <option value="all">全部人物</option>
                  {characters.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-gray-400">
                <span>地点分类</span>
                <select
                  value={selectedWorldCategory}
                  onChange={(e) => setSelectedWorldCategory(e.target.value)}
                  className="w-full rounded-md border border-gray-700 bg-gray-950 px-2 py-1 text-gray-200"
                >
                  <option value="all">全部分类</option>
                  {Array.from(new Set(worldItems.map((item) => item.category))).map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-[11px] text-gray-500">
              说明：筛选器会影响所有四个卡片视图。
            </p>
          </section>
        )}

        {isLoading && (
          <div className="mb-6 rounded-xl border border-gray-800 bg-gray-900/70 p-4 text-center text-sm text-gray-400">
            加载全览数据中...（图表区域将逐步填充）
          </div>
        )}

        {/* 2×2 卡片网格布局 */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 左上：时间线卡片 */}
          <TimelineCard
            points={timelinePoints}
            onSelectChapter={(id) => setSelectedNode({ kind: 'chapter', id })}
            onExpand={() => setExpandedView('timeline')}
          />

          {/* 右上：地理位置卡片 */}
          <GeographyCard
            nodes={worldGraph.nodes}
            links={worldGraph.links}
            nodeMap={worldNodeMap}
            onSelectWorld={(id) => setSelectedNode({ kind: 'world', id })}
            onExpand={() => setExpandedView('geography')}
          />

          {/* 左下：人物关系卡片 */}
          <CharacterRelationCard
            characters={filteredCharacters}
            relationshipEdgeCount={relationshipEdgeCount}
            selectedCharacterId={selectedCharacterId}
            onSelectCharacter={handleSelectCharacter}
            onExpand={() => setExpandedView('character')}
          />

          {/* 右下：事件流卡片 — 保留"梦入神机"的章节介绍 */}
          <EventFlowCard
            events={filteredEvents}
            causalEdges={filteredCausalEdges}
            onSelectEvent={(id) => setSelectedNode({ kind: 'event', id })}
            onEdgeLabelChange={handleEdgeLabelChange}
            onExpand={() => setExpandedView('eventflow')}
          />
        </div>

        {/* 详情面板 — 抽屉式弹窗 */}
        {selectedDetail && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setSelectedNode(null)}
            />
            <div className="relative w-full max-w-md rounded-t-2xl border border-gray-700/80 bg-gray-900 p-5 shadow-2xl sm:rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-gray-100">{selectedDetail.title}</h3>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="rounded-full p-1 text-gray-500 hover:bg-gray-800 hover:text-gray-300 transition-colors"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-2">
                {selectedDetail.lines.map((line) => (
                  <p key={line} className="text-sm leading-6 text-gray-400">{line}</p>
                ))}
              </div>
              {projectId && selectedNode && (
                <div className="mt-4 pt-3 border-t border-gray-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedNode.kind === 'character') {
                        navigate(`/projects/${projectId}/characters`);
                        return;
                      }
                      if (selectedNode.kind === 'world') {
                        navigate(`/projects/${projectId}/world`);
                        return;
                      }
                      if (selectedChapterNumber) {
                        navigate(`/projects/${projectId}/write?chapter=${selectedChapterNumber}`);
                        return;
                      }
                      navigate(`/projects/${projectId}/write`);
                    }}
                    className="rounded-md border border-gray-700 bg-gray-950 px-4 py-2 text-sm text-gray-200 hover:bg-gray-800 transition-colors"
                  >
                    跳转到对应模块
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 展开详情视图 — 全屏覆盖 */}
        {expandedView && (
          <ExpandedView
            title={EXPANDED_TITLES[expandedView]}
            icon={EXPANDED_ICONS[expandedView]}
            onClose={() => setExpandedView(null)}
          >
            {renderExpandedContent()}
          </ExpandedView>
        )}
      </div>
    </div>
  );
};
