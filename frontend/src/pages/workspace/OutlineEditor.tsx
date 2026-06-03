// frontend/src/pages/workspace/OutlineEditor.tsx

import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';

import {
  PlusIcon,
  TrashIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Bars3Icon,
  SparklesIcon,
  DocumentTextIcon,
  BookOpenIcon,
  ArrowsRightLeftIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline';

interface OutlineNode {
  id: string;
  title: string;
  type: 'chapter';
  summary: string;
  estimatedWords: number;
  status: 'planned' | 'writing' | 'completed';
  chapterNumber: number;
  children: OutlineNode[];
  expanded: boolean;
}

interface WhatIfBranch {
  choice: string;
  short_term_impact: string;
  mid_term_impact: string;
  long_term_impact: string;
  drama_score: number;
}

interface ForeshadowingChecklistItem {
  foreshadowing_id?: string;
  content: string;
  plant_chapter: string;
  final_reveal_chapter: string;
  status: string;
  steps_count: number;
  next_reveal_hint: string;
  surprise_element: string;
}

interface CoCreateMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const OutlineEditor: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingNode, setEditingNode] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [orderDirty, setOrderDirty] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [decisionPoint, setDecisionPoint] = useState('');
  const [possibleChoicesText, setPossibleChoicesText] = useState('');
  const [isRunningWhatIf, setIsRunningWhatIf] = useState(false);
  const [whatIfBranches, setWhatIfBranches] = useState<WhatIfBranch[]>([]);
  const [whatIfRecommendation, setWhatIfRecommendation] = useState('');
  const [foreshadowContent, setForeshadowContent] = useState('');
  const [foreshadowPlantChapter, setForeshadowPlantChapter] = useState('第1章');
  const [isRegisteringForeshadowing, setIsRegisteringForeshadowing] = useState(false);
  const [isLoadingChecklist, setIsLoadingChecklist] = useState(false);
  const [foreshadowingChecklist, setForeshadowingChecklist] = useState<ForeshadowingChecklistItem[]>([]);
  const [showCoCreateModal, setShowCoCreateModal] = useState(false);
  const [coCreateTarget, setCoCreateTarget] = useState<OutlineNode | null>(null);
  const [coCreateMessages, setCoCreateMessages] = useState<CoCreateMessage[]>([]);
  const [coCreateInput, setCoCreateInput] = useState('');
  const [isCoCreating, setIsCoCreating] = useState(false);

  const templates = [
    { id: 'three_act', name: '三幕式', description: '经典的三幕结构' },
    { id: 'hero_journey', name: '英雄之旅', description: '12阶段的英雄旅程' },
    { id: 'snowflake', name: '雪花法', description: '从核心逐步扩展' },
    { id: 'seven_point', name: '七点式', description: '7个关键转折点' },
  ];

  const normalizeChapterNode = (chapter: any): OutlineNode => ({
    id: chapter.id,
    title: chapter.title || `第${chapter.chapter_number || 1}章`,
    type: 'chapter',
    summary: chapter.notes || '',
    estimatedWords: chapter.word_count || 3000,
    status: chapter.status === 'completed' ? 'completed' : chapter.status === 'writing' ? 'writing' : 'planned',
    chapterNumber: chapter.chapter_number || 1,
    children: [],
    expanded: true,
  });

  const loadOutline = async () => {
    if (!projectId) return;

    setIsLoading(true);
    try {
      const response = await api.get(`/editor/project/${projectId}/chapters`);
      const chapters = response.data?.chapters || [];
      setOutline(chapters.map(normalizeChapterNode));
    } catch (error) {
      toast.error('加载大纲失败');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOutline();
  }, [projectId]);

  const saveNode = async (node: OutlineNode) => {
    if (!projectId) return;

    await api.post('/editor/chapter/save', {
      project_id: projectId,
      chapter_id: node.id.startsWith('tmp_') ? null : node.id,
      title: node.title,
      content: '',
      chapter_number: node.chapterNumber,
      sort_order: node.chapterNumber,
      volume_number: 1,
      notes: node.summary || '',
    });
  };

  const persistOrder = async (nodes: OutlineNode[]) => {
    if (!projectId || nodes.length === 0) return;
    try {
      setIsSaving(true);
      await api.post(`/editor/project/${projectId}/chapters/reorder`, {
        chapter_ids: nodes.map(node => node.id),
      });
      setOrderDirty(false);
      await loadOutline();
      toast.success('顺序已保存');
    } catch {
      toast.error('顺序保存失败');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!orderDirty || !projectId || outline.length === 0) return;
    const timer = setTimeout(() => {
      persistOrder(outline);
    }, 600);
    return () => clearTimeout(timer);
  }, [orderDirty, outline, projectId]);

  const handleGenerateOutline = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await api.post('/inspiration/cards/generate', {
        project_id: projectId,
        keywords: selectedTemplate ? [selectedTemplate] : ['故事大纲'],
        category: 'outline',
        card_count: 5,
      });

      const cards = response.data?.cards || [];
      const generatedNodes: OutlineNode[] = cards.map((card: any, index: number) => ({
        id: `tmp_${Date.now()}_${index}`,
        title: card.title || `第${index + 1}章`,
        type: 'chapter',
        summary: card.hook || card.summary || '',
        estimatedWords: 3000,
        status: 'planned',
        chapterNumber: index + 1,
        children: [],
        expanded: true,
      }));

      setIsSaving(true);
      for (const node of generatedNodes) {
        await saveNode(node);
      }
      await loadOutline();
      toast.success('大纲已生成！');
    } catch (error) {
      toast.error('生成失败');
    } finally {
      setIsSaving(false);
      setIsGenerating(false);
    }
  };

  const handleAddNode = async () => {
    if (!projectId) return;
    const nextChapterNo = outline.length > 0 ? Math.max(...outline.map(node => node.chapterNumber)) + 1 : 1;

    const newNode: OutlineNode = {
      id: `tmp_${Date.now()}`,
      title: `第${nextChapterNo}章`,
      type: 'chapter',
      summary: '',
      estimatedWords: 3000,
      status: 'planned',
      chapterNumber: nextChapterNo,
      children: [],
      expanded: true,
    };

    try {
      setIsSaving(true);
      await saveNode(newNode);
      await loadOutline();
      toast.success('章节已添加');
    } catch {
      toast.error('添加失败');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNode = async (nodeId: string) => {
    if (!window.confirm('确认删除该节点？')) return;

    try {
      setIsSaving(true);
      await api.delete(`/editor/chapter/${nodeId}`);
      await loadOutline();
      toast.success('节点已删除');
    } catch {
      toast.error('删除失败');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunWhatIf = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }
    const choices = possibleChoicesText
      .split('\n')
      .map(item => item.trim())
      .filter(Boolean);
    if (!decisionPoint.trim() || choices.length < 2) {
      toast.error('请填写决策点并至少提供2个分支选项');
      return;
    }

    setIsRunningWhatIf(true);
    try {
      const response = await api.post('/plot/what-if', {
        project_id: projectId,
        decision_point: decisionPoint.trim(),
        possible_choices: choices,
      });

      setWhatIfBranches(response.data?.branches || []);
      setWhatIfRecommendation(response.data?.recommendation || '');
      toast.success('变体推演完成');
    } catch {
      toast.error('变体推演失败');
    } finally {
      setIsRunningWhatIf(false);
    }
  };

  const loadForeshadowingChecklist = async () => {
    if (!projectId) return;

    setIsLoadingChecklist(true);
    try {
      const response = await api.get(`/plot/foreshadowings/${projectId}/checklist`);
      setForeshadowingChecklist(response.data?.items || []);
    } catch {
      toast.error('伏笔回收清单加载失败');
    } finally {
      setIsLoadingChecklist(false);
    }
  };

  const handleRegisterForeshadowing = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }
    if (!foreshadowContent.trim()) {
      toast.error('请填写伏笔内容');
      return;
    }

    setIsRegisteringForeshadowing(true);
    try {
      await api.post('/plot/foreshadowings', {
        project_id: projectId,
        content: foreshadowContent.trim(),
        plant_chapter: foreshadowPlantChapter.trim() || '第1章',
      });
      setForeshadowContent('');
      await loadForeshadowingChecklist();
      toast.success('伏笔已登记并纳入回收清单');
    } catch {
      toast.error('伏笔登记失败');
    } finally {
      setIsRegisteringForeshadowing(false);
    }
  };

  useEffect(() => {
    loadForeshadowingChecklist();
  }, [projectId]);

  const handleToggleExpand = (nodeId: string) => {
    const toggleNode = (nodes: OutlineNode[]): OutlineNode[] =>
      nodes.map(node => {
        if (node.id === nodeId) {
          return { ...node, expanded: !node.expanded };
        }
        return { ...node, children: toggleNode(node.children) };
      });
    setOutline(toggleNode(outline));
  };

  const handleNodeTitleSave = async (nodeId: string) => {
    const node = outline.find(item => item.id === nodeId);
    if (!node) return;

    const nextTitle = editTitle.trim();
    setEditingNode(null);
    if (!nextTitle || nextTitle === node.title) return;

    try {
      setIsSaving(true);
      await api.post('/editor/chapter/save', {
        project_id: projectId,
        chapter_id: node.id,
        title: nextTitle,
        content: '',
        chapter_number: node.chapterNumber,
        sort_order: node.chapterNumber,
        volume_number: 1,
        notes: node.summary || '',
      });
      await loadOutline();
      toast.success('标题已更新');
    } catch {
      toast.error('更新失败');
    } finally {
      setIsSaving(false);
    }
  };

  const openCoCreateModal = (node: OutlineNode) => {
    setCoCreateTarget(node);
    setCoCreateMessages([
      {
        role: 'assistant',
        content: `已进入《${node.title}》共创模式。告诉我这章要强化的冲突、人物关系或情绪目标。`,
      },
    ]);
    setCoCreateInput('');
    setShowCoCreateModal(true);
  };

  const handleSendCoCreate = async () => {
    if (!projectId || !coCreateTarget || !coCreateInput.trim()) return;

    const nextMessages: CoCreateMessage[] = [
      ...coCreateMessages,
      { role: 'user', content: coCreateInput.trim() },
    ];
    setCoCreateMessages(nextMessages);
    setCoCreateInput('');
    setIsCoCreating(true);

    try {
      const response = await api.post(`/editor/chapter/${coCreateTarget.id}/co-create`, {
        project_id: projectId,
        messages: nextMessages,
      });

      const chapterSummary = response.data?.chapter_summary || '';
      const outlineIntro = response.data?.outline_intro || '';
      const assistantReply = response.data?.assistant_reply || '已根据对话更新章节介绍。';

      setCoCreateMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `${assistantReply}\n\n章节简介：${chapterSummary}\n\n大纲说明：${outlineIntro}`,
        },
      ]);

      setOutline(prev => prev.map(item => (
        item.id === coCreateTarget.id
          ? { ...item, summary: chapterSummary || outlineIntro || item.summary }
          : item
      )));
      toast.success('章节简介与大纲说明已同步保存');
    } catch {
      toast.error('共创失败');
    } finally {
      setIsCoCreating(false);
    }
  };

  const totalChapterCount = useMemo(() => outline.length, [outline]);
  const totalEstimatedWords = useMemo(
    () => outline.reduce((sum, node) => sum + node.estimatedWords, 0),
    [outline]
  );

  const renderNode = (node: OutlineNode, depth: number = 0) => (
    <Reorder.Item key={node.id} value={node}>
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-lg group hover:bg-gray-800/50 transition-colors',
          depth === 0 && 'ml-0',
          depth === 1 && 'ml-6',
          depth === 2 && 'ml-12',
        )}
      >
        {/* 拖拽手柄 */}
        <Bars3Icon className="w-4 h-4 text-gray-600 opacity-0 group-hover:opacity-100 cursor-grab" />

        {/* 展开/折叠 */}
        {node.children.length > 0 && (
          <button
            onClick={() => handleToggleExpand(node.id)}
            className="p-0.5 text-gray-500 hover:text-gray-300"
          >
            {node.expanded ? (
              <ChevronDownIcon className="w-4 h-4" />
            ) : (
              <ChevronRightIcon className="w-4 h-4" />
            )}
          </button>
        )}
        {node.children.length === 0 && <div className="w-5" />}

        {/* 类型图标 */}
        <span className="text-gray-500">
          <DocumentTextIcon className="w-4 h-4" />
        </span>

        {/* 标题 */}
        {editingNode === node.id ? (
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={() => handleNodeTitleSave(node.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleNodeTitleSave(node.id);
              if (e.key === 'Escape') setEditingNode(null);
            }}
            className="flex-1 bg-gray-800 text-gray-200 px-2 py-1 rounded text-sm focus:outline-none"
            autoFocus
          />
        ) : (
          <span
            className="flex-1 text-sm text-gray-300 cursor-pointer hover:text-gray-200"
            onDoubleClick={() => {
              setEditingNode(node.id);
              setEditTitle(node.title);
            }}
          >
            {node.title}
          </span>
        )}

        {/* 状态 */}
        <span className={cn(
          'px-1.5 py-0.5 rounded-full text-xs',
          node.status === 'completed' ? 'bg-green-500/20 text-green-400' :
          node.status === 'writing' ? 'bg-blue-500/20 text-blue-400' :
          'bg-gray-700 text-gray-500'
        )}>
          {node.status === 'completed' ? '✓' : node.status === 'writing' ? '✎' : '○'}
        </span>

        {/* 预估字数 */}
        {node.estimatedWords > 0 && (
          <span className="text-xs text-gray-600 w-16 text-right">
            {node.estimatedWords.toLocaleString()}字
          </span>
        )}

        {/* 操作按钮 */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => openCoCreateModal(node)}
            className="p-1 rounded hover:bg-indigo-500/20 text-gray-500 hover:text-indigo-300"
            title="章节共创"
          >
            <SparklesIcon className="w-3 h-3" />
          </button>
          <button
            onClick={handleAddNode}
            className="p-1 rounded hover:bg-gray-700 text-gray-500 hover:text-gray-300"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
          <button
            onClick={() => handleDeleteNode(node.id)}
            className="p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400"
          >
            <TrashIcon className="w-3 h-3" />
          </button>
        </div>
      </motion.div>

      {/* 递归渲染子节点 */}
      <AnimatePresence>
        {node.expanded && node.children.map(child => renderNode(child, depth + 1))}
      </AnimatePresence>
    </Reorder.Item>
  );

  return (
    <div className="flex h-full bg-gray-950">
      <div className="flex-1 flex flex-col">
        {/* 工具栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h1 className="text-xl font-bold text-gray-200">大纲编辑器</h1>
          <div className="flex items-center gap-3">
            <button
              onClick={handleGenerateOutline}
              disabled={isGenerating || isSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              <SparklesIcon className="w-4 h-4" />
              {isGenerating ? '生成中...' : 'AI生成大纲'}
            </button>
            <button
              onClick={handleAddNode}
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm transition-colors disabled:opacity-50"
            >
              <PlusIcon className="w-4 h-4" />
              添加章节
            </button>
          </div>
        </div>

        {/* 大纲树 */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="max-w-5xl mx-auto mb-5 grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <ArrowsRightLeftIcon className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-gray-200">架构师变体推演</h3>
              </div>
              <label className="text-xs text-gray-500">决策点</label>
              <textarea
                value={decisionPoint}
                onChange={(e) => setDecisionPoint(e.target.value)}
                placeholder="例如：主角是否公开自己是王室遗孤？"
                className="mt-1 w-full h-20 bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm text-gray-200"
              />
              <label className="text-xs text-gray-500 mt-3 block">候选分支（每行一个）</label>
              <textarea
                value={possibleChoicesText}
                onChange={(e) => setPossibleChoicesText(e.target.value)}
                placeholder={"立即公开\n继续隐瞒\n只告诉盟友"}
                className="mt-1 w-full h-24 bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm text-gray-200"
              />
              <button
                onClick={handleRunWhatIf}
                disabled={isRunningWhatIf}
                className="mt-3 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs disabled:opacity-50"
              >
                {isRunningWhatIf ? '推演中...' : '如果...会怎样'}
              </button>

              {whatIfBranches.length > 0 && (
                <div className="mt-3 space-y-2">
                  {whatIfBranches.map((branch, index) => (
                    <div key={`${branch.choice}_${index}`} className="rounded-lg border border-gray-800 bg-gray-950/60 p-2">
                      <p className="text-sm text-gray-200">{branch.choice}（戏剧性 {branch.drama_score || 0}）</p>
                      <p className="text-xs text-gray-500 mt-1">短期：{branch.short_term_impact}</p>
                      <p className="text-xs text-gray-500">中期：{branch.mid_term_impact}</p>
                      <p className="text-xs text-gray-500">长期：{branch.long_term_impact}</p>
                    </div>
                  ))}
                  {whatIfRecommendation && (
                    <p className="text-xs text-emerald-400">建议：{whatIfRecommendation}</p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <CheckBadgeIcon className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-gray-200">伏笔回收清单</h3>
              </div>
              <label className="text-xs text-gray-500">登记新伏笔</label>
              <textarea
                value={foreshadowContent}
                onChange={(e) => setForeshadowContent(e.target.value)}
                placeholder="例如：主角腰间旧钥匙在月下发热"
                className="mt-1 w-full h-20 bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm text-gray-200"
              />
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={foreshadowPlantChapter}
                  onChange={(e) => setForeshadowPlantChapter(e.target.value)}
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm text-gray-200"
                  placeholder="埋设章节，如 第3章"
                />
                <button
                  onClick={handleRegisterForeshadowing}
                  disabled={isRegisteringForeshadowing}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs disabled:opacity-50"
                >
                  {isRegisteringForeshadowing ? '登记中...' : '登记伏笔'}
                </button>
                <button
                  onClick={loadForeshadowingChecklist}
                  disabled={isLoadingChecklist}
                  className="px-3 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs disabled:opacity-50"
                >
                  刷新清单
                </button>
              </div>

              <div className="mt-3 space-y-2 max-h-56 overflow-y-auto">
                {foreshadowingChecklist.length === 0 && (
                  <p className="text-xs text-gray-500">暂无待回收伏笔</p>
                )}
                {foreshadowingChecklist.map((item, index) => (
                  <div key={`${item.foreshadowing_id || 'item'}_${index}`} className="rounded-lg border border-gray-800 bg-gray-950/60 p-2">
                    <p className="text-sm text-gray-200">{item.content}</p>
                    <p className="text-xs text-gray-500 mt-1">埋设：{item.plant_chapter} | 回收：{item.final_reveal_chapter || '待定'}</p>
                    <p className="text-xs text-gray-500">步骤：{item.steps_count} | 状态：{item.status}</p>
                    {item.next_reveal_hint && (
                      <p className="text-xs text-emerald-400">下一步提示：{item.next_reveal_hint}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <p className="text-sm">加载中...</p>
            </div>
          ) : outline.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <BookOpenIcon className="w-16 h-16 mb-4" />
              <p className="text-lg mb-2">还没有大纲</p>
              <p className="text-sm mb-6">使用AI生成或手动创建大纲结构</p>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                {templates.map(template => (
                  <button
                    key={template.id}
                    onClick={() => {
                      setSelectedTemplate(template.id);
                      handleGenerateOutline();
                    }}
                    className={cn(
                      'p-4 rounded-xl border text-left transition-colors',
                      selectedTemplate === template.id
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                    )}
                  >
                    <p className="font-medium text-gray-200 text-sm">{template.name}</p>
                    <p className="text-xs text-gray-500 mt-1">{template.description}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto">
              <Reorder.Group
                axis="y"
                values={outline}
                onReorder={(next) => {
                  setOutline(next);
                  setOrderDirty(true);
                }}
              >
                {outline.map(node => renderNode(node))}
              </Reorder.Group>
            </div>
          )}
        </div>

        {/* 底部统计 */}
        {outline.length > 0 && (
          <div className="px-6 py-3 border-t border-gray-800 text-xs text-gray-500">
            <div className="flex items-center gap-6">
              <span>总章节: {totalChapterCount}</span>
              <span>预估总字数: {totalEstimatedWords.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showCoCreateModal && coCreateTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="w-full max-w-3xl rounded-2xl border border-gray-700 bg-gray-900 shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-200">章节共创：{coCreateTarget.title}</h3>
                <button
                  onClick={() => setShowCoCreateModal(false)}
                  className="px-2 py-1 text-xs rounded bg-gray-800 hover:bg-gray-700 text-gray-300"
                >
                  关闭
                </button>
              </div>

              <div className="h-80 overflow-y-auto p-4 space-y-3">
                {coCreateMessages.map((msg, index) => (
                  <div
                    key={`${msg.role}_${index}`}
                    className={cn(
                      'max-w-[88%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap',
                      msg.role === 'user'
                        ? 'ml-auto bg-indigo-600/25 text-indigo-100 border border-indigo-500/30'
                        : 'bg-gray-800 text-gray-200 border border-gray-700'
                    )}
                  >
                    {msg.content}
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-gray-800 flex items-end gap-2">
                <textarea
                  value={coCreateInput}
                  onChange={(e) => setCoCreateInput(e.target.value)}
                  placeholder="告诉 AI 你希望本章如何推进..."
                  className="flex-1 h-20 rounded-lg bg-gray-800 border border-gray-700 p-2 text-sm text-gray-200"
                />
                <button
                  onClick={handleSendCoCreate}
                  disabled={isCoCreating || !coCreateInput.trim()}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm disabled:opacity-50"
                >
                  {isCoCreating ? '生成中...' : '发送'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};