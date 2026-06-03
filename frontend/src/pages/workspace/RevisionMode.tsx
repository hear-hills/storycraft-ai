// frontend/src/pages/workspace/RevisionMode.tsx

import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import {
  MagnifyingGlassIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  FunnelIcon,
  ChevronDownIcon,
  ClipboardDocumentIcon,
} from '@heroicons/react/24/outline';

interface LayoutContext {
  projectId: string;
  project: any;
}

type IssueLevel = 'error' | 'warning' | 'suggestion';

interface RevisionIssue {
  id: string;
  chapterId: string;
  chapterTitle: string;
  chapterIndex: number;
  level: IssueLevel;
  category: string;
  description: string;
  original: string;
  suggestion: string;
  isResolved: boolean;
}

const levelConfig: Record<IssueLevel, { label: string; icon: any; color: string; bg: string }> = {
  error: { label: '错误', icon: ExclamationTriangleIcon, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
  warning: { label: '警告', icon: ExclamationTriangleIcon, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
  suggestion: { label: '建议', icon: SparklesIcon, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
};

export const RevisionMode: React.FC = () => {
  const { projectId } = useOutletContext<LayoutContext>();
  const [issues, setIssues] = useState<RevisionIssue[]>([]);
  const [filterLevel, setFilterLevel] = useState<IssueLevel | 'all'>('all');
  const [selectedIssue, setSelectedIssue] = useState<RevisionIssue | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const loadIssues = async () => {
    if (!projectId) return;
    setIsAnalyzing(true);
    try {
      const response = await api.post(`/editor/project/${projectId}/revision/analyze`);
      const nextIssues: RevisionIssue[] = (response.data?.issues || []).map((item: any) => ({
        id: item.id,
        chapterId: item.chapter_id,
        chapterTitle: item.chapter_title,
        chapterIndex: item.chapter_index,
        level: item.level,
        category: item.category,
        description: item.description,
        original: item.original,
        suggestion: item.suggestion,
        isResolved: !!item.is_resolved,
      }));
      setIssues(nextIssues);
      setSelectedIssue(nextIssues[0] || null);
      toast.success(`修订分析完成：发现 ${nextIssues.length} 项`);
    } catch {
      toast.error('修订分析失败');
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    void loadIssues();
  }, [projectId]);

  const filteredIssues = issues.filter(issue => {
    if (filterLevel !== 'all' && issue.level !== filterLevel) return false;
    return true;
  });

  const resolvedCount = issues.filter(i => i.isResolved).length;
  const errorCount = issues.filter(i => i.level === 'error' && !i.isResolved).length;
  const warningCount = issues.filter(i => i.level === 'warning' && !i.isResolved).length;
  const suggestionCount = issues.filter(i => i.level === 'suggestion' && !i.isResolved).length;

  const toggleResolved = (id: string) => {
    setIssues(prev => prev.map(i => i.id === id ? { ...i, isResolved: !i.isResolved } : i));
  };

  const handleAnalyze = async () => {
    await loadIssues();
  };

  const handleApplySuggestion = async () => {
    if (!projectId || !selectedIssue) return;
    try {
      await api.post(`/editor/project/${projectId}/revision/apply`, {
        issue_id: selectedIssue.id,
        chapter_id: selectedIssue.chapterId,
        original: selectedIssue.original,
        suggestion: selectedIssue.suggestion,
      });
      toggleResolved(selectedIssue.id);
      toast.success('建议已应用到章节');
    } catch {
      toast.error('应用建议失败');
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── 左侧：问题列表 ──────────────── */}
      <div className="w-96 flex-shrink-0 border-r border-gray-800 bg-gray-900/60 flex flex-col">
        {/* 头部统计 */}
        <div className="p-4 border-b border-gray-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
              <MagnifyingGlassIcon className="w-4 h-4 text-gray-500" />
              修订检查
            </h2>
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-400 text-xs hover:bg-purple-600/30 transition-colors disabled:opacity-50"
            >
              <ArrowPathIcon className={cn('w-3.5 h-3.5', isAnalyzing && 'animate-spin')} />
              {isAnalyzing ? '分析中…' : '重新分析'}
            </button>
          </div>

          {/* 统计条 */}
          <div className="flex items-center gap-3 text-xs">
            <span className="text-red-400">{errorCount} 错误</span>
            <span className="text-amber-400">{warningCount} 警告</span>
            <span className="text-blue-400">{suggestionCount} 建议</span>
            <span className="text-green-500 ml-auto">{resolvedCount}/{issues.length} 已处理</span>
          </div>

          {/* 过滤 */}
          <div className="flex gap-1">
            {(['all', 'error', 'warning', 'suggestion'] as const).map(level => (
              <button
                key={level}
                onClick={() => setFilterLevel(level)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs transition-colors',
                  filterLevel === level ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
                )}
              >
                {level === 'all' ? '全部' : levelConfig[level].label}
              </button>
            ))}
          </div>
        </div>

        {/* 问题列表 */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredIssues.map(issue => {
            const config = levelConfig[issue.level];
            const Icon = config.icon;
            const isSelected = selectedIssue?.id === issue.id;

            return (
              <button
                key={issue.id}
                onClick={() => setSelectedIssue(issue)}
                className={cn(
                  'w-full text-left px-3 py-3 rounded-lg transition-colors',
                  isSelected ? 'bg-gray-800 border border-gray-700' : 'hover:bg-gray-800/50',
                  issue.isResolved && 'opacity-50'
                )}
              >
                <div className="flex items-start gap-2">
                  <Icon className={cn('w-4 h-4 mt-0.5 flex-shrink-0', config.color)} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-gray-500 mb-0.5">{issue.chapterTitle} · {issue.category}</div>
                    <div className={cn('text-sm text-gray-300 leading-snug', issue.isResolved && 'line-through')}>{issue.description}</div>
                  </div>
                  {issue.isResolved && (
                    <CheckCircleIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 右侧：详情 + 对比 ──────────────── */}
      <div className="flex-1 overflow-y-auto">
        {selectedIssue ? (
          <motion.div
            key={selectedIssue.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-8 max-w-3xl space-y-6"
          >
            {(() => {
              const config = levelConfig[selectedIssue.level];
              const Icon = config.icon;
              return (
                <>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border', config.bg)}>
                        <Icon className={cn('w-3.5 h-3.5', config.color)} />
                        <span className={config.color}>{config.label}</span>
                        <span className="text-gray-500">· {selectedIssue.category}</span>
                      </div>
                      <h2 className="text-lg font-bold text-gray-100">{selectedIssue.description}</h2>
                      <p className="text-xs text-gray-500">{selectedIssue.chapterTitle}</p>
                    </div>
                    <button
                      onClick={() => toggleResolved(selectedIssue.id)}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                        selectedIssue.isResolved
                          ? 'bg-green-500/15 text-green-400 hover:bg-green-500/25'
                          : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                      )}
                    >
                      <CheckCircleIcon className="w-4 h-4" />
                      {selectedIssue.isResolved ? '已处理' : '标记完成'}
                    </button>
                  </div>

                  {/* 对比视图 */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
                      <div className="text-xs text-red-400/70 font-medium mb-2">📌 原文</div>
                      <p className="text-sm text-gray-300 leading-relaxed">{selectedIssue.original}</p>
                    </div>
                    <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-4">
                      <div className="text-xs text-green-400/70 font-medium mb-2">✨ 建议</div>
                      <p className="text-sm text-gray-300 leading-relaxed">{selectedIssue.suggestion}</p>
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex gap-2">
                    <button
                      onClick={handleApplySuggestion}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600/20 text-green-400 text-sm hover:bg-green-600/30 transition-colors border border-green-500/20"
                    >
                      <CheckCircleIcon className="w-4 h-4" />
                      采纳建议
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 text-gray-400 text-sm hover:bg-gray-700 transition-colors">
                      <ClipboardDocumentIcon className="w-4 h-4" />
                      复制建议
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 text-gray-400 text-sm hover:bg-gray-700 transition-colors">
                      <SparklesIcon className="w-4 h-4" />
                      请 AI 重写
                    </button>
                  </div>
                </>
              );
            })()}
          </motion.div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-gray-600">
            <MagnifyingGlassIcon className="w-16 h-16 mb-4 text-gray-700" />
            <h3 className="text-lg font-medium text-gray-500 mb-1">修订模式</h3>
            <p className="text-sm">选择左侧问题查看详情与修改建议</p>
            <button
              onClick={handleAnalyze}
              className="mt-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600/20 text-purple-400 text-sm hover:bg-purple-600/30 transition-colors"
            >
              <SparklesIcon className="w-4 h-4" />
              开始 AI 分析
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
