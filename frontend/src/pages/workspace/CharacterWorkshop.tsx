// frontend/src/pages/workspace/CharacterWorkshop.tsx

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useProjects } from '@/hooks/useProjects';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import { subscribeProjectSync } from '@/lib/workspaceSyncBus';

import {
  PlusIcon,
  MagnifyingGlassIcon,
  UserGroupIcon,
  HeartIcon,
  StarIcon,
  BoltIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  CheckIcon,
  SparklesIcon,
  ArrowsPointingOutIcon,
  LinkIcon,
  ChartBarIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';

interface Character {
  id: string;
  name: string;
  role: string;
  aliases: string[];
  profile: {
    appearance: string;
    personality: {
      surface: string;
      inner: string;
      flaw: string;
    };
    background: string;
    coreDesire: string;
    secret: string;
    abilities: string[];
  };
  arc: {
    stages: string[];
    currentStage: string;
    progress: number;
  };
  speechFingerprint: {
    catchphrase: string;
    favoriteWords: string[];
    tabooWords: string[];
    speechStyle: string;
  };
  relationships: Array<{
    targetId: string;
    targetName: string;
    type: string;
    intensity: number;
    description: string;
  }>;
}

interface CharacterRelationshipDraft {
  targetId: string;
  targetName: string;
  type: string;
  intensity: number;
  description: string;
}

interface CharacterEditDraft {
  name: string;
  role: string;
  appearance: string;
  coreDesire: string;
  secret: string;
  background: string;
  personalitySurface: string;
  personalityInner: string;
  personalityFlaw: string;
  arcCurrentStage: string;
  arcProgress: number;
  catchphrase: string;
  speechStyle: string;
  relationships: CharacterRelationshipDraft[];
}

interface RelationGraphNode {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
}

interface RelationGraphLink {
  sourceId: string;
  targetId: string;
  type: string;
  intensity: number;
}

export const CharacterWorkshop: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { currentProject } = useProjects();
  const graphContainerRef = useRef<HTMLDivElement | null>(null);
  const graphSizeSaveTimerRef = useRef<number | null>(null);
  const graphSizeHydratedRef = useRef(false);
  
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('');
  const [showRelationGraph, setShowRelationGraph] = useState(false);
  const [relationGraphSize, setRelationGraphSize] = useState({ width: 640, height: 260 });
  const [isEditingCharacter, setIsEditingCharacter] = useState(false);
  const [activeEditTab, setActiveEditTab] = useState<'basic' | 'profile' | 'arc' | 'speech' | 'relationship'>('basic');
  const [editDraft, setEditDraft] = useState<CharacterEditDraft>({
    name: '',
    role: 'supporting',
    appearance: '',
    coreDesire: '',
    secret: '',
    background: '',
    personalitySurface: '',
    personalityInner: '',
    personalityFlaw: '',
    arcCurrentStage: '',
    arcProgress: 0,
    catchphrase: '',
    speechStyle: '',
    relationships: [],
  });

  const normalizeCharacter = useCallback((item: any, index: number): Character => {
    const traits: string[] = Array.isArray(item?.traits) ? item.traits : [];
    const summary = item?.summary || item?.description || '';
    const goal = item?.goal || '';
    const conflict = item?.conflict || '';

    return {
      id: item?.id || `${Date.now()}_${index}`,
      name: item?.name || `人物 ${index + 1}`,
      role: item?.role || item?.type || 'supporting',
      aliases: Array.isArray(item?.aliases) ? item.aliases : [],
      profile: {
        appearance: item?.profile?.appearance || summary || '待补充',
        personality: {
          surface: item?.profile?.personality?.surface || traits[0] || '待补充',
          inner: item?.profile?.personality?.inner || traits[1] || '待补充',
          flaw: item?.profile?.personality?.flaw || conflict || '待补充',
        },
        background: item?.profile?.background || summary || '',
        coreDesire: item?.profile?.coreDesire || goal || '',
        secret: item?.profile?.secret || '',
        abilities: Array.isArray(item?.profile?.abilities) ? item.profile.abilities : [],
      },
      arc: {
        stages: Array.isArray(item?.arc?.stages) && item.arc.stages.length > 0
          ? item.arc.stages
          : ['设定', '冲突', '转变', '结局'],
        currentStage: item?.arc?.currentStage || '设定',
        progress: typeof item?.arc?.progress === 'number' ? item.arc.progress : 10,
      },
      speechFingerprint: {
        catchphrase: item?.speechFingerprint?.catchphrase || '',
        favoriteWords: Array.isArray(item?.speechFingerprint?.favoriteWords)
          ? item.speechFingerprint.favoriteWords
          : [],
        tabooWords: Array.isArray(item?.speechFingerprint?.tabooWords)
          ? item.speechFingerprint.tabooWords
          : [],
        speechStyle: item?.speechFingerprint?.speechStyle || '',
      },
      relationships: Array.isArray(item?.relationships)
        ? item.relationships.map((rel: any) => ({
            targetId: rel.targetId || rel.target_id || '',
            targetName: rel.targetName || rel.target_name || '未知角色',
            type: rel.type || 'ally',
            intensity: typeof rel.intensity === 'number' ? rel.intensity : 50,
            description: rel.description || '',
          }))
        : [],
    };
  }, []);

  const isTemporaryCharacterId = useCallback((id: string) => {
    const value = String(id || '').trim();
    if (!value) return true;

    // 本地回退ID（如 1710000000000_0）和常见临时前缀都视为未同步。
    if (/^\d{10,16}_\d+$/.test(value)) return true;
    if (/^(temp|tmp|draft|local|placeholder|mock)[-_]/i.test(value)) return true;
    return false;
  }, []);

  const loadCharacters = useCallback(async (): Promise<Character[]> => {
    if (!projectId) return;
    try {
      const response = await api.get(`/character/${projectId}`);
      const candidates = response.data?.characters || [];
      const normalized = candidates.map((item: any, index: number) =>
        normalizeCharacter(item, index)
      );
      setCharacters(normalized);
      return normalized;
    } catch {
      // 保持页面可用，不阻断其它操作
      return [];
    }
  }, [projectId, normalizeCharacter]);

  useEffect(() => {
    loadCharacters();
  }, [loadCharacters]);

  useEffect(() => {
    if (!projectId) return;
    return subscribeProjectSync(projectId, (event) => {
      if ((event.changes?.characters || 0) > 0) {
        loadCharacters();
      }
    });
  }, [projectId, loadCharacters]);

  useEffect(() => {
    if (!projectId) return;

    const loadGraphSize = async () => {
      try {
        const response = await api.get(`/projects/${projectId}/settings`);
        const size = response.data?.settings?.ui?.character_relationship_graph_size;
        const width = Number(size?.width);
        const height = Number(size?.height);
        if (Number.isFinite(width) && Number.isFinite(height)) {
          setRelationGraphSize({
            width: Math.max(360, Math.min(width, 1200)),
            height: Math.max(220, Math.min(height, 800)),
          });
        }
      } catch {
        // 未配置尺寸时保持默认值
      } finally {
        graphSizeHydratedRef.current = true;
      }
    };

    void loadGraphSize();
  }, [projectId]);

  const handleGenerateCharacter = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }

    setIsGenerating(true);
    try {
      const chapterResp = await api.get(`/editor/project/${projectId}/chapters`);
      const chapterList = Array.isArray(chapterResp.data?.chapters) ? chapterResp.data.chapters : [];
      const chapterContextParts: string[] = [];

      for (const chapter of chapterList.slice(0, 3)) {
        try {
          const detailResp = await api.get(`/editor/chapter/${chapter.id}`);
          const chapterTitle = detailResp.data?.title || chapter.title || '未命名章节';
          const chapterContent = String(detailResp.data?.content || '').slice(0, 1200);
          if (chapterContent.trim()) {
            chapterContextParts.push(`章节《${chapterTitle}》片段：${chapterContent}`);
          }
        } catch {
          const summary = String(chapter?.summary || chapter?.notes || '').slice(0, 300);
          if (summary.trim()) {
            chapterContextParts.push(`章节《${chapter.title || '未命名章节'}》摘要：${summary}`);
          }
        }
      }

      const storyContext = [
        currentProject?.description || '',
        chapterContextParts.join('\n\n'),
        '请至少生成1名主角（role=protagonist），并给出可直接入库的人物信息。',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await api.post('/chat/character/generate', {
        project_id: projectId,
        tags: ['主角', '成长', '人物关系'],
        story_context: storyContext,
      });

      const candidates = response.data?.characters || response.data?.versions || [];
      const generated = candidates.map((item: any, index: number) =>
        normalizeCharacter(item, index)
      );

      if (generated.length > 0) {
        const existingByName = new Set(characters.map((c) => (c.name || '').trim()).values());
        const savedCharacters: Character[] = [];

        for (const item of generated) {
          const normalizedName = (item.name || '').trim();
          if (!normalizedName || existingByName.has(normalizedName)) {
            continue;
          }

          const payload = {
            name: item.name,
            role: item.role,
            summary: item.profile.background || item.profile.appearance || '',
            traits: [item.profile.personality.surface, item.profile.personality.inner].filter(Boolean),
            goal: item.profile.coreDesire || '',
            conflict: item.profile.personality.flaw || '',
            profile: item.profile,
            arc: item.arc,
            speechFingerprint: item.speechFingerprint,
            relationships: item.relationships,
          };

          const createResp = await api.post('/character/', {
            project_id: projectId,
            character: payload,
          });

          const createdRaw = createResp.data?.character || createResp.data?.characters?.[0];
          const createdId = createdRaw?.id;

          savedCharacters.push({
            ...item,
            id: createdId || item.id,
          });
          existingByName.add(normalizedName);
        }

        if (savedCharacters.length > 0) {
          setCharacters((prev) => [...prev, ...savedCharacters]);
          setSelectedCharacter(savedCharacters[0]);
        }
      }

      const refreshed = await loadCharacters();
      if (refreshed.length > 0) {
        const firstSavedName = generated[0]?.name;
        const matched = refreshed.find((item) => item.name === firstSavedName);
        if (matched) {
          setSelectedCharacter(matched);
        }
      }
      toast.success('人物已生成并入库');
    } catch (error) {
      toast.error('生成失败');
    } finally {
      setIsGenerating(false);
    }
  };

  const beginEditCharacter = () => {
    if (!selectedCharacter) return;
    setEditDraft({
      name: selectedCharacter.name,
      role: selectedCharacter.role,
      appearance: selectedCharacter.profile.appearance,
      coreDesire: selectedCharacter.profile.coreDesire,
      secret: selectedCharacter.profile.secret,
      background: selectedCharacter.profile.background,
      personalitySurface: selectedCharacter.profile.personality.surface,
      personalityInner: selectedCharacter.profile.personality.inner,
      personalityFlaw: selectedCharacter.profile.personality.flaw,
      arcCurrentStage: selectedCharacter.arc.currentStage,
      arcProgress: selectedCharacter.arc.progress,
      catchphrase: selectedCharacter.speechFingerprint.catchphrase,
      speechStyle: selectedCharacter.speechFingerprint.speechStyle,
      relationships: selectedCharacter.relationships.map(rel => ({ ...rel })),
    });
    setActiveEditTab('basic');
    setIsEditingCharacter(true);
  };

  const relationshipMirrorTypeMap: Record<string, string> = {
    ally: 'ally',
    rival: 'rival',
    enemy: 'enemy',
    mentor: 'student',
    student: 'mentor',
    lover: 'lover',
    sibling: 'sibling',
    parent: 'child',
    child: 'parent',
  };

  const toMirrorType = (type: string) => relationshipMirrorTypeMap[type] || type;

  const syncBidirectionalRelationships = async (
    sourceCharacterId: string,
    sourceName: string,
    sourceRole: string,
    relationships: CharacterRelationshipDraft[]
  ) => {
    if (!projectId) return;

    for (const rel of relationships) {
      if (!rel.targetId) continue;

      const target = characters.find(item => item.id === rel.targetId);
      if (!target) continue;

      const targetRels = Array.isArray(target.relationships) ? [...target.relationships] : [];
      const existingIndex = targetRels.findIndex(item => item.targetId === sourceCharacterId);
      const mirrorRel = {
        targetId: sourceCharacterId,
        targetName: sourceName,
        type: toMirrorType(rel.type),
        intensity: rel.intensity,
        description: rel.description,
      };

      if (existingIndex >= 0) {
        targetRels[existingIndex] = mirrorRel;
      } else {
        targetRels.push(mirrorRel);
      }

      const targetPayload = {
        ...target,
        role: target.role || sourceRole,
        relationships: targetRels,
      };

      await api.put(`/character/${projectId}/${target.id}`, {
        project_id: projectId,
        character: targetPayload,
      });
    }
  };

  const addRelationship = () => {
    setEditDraft(prev => ({
      ...prev,
      relationships: [
        ...prev.relationships,
        { targetId: '', targetName: '', type: 'ally', intensity: 50, description: '' },
      ],
    }));
  };

  const updateRelationship = (index: number, patch: Partial<CharacterRelationshipDraft>) => {
    setEditDraft(prev => {
      const next = [...prev.relationships];
      next[index] = { ...next[index], ...patch };

      if (patch.targetId !== undefined) {
        const target = characters.find(c => c.id === patch.targetId);
        next[index].targetName = target?.name || '';
      }

      return { ...prev, relationships: next };
    });
  };

  const removeRelationship = (index: number) => {
    setEditDraft(prev => ({
      ...prev,
      relationships: prev.relationships.filter((_, i) => i !== index),
    }));
  };

  const handleSaveCharacter = async () => {
    if (!projectId || !selectedCharacter) return;

    try {
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      let sourceCharacter = selectedCharacter;
      let sourceCharacterId = selectedCharacter.id;

      if (!uuidPattern.test(sourceCharacterId)) {
        const selectedName = (selectedCharacter.name || '').trim();
        const localMatched = characters.find((item) => uuidPattern.test(item.id) && item.name.trim() === selectedName);

        if (localMatched) {
          sourceCharacter = localMatched;
          sourceCharacterId = localMatched.id;
        } else {
          const refreshed = await loadCharacters();
          const refreshedMatched = refreshed.find((item) => {
            if (!uuidPattern.test(item.id)) return false;
            const name = (item.name || '').trim();
            return name === selectedName || name === (editDraft.name || '').trim();
          });

          if (!refreshedMatched) {
            toast.error('无法定位人物真实ID，请刷新后重试');
            return;
          }

          sourceCharacter = refreshedMatched;
          sourceCharacterId = refreshedMatched.id;
          setSelectedCharacter(refreshedMatched);
        }
      }

      const payload = {
        ...sourceCharacter,
        name: editDraft.name.trim() || sourceCharacter.name,
        role: editDraft.role || sourceCharacter.role,
        profile: {
          ...sourceCharacter.profile,
          appearance: editDraft.appearance,
          coreDesire: editDraft.coreDesire,
          secret: editDraft.secret,
          background: editDraft.background,
          personality: {
            surface: editDraft.personalitySurface,
            inner: editDraft.personalityInner,
            flaw: editDraft.personalityFlaw,
          },
        },
        arc: {
          ...sourceCharacter.arc,
          currentStage: editDraft.arcCurrentStage || sourceCharacter.arc.currentStage,
          progress: Math.max(0, Math.min(100, Number(editDraft.arcProgress) || 0)),
        },
        speechFingerprint: {
          ...sourceCharacter.speechFingerprint,
          catchphrase: editDraft.catchphrase,
          speechStyle: editDraft.speechStyle,
        },
        relationships: editDraft.relationships,
      };

      const response = await api.put(`/character/${projectId}/${sourceCharacterId}`, {
        project_id: projectId,
        character: payload,
      });

      await syncBidirectionalRelationships(
        sourceCharacterId,
        payload.name,
        payload.role,
        payload.relationships || []
      );

      // 清理已删除关系对应的镜像边
      const deletedTargets = (sourceCharacter.relationships || [])
        .filter(oldRel => !(payload.relationships || []).some((nextRel: CharacterRelationshipDraft) => nextRel.targetId === oldRel.targetId))
        .map(rel => rel.targetId)
        .filter(Boolean);

      for (const targetId of deletedTargets) {
        const target = characters.find(item => item.id === targetId);
        if (!target) continue;
        const targetRels = (target.relationships || []).filter(rel => rel.targetId !== sourceCharacterId);
        await api.put(`/character/${projectId}/${target.id}`, {
          project_id: projectId,
          character: {
            ...target,
            relationships: targetRels,
          },
        });
      }

      const normalized = normalizeCharacter(response.data?.character || payload, 0);
      setCharacters(prev => prev.map(item => item.id === sourceCharacterId ? normalized : item));
      setSelectedCharacter(normalized);
      setIsEditingCharacter(false);
      await loadCharacters();
      toast.success('人物已更新');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(detail || '人物更新失败');
    }
  };

  const handleDeleteCharacter = async () => {
    if (!projectId || !selectedCharacter) return;
    if (!window.confirm('确认删除该人物？')) return;

    try {
      await api.delete(`/character/${projectId}/${selectedCharacter.id}`);
      setCharacters(prev => prev.filter(item => item.id !== selectedCharacter.id));
      setSelectedCharacter(null);
      setIsEditingCharacter(false);
      toast.success('人物已删除');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(detail || '人物删除失败');
    }
  };

  const filteredCharacters = characters.filter(char => {
    if (searchQuery && !char.name.includes(searchQuery)) return false;
    if (filterRole && char.role !== filterRole) return false;
    return true;
  });

  const roles = [
    { value: 'protagonist', label: '主角', color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    { value: 'antagonist', label: '反派', color: 'text-red-400', bg: 'bg-red-500/10' },
    { value: 'supporting', label: '配角', color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { value: 'minor', label: '次要', color: 'text-gray-400', bg: 'bg-gray-500/10' },
  ];

  const roleToNodeColor = (role: string) => {
    if (role === 'protagonist') return '#facc15';
    if (role === 'antagonist') return '#f87171';
    if (role === 'supporting') return '#60a5fa';
    return '#94a3b8';
  };

  const relationGraph = useMemo(() => {
    const maxNodes = 16;
    const graphCharacters = characters.slice(0, maxNodes);
    const centerX = relationGraphSize.width / 2;
    const centerY = relationGraphSize.height / 2;
    const ringRadius = Math.max(70, Math.min(centerX, centerY) - 36);

    const nodes: RelationGraphNode[] = graphCharacters.map((char, index) => {
      const angle = (Math.PI * 2 * index) / Math.max(graphCharacters.length, 1);
      return {
        id: char.id,
        name: char.name,
        role: char.role,
        x: centerX + Math.cos(angle) * ringRadius,
        y: centerY + Math.sin(angle) * ringRadius,
      };
    });

    const nodeIdSet = new Set(nodes.map((n) => n.id));
    const links: RelationGraphLink[] = [];
    const dedupe = new Set<string>();

    graphCharacters.forEach((char) => {
      (char.relationships || []).forEach((rel) => {
        if (!rel.targetId || !nodeIdSet.has(rel.targetId) || rel.targetId === char.id) return;
        const pairKey = [char.id, rel.targetId].sort().join('::');
        const type = rel.type || '关联';

        if (dedupe.has(pairKey)) return;
        dedupe.add(pairKey);

        links.push({
          sourceId: char.id,
          targetId: rel.targetId,
          type,
          intensity: typeof rel.intensity === 'number' ? rel.intensity : 50,
        });
      });
    });

    return { nodes, links };
  }, [characters, relationGraphSize.width, relationGraphSize.height]);

  const relationNodeMap = useMemo(() => {
    const map = new Map<string, RelationGraphNode>();
    relationGraph.nodes.forEach((node) => {
      map.set(node.id, node);
    });
    return map;
  }, [relationGraph.nodes]);

  const saveGraphSize = useCallback((nextWidth: number, nextHeight: number) => {
    if (!projectId || !graphSizeHydratedRef.current) return;

    if (graphSizeSaveTimerRef.current) {
      window.clearTimeout(graphSizeSaveTimerRef.current);
    }

    graphSizeSaveTimerRef.current = window.setTimeout(() => {
      void api.put(`/projects/${projectId}/settings`, {
        settings: {
          ui: {
            character_relationship_graph_size: {
              width: nextWidth,
              height: nextHeight,
            },
          },
        },
      });
    }, 400);
  }, [projectId]);

  const syncGraphSizeFromDom = useCallback(() => {
    const el = graphContainerRef.current;
    if (!el) return;
    const width = Math.round(el.clientWidth);
    const height = Math.round(el.clientHeight);
    const nextWidth = Math.max(360, Math.min(width, 1200));
    const nextHeight = Math.max(220, Math.min(height, 800));

    if (nextWidth === relationGraphSize.width && nextHeight === relationGraphSize.height) return;

    setRelationGraphSize({ width: nextWidth, height: nextHeight });
    saveGraphSize(nextWidth, nextHeight);
  }, [relationGraphSize.height, relationGraphSize.width, saveGraphSize]);

  useEffect(() => {
    return () => {
      if (graphSizeSaveTimerRef.current) {
        window.clearTimeout(graphSizeSaveTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="flex h-full bg-gray-950">
      {/* 左侧：人物列表 */}
      <div className="w-72 border-r border-gray-800 bg-gray-900/50 flex flex-col">
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-200">人物图鉴</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowRelationGraph(!showRelationGraph)}
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  showRelationGraph ? 'bg-purple-600/20 text-purple-400' : 'text-gray-500 hover:text-gray-300'
                )}
              >
                <LinkIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsCreating(true)}
                className="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors"
              >
                <PlusIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative mb-3">
            <MagnifyingGlassIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索人物..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>

          <div className="flex gap-1">
            <button
              onClick={() => setFilterRole('')}
              className={cn(
                'px-2 py-1 rounded text-xs transition-colors',
                !filterRole ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
              )}
            >
              全部
            </button>
            {roles.map(role => (
              <button
                key={role.value}
                onClick={() => setFilterRole(role.value)}
                className={cn(
                  'px-2 py-1 rounded text-xs transition-colors',
                  filterRole === role.value ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
                )}
              >
                {role.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredCharacters.length === 0 ? (
            <div className="text-center py-8">
              <UserGroupIcon className="w-8 h-8 text-gray-600 mx-auto mb-2" />
              <p className="text-sm text-gray-500">暂无人物</p>
              <button
                onClick={handleGenerateCharacter}
                className="mt-2 flex items-center gap-1 mx-auto px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-400 text-xs hover:bg-purple-600/30"
              >
                <SparklesIcon className="w-3 h-3" />
                AI生成
              </button>
            </div>
          ) : (
            filteredCharacters.map(character => {
              const isUnsynced = isTemporaryCharacterId(character.id);

              return (
                <button
                  key={character.id}
                  onClick={() => setSelectedCharacter(character)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                    selectedCharacter?.id === character.id
                      ? 'bg-purple-600/20 border border-purple-500/20'
                      : 'hover:bg-gray-800 border border-transparent'
                  )}
                >
                  <div className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                    roles.find(r => r.value === character.role)?.bg || 'bg-gray-500/10'
                  )}>
                    {character.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-sm font-medium text-gray-200 truncate">
                        {character.name}
                      </p>
                      {isUnsynced && (
                        <span
                          title={`临时ID: ${character.id}`}
                          className="shrink-0 px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-[10px] leading-none font-medium text-amber-300"
                        >
                          未同步
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      {roles.find(r => r.value === character.role)?.label || character.role}
                    </p>
                  </div>
                  <div className="w-16">
                    <div className="h-1 rounded-full bg-gray-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-500"
                        style={{ width: `${character.arc.progress}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 右侧：人物详情 */}
      <div className="flex-1 overflow-y-auto">
        {selectedCharacter ? (
          <div className="p-6">
            {/* 人物头部 */}
            <div className="flex items-start gap-6 mb-8">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-3xl font-bold text-white">
                {selectedCharacter.name.charAt(0)}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-2xl font-bold text-gray-200">{selectedCharacter.name}</h1>
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs',
                    roles.find(r => r.value === selectedCharacter.role)?.color,
                    roles.find(r => r.value === selectedCharacter.role)?.bg
                  )}>
                    {roles.find(r => r.value === selectedCharacter.role)?.label}
                  </span>
                </div>
                {selectedCharacter.aliases.length > 0 && (
                  <p className="text-sm text-gray-500 mb-3">
                    别名：{selectedCharacter.aliases.join('、')}
                  </p>
                )}
                <p className="text-gray-400">{selectedCharacter.profile.appearance}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={beginEditCharacter} className="p-2 rounded-lg hover:bg-gray-800 text-gray-400">
                  <PencilIcon className="w-5 h-5" />
                </button>
                <button onClick={handleDeleteCharacter} className="p-2 rounded-lg hover:bg-red-500/20 text-gray-400 hover:text-red-400">
                  <TrashIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            {isEditingCharacter && (
              <div className="mb-6 p-4 rounded-xl bg-gray-900 border border-purple-500/30">
                <h4 className="text-sm font-semibold text-purple-300 mb-3">编辑人物</h4>
                <div className="flex gap-2 mb-3">
                  {[['basic', '基础'], ['profile', '画像'], ['arc', '弧光'], ['speech', '语言'], ['relationship', '关系']].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setActiveEditTab(key as 'basic' | 'profile' | 'arc' | 'speech' | 'relationship')}
                      className={cn(
                        'px-2.5 py-1 rounded text-xs',
                        activeEditTab === key
                          ? 'bg-purple-600/30 text-purple-200 border border-purple-500/30'
                          : 'bg-gray-800 text-gray-400'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {activeEditTab === 'basic' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editDraft.name}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, name: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="姓名"
                    />
                    <select
                      value={editDraft.role}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, role: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                    >
                      {roles.map(role => (
                        <option key={role.value} value={role.value}>{role.label}</option>
                      ))}
                    </select>
                    <input
                      value={editDraft.coreDesire}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, coreDesire: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="核心欲望"
                    />
                    <input
                      value={editDraft.secret}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, secret: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="秘密"
                    />
                  </div>
                )}

                {activeEditTab === 'profile' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editDraft.appearance}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, appearance: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200 md:col-span-2"
                      placeholder="外貌/简介"
                    />
                    <input
                      value={editDraft.background}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, background: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200 md:col-span-2"
                      placeholder="背景"
                    />
                    <input
                      value={editDraft.personalitySurface}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, personalitySurface: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="表层性格"
                    />
                    <input
                      value={editDraft.personalityInner}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, personalityInner: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="内心世界"
                    />
                    <input
                      value={editDraft.personalityFlaw}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, personalityFlaw: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200 md:col-span-2"
                      placeholder="性格缺陷"
                    />
                  </div>
                )}

                {activeEditTab === 'arc' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editDraft.arcCurrentStage}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, arcCurrentStage: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="当前弧光阶段"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editDraft.arcProgress}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, arcProgress: Number(e.target.value || 0) }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="进度(0-100)"
                    />
                  </div>
                )}

                {activeEditTab === 'speech' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editDraft.catchphrase}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, catchphrase: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="口头禅"
                    />
                    <input
                      value={editDraft.speechStyle}
                      onChange={(e) => setEditDraft(prev => ({ ...prev, speechStyle: e.target.value }))}
                      className="bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-200"
                      placeholder="说话风格"
                    />
                  </div>
                )}

                {activeEditTab === 'relationship' && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <p className="text-xs text-gray-400">目标角色联动、关系类型和强度</p>
                      <button
                        onClick={addRelationship}
                        className="px-2 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs"
                      >
                        新增关系
                      </button>
                    </div>

                    {editDraft.relationships.length === 0 && (
                      <div className="text-xs text-gray-500 rounded border border-gray-700 bg-gray-800/60 p-2">
                        暂无关系，点击“新增关系”开始配置。
                      </div>
                    )}

                    {editDraft.relationships.map((rel, idx) => (
                      <div key={`rel_${idx}`} className="rounded-lg border border-gray-700 bg-gray-800/60 p-3 space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <select
                            value={rel.targetId}
                            onChange={(e) => updateRelationship(idx, { targetId: e.target.value })}
                            className="bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200"
                          >
                            <option value="">选择目标角色</option>
                            {characters
                              .filter(c => c.id !== selectedCharacter.id)
                              .map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                          </select>
                          <input
                            value={rel.type}
                            onChange={(e) => updateRelationship(idx, { type: e.target.value })}
                            className="bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200"
                            placeholder="关系类型，如 ally/rival"
                          />
                          <button
                            onClick={() => removeRelationship(idx)}
                            className="px-2 py-1.5 rounded bg-red-600/20 text-red-300 hover:bg-red-600/30 text-xs"
                          >
                            删除
                          </button>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                            <span>关系强度</span>
                            <span>{rel.intensity}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={rel.intensity}
                            onChange={(e) => updateRelationship(idx, { intensity: Number(e.target.value || 0) })}
                            className="w-full"
                          />
                        </div>

                        <input
                          value={rel.description}
                          onChange={(e) => updateRelationship(idx, { description: e.target.value })}
                          className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-xs text-gray-200"
                          placeholder="关系描述"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2 mt-3">
                  <button
                    onClick={() => setIsEditingCharacter(false)}
                    className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSaveCharacter}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs"
                  >
                    保存
                  </button>
                </div>
              </div>
            )}

            {/* 人物弧光 */}
            <div className="mb-8 p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
              <h3 className="text-lg font-semibold text-gray-200 mb-4 flex items-center gap-2">
                <ChartBarIcon className="w-5 h-5 text-purple-400" />
                人物弧光
              </h3>
              <div className="flex items-center gap-2">
                {selectedCharacter.arc.stages.map((stage, index) => (
                  <React.Fragment key={stage}>
                    <div className={cn(
                      'flex-1 text-center p-3 rounded-lg',
                      selectedCharacter.arc.currentStage === stage
                        ? 'bg-purple-600/20 border border-purple-500/30'
                        : 'bg-gray-800 border border-gray-700'
                    )}>
                      <p className="text-sm font-medium text-gray-200">{stage}</p>
                      {selectedCharacter.arc.currentStage === stage && (
                        <p className="text-xs text-purple-400 mt-1">当前阶段</p>
                      )}
                    </div>
                    {index < selectedCharacter.arc.stages.length - 1 && (
                      <div className="w-8 h-0.5 bg-gray-700" />
                    )}
                  </React.Fragment>
                ))}
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>弧光进度</span>
                  <span>{selectedCharacter.arc.progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-gray-700 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${selectedCharacter.arc.progress}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-500"
                  />
                </div>
              </div>
            </div>

            {showRelationGraph && (
              <div className="mb-8 p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
                <h3 className="text-lg font-semibold text-gray-200 mb-4 flex items-center gap-2">
                  <EyeIcon className="w-5 h-5 text-cyan-400" />
                  关系图视图
                </h3>
                <div
                  ref={graphContainerRef}
                  onMouseUp={syncGraphSizeFromDom}
                  onTouchEnd={syncGraphSizeFromDom}
                  className="rounded-lg border border-gray-700 bg-gray-900/60 p-0 overflow-auto resize"
                  style={{
                    width: `${relationGraphSize.width}px`,
                    height: `${relationGraphSize.height}px`,
                    maxWidth: '100%',
                    minWidth: '360px',
                    minHeight: '220px',
                  }}
                >
                  <svg
                    width={relationGraphSize.width}
                    height={relationGraphSize.height}
                    viewBox={`0 0 ${relationGraphSize.width} ${relationGraphSize.height}`}
                    role="img"
                    aria-label="角色关系图"
                  >
                    {relationGraph.links.map((link, index) => {
                      const source = relationNodeMap.get(link.sourceId);
                      const target = relationNodeMap.get(link.targetId);
                      if (!source || !target) return null;
                      const midX = (source.x + target.x) / 2;
                      const midY = (source.y + target.y) / 2;
                      return (
                        <g key={`graph_link_${index}`}>
                          <line
                            x1={source.x}
                            y1={source.y}
                            x2={target.x}
                            y2={target.y}
                            stroke="#94a3b8"
                            strokeWidth={Math.max(1.2, link.intensity / 45)}
                            opacity="0.75"
                          />
                          <text x={midX} y={midY - 4} textAnchor="middle" fontSize="10" fill="#cbd5e1">
                            {link.type}
                          </text>
                        </g>
                      );
                    })}

                    {relationGraph.nodes.map((node) => {
                      const isSelected = selectedCharacter?.id === node.id;
                      return (
                        <g
                          key={`graph_node_${node.id}`}
                          onClick={() => {
                            const target = characters.find((item) => item.id === node.id);
                            if (target) setSelectedCharacter(target);
                          }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={isSelected ? 20 : 15}
                            fill={roleToNodeColor(node.role)}
                            opacity={isSelected ? '0.95' : '0.8'}
                            stroke={isSelected ? '#e9d5ff' : '#1f2937'}
                            strokeWidth={isSelected ? 2.5 : 1.5}
                          />
                          <text x={node.x} y={node.y + 4} textAnchor="middle" fontSize="10" fill="#0f172a">
                            {(node.name || '未知').slice(0, 4)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <p className="mt-2 text-xs text-gray-500">可拖拽右下角调整关系图边框尺寸；调整后会自动保存，下次按该尺寸打开。</p>
              </div>
            )}

            {/* 详细信息网格 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 性格 */}
              <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
                <h4 className="font-medium text-gray-200 mb-3">性格特征</h4>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">表层性格</p>
                    <p className="text-sm text-gray-300">{selectedCharacter.profile.personality.surface}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">内心世界</p>
                    <p className="text-sm text-gray-300">{selectedCharacter.profile.personality.inner}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">性格缺陷</p>
                    <p className="text-sm text-red-400">{selectedCharacter.profile.personality.flaw}</p>
                  </div>
                </div>
              </div>

              {/* 核心驱动 */}
              <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
                <h4 className="font-medium text-gray-200 mb-3">核心驱动</h4>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">核心欲望</p>
                    <p className="text-sm text-yellow-400">{selectedCharacter.profile.coreDesire}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">隐藏秘密</p>
                    <p className="text-sm text-purple-400">{selectedCharacter.profile.secret}</p>
                  </div>
                </div>
              </div>

              {/* 语言指纹 */}
              <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
                <h4 className="font-medium text-gray-200 mb-3">语言指纹</h4>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-gray-500">口头禅</p>
                    <p className="text-sm text-gray-300">"{selectedCharacter.speechFingerprint.catchphrase}"</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">惯用词</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedCharacter.speechFingerprint.favoriteWords.map(word => (
                        <span key={word} className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 text-xs">
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">禁忌词</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedCharacter.speechFingerprint.tabooWords.map(word => (
                        <span key={word} className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 text-xs">
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 关系网络 */}
              <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
                <h4 className="font-medium text-gray-200 mb-3">关系网络</h4>
                <div className="space-y-2">
                  {selectedCharacter.relationships.map((rel, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-gray-900/50">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center text-xs">
                          {rel.targetName.charAt(0)}
                        </div>
                        <span className="text-sm text-gray-300">{rel.targetName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">{rel.type}</span>
                        <div className="w-16 h-1 rounded-full bg-gray-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-purple-500"
                            style={{ width: `${rel.intensity}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* AI生成按钮 */}
            <div className="mt-6 p-4 rounded-xl bg-purple-900/20 border border-purple-500/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SparklesIcon className="w-5 h-5 text-purple-400" />
                  <span className="text-sm text-purple-400">AI辅助完善人物</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleGenerateCharacter}
                    disabled={isGenerating}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs transition-colors"
                  >
                    {isGenerating ? '生成中...' : '生成更多细节'}
                  </button>
                  <button className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs transition-colors">
                    检查一致性
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <UserGroupIcon className="w-16 h-16 mb-4" />
            <p className="text-lg mb-2">选择一个人物查看详情</p>
            <p className="text-sm">或点击 + 创建新人物</p>
          </div>
        )}
      </div>
    </div>
  );
};