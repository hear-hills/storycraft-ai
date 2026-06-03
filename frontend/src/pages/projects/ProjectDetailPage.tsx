// frontend/src/pages/projects/ProjectDetailPage.tsx

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { formatWordCount } from '@/lib/utils';
import { api } from '@/services/api';
import {
  DocumentTextIcon,
  UserGroupIcon,
  ClockIcon,
  ChartBarIcon,
  PencilIcon,
  LightBulbIcon,
  CalendarDaysIcon,
  ArrowTrendingUpIcon,
  BookOpenIcon,
} from '@heroicons/react/24/outline';

interface LayoutContext {
  projectId: string;
  project: any;
}

const stageLabels: Record<string, string> = {
  inspiration: '灵感',
  outline: '大纲',
  characters: '人物',
  world: '世界',
  write: '写作',
  revision: '修订',
  publication: '完稿',
};

export const ProjectDetailPage: React.FC = () => {
  const { projectId, project } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const [chapters, setChapters] = useState<any[]>([]);
  const [loadingChapters, setLoadingChapters] = useState(true);

  useEffect(() => {
    if (!projectId) return;
    setLoadingChapters(true);
    api.get(`/projects/${projectId}/chapters`)
      .then(res => setChapters(res.data?.items || res.data || []))
      .catch(() => setChapters([]))
      .finally(() => setLoadingChapters(false));
  }, [projectId]);

  if (!project) return null;

  const stats = [
    { label: '总字数', value: formatWordCount(project.totalWords), icon: DocumentTextIcon, color: 'text-blue-400', bg: 'bg-blue-500/10', gradient: 'from-blue-600/20 to-cyan-600/20' },
    { label: '章节数', value: project.totalChapters, icon: BookOpenIcon, color: 'text-purple-400', bg: 'bg-purple-500/10', gradient: 'from-purple-600/20 to-violet-600/20' },
    { label: '角色数', value: project.totalCharacters, icon: UserGroupIcon, color: 'text-pink-400', bg: 'bg-pink-500/10', gradient: 'from-pink-600/20 to-rose-600/20' },
    { label: '完成度', value: `${project.completionPercentage}%`, icon: ArrowTrendingUpIcon, color: 'text-green-400', bg: 'bg-green-500/10', gradient: 'from-green-600/20 to-emerald-600/20' },
  ];

  return (
    <div className="p-6 space-y-8 overflow-y-auto h-full">
      {/* ── 项目概览头部 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-gray-800 bg-gradient-to-br from-gray-900 via-gray-900 to-purple-900/20 p-6"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(147,51,234,0.08),transparent_50%)]" />
        <div className="relative z-10">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-gray-100">{project.title}</h1>
              {project.subtitle && (
                <p className="text-sm text-gray-400">{project.subtitle}</p>
              )}
              {project.description && (
                <p className="text-sm text-gray-500 leading-relaxed max-w-2xl">{project.description}</p>
              )}
              <div className="flex items-center gap-3 pt-2">
                {project.genre && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/15 text-purple-400 border border-purple-500/20">
                    {project.genre}
                  </span>
                )}
                <span className={cn(
                  'px-2.5 py-0.5 rounded-full text-xs font-medium',
                  project.status === 'completed' ? 'bg-green-500/15 text-green-400' :
                  project.status === 'in_progress' ? 'bg-blue-500/15 text-blue-400' :
                  'bg-gray-800 text-gray-400'
                )}>
                  {project.status === 'completed' ? '已完成' :
                   project.status === 'in_progress' ? '写作中' :
                   project.status === 'revision' ? '修订中' : '草稿'}
                </span>
                <span className="text-xs text-gray-600">
                  当前阶段: {stageLabels[project.currentStage] || project.currentStage}
                </span>
              </div>
            </div>
            <button
              onClick={() => navigate(`/projects/${projectId}/write`)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium transition-all shadow-lg shadow-purple-500/20"
            >
              <PencilIcon className="w-4 h-4" />
              继续写作
            </button>
          </div>

          {/* 进度条 */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>整体进度</span>
              <span className="text-purple-400 font-medium">{project.completionPercentage}%</span>
            </div>
            <div className="h-2 rounded-full bg-gray-800 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${project.completionPercentage}%` }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-purple-600 via-blue-500 to-cyan-400"
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── 统计卡片 ──────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08 }}
              className={cn(
                'rounded-xl border border-gray-800 p-4 bg-gradient-to-br',
                stat.gradient
              )}
            >
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center mb-3', stat.bg)}>
                <Icon className={cn('w-4.5 h-4.5', stat.color)} />
              </div>
              <div className="text-2xl font-bold text-gray-100">{stat.value}</div>
              <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
            </motion.div>
          );
        })}
      </div>

      {/* ── 标签 ──────────────────────── */}
      {project.tags && project.tags.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="flex flex-wrap gap-2"
        >
          {project.tags.map((tag: string, i: number) => (
            <span
              key={i}
              className="px-2.5 py-1 rounded-lg text-xs bg-gray-800/80 text-gray-400 border border-gray-700/50"
            >
              #{tag}
            </span>
          ))}
        </motion.div>
      )}

      {/* ── 章节列表 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <h2 className="text-base font-semibold text-gray-200 flex items-center gap-2">
            <BookOpenIcon className="w-5 h-5 text-gray-500" />
            章节列表
          </h2>
          <span className="text-xs text-gray-500">{chapters.length} 章</span>
        </div>

        {loadingChapters ? (
          <div className="px-5 py-12 text-center text-gray-600">
            <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin mx-auto mb-3" />
            加载中...
          </div>
        ) : chapters.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <DocumentTextIcon className="w-10 h-10 mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-500">暂无章节</p>
            <button
              onClick={() => navigate(`/projects/${projectId}/write`)}
              className="mt-3 text-sm text-purple-400 hover:text-purple-300"
            >
              前往写作 →
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-800/50">
            {chapters.map((ch: any, i: number) => (
              <button
                key={ch.id || i}
                onClick={() => navigate(`/projects/${projectId}/write`)}
                className="w-full flex items-center gap-4 px-5 py-3.5 hover:bg-gray-800/40 transition-colors text-left"
              >
                <span className="text-xs text-gray-600 font-mono w-8 text-right flex-shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-gray-200 truncate">{ch.title || `第 ${i + 1} 章`}</div>
                  {ch.synopsis && (
                    <div className="text-xs text-gray-500 truncate mt-0.5">{ch.synopsis}</div>
                  )}
                </div>
                <span className="text-xs text-gray-600 flex-shrink-0">
                  {(ch.word_count ?? ch.wordCount ?? 0).toLocaleString()} 字
                </span>
                <span className={cn(
                  'text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0',
                  ch.status === 'completed' ? 'bg-green-900/50 text-green-400' :
                  ch.status === 'writing' ? 'bg-blue-900/50 text-blue-400' :
                  'bg-gray-800 text-gray-500'
                )}>
                  {ch.status === 'completed' ? '完成' : ch.status === 'writing' ? '写作中' : '草稿'}
                </span>
              </button>
            ))}
          </div>
        )}
      </motion.div>

      {/* ── 时间信息 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="flex items-center gap-6 text-xs text-gray-600 pb-4"
      >
        <div className="flex items-center gap-1.5">
          <CalendarDaysIcon className="w-3.5 h-3.5" />
          创建于 {new Date(project.createdAt).toLocaleDateString('zh-CN')}
        </div>
        <div className="flex items-center gap-1.5">
          <ClockIcon className="w-3.5 h-3.5" />
          更新于 {new Date(project.updatedAt).toLocaleDateString('zh-CN')}
        </div>
        {project.lastWrittenAt && (
          <div className="flex items-center gap-1.5">
            <PencilIcon className="w-3.5 h-3.5" />
            最后写作 {new Date(project.lastWrittenAt).toLocaleDateString('zh-CN')}
          </div>
        )}
      </motion.div>
    </div>
  );
};
