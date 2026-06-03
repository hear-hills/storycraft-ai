// frontend/src/pages/projects/ProjectListPage.tsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

import {
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  Squares2X2Icon,
  ListBulletIcon,
  FolderIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  TrashIcon,
  DocumentDuplicateIcon,
  ArrowUpTrayIcon,
  ClockIcon,
  BookOpenIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';

import { CreateProjectModal } from '@/components/projects/CreateProjectModal';
import { DeleteConfirmDialog } from '@/components/common/DeleteConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';

type ViewMode = 'grid' | 'list';
type SortOption = 'updated_at' | 'created_at' | 'title' | 'total_words';

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'bg-gray-500/20 text-gray-400' },
  in_progress: { label: '写作中', color: 'bg-blue-500/20 text-blue-400' },
  revision: { label: '修订中', color: 'bg-yellow-500/20 text-yellow-400' },
  completed: { label: '已完成', color: 'bg-green-500/20 text-green-400' },
  published: { label: '已发布', color: 'bg-purple-500/20 text-purple-400' },
};

export const ProjectListPage: React.FC = () => {
  const navigate = useNavigate();
  const { projects, total, isLoading, error, fetchProjects, createProject, deleteProject } = useProjects();
  const { user } = useAuth();
  
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('updated_at');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    fetchProjects({
      search: searchQuery || undefined,
      status: statusFilter || undefined,
      sort_by: sortBy,
    });
  }, [fetchProjects, searchQuery, statusFilter, sortBy]);

  const handleCreateProject = async (data: { title: string; description?: string; genre?: string }) => {
    try {
      const project = await createProject(data);
      toast.success('项目创建成功！');
      setIsCreateModalOpen(false);
      navigate(`/projects/${project.id}/write`);
    } catch (error) {
      toast.error('创建项目失败');
    }
  };

  const handleDeleteProject = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProject(deleteTarget.id);
      toast.success('项目已删除');
      setDeleteTarget(null);
    } catch (error) {
      toast.error('删除项目失败');
    }
  };

  const filteredProjects = projects;

  return (
    <div className="space-y-6">
      {/* 页面头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-200">我的项目</h1>
          <p className="text-gray-400 mt-1">
            {total} 个项目 · {projects.filter(p => p.status === 'in_progress').length} 个进行中
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors"
        >
          <PlusIcon className="w-5 h-5" />
          新建项目
        </motion.button>
      </div>

      {/* 搜索和过滤栏 */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索项目..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
        >
          <option value="">所有状态</option>
          <option value="draft">草稿</option>
          <option value="in_progress">写作中</option>
          <option value="revision">修订中</option>
          <option value="completed">已完成</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="px-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
        >
          <option value="updated_at">最近更新</option>
          <option value="created_at">创建时间</option>
          <option value="title">标题</option>
          <option value="total_words">字数</option>
        </select>

        <div className="flex rounded-lg bg-gray-800 border border-gray-700 overflow-hidden">
          <button
            onClick={() => setViewMode('grid')}
            className={cn(
              'p-2.5 transition-colors',
              viewMode === 'grid' ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
            )}
          >
            <Squares2X2Icon className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              'p-2.5 transition-colors',
              viewMode === 'list' ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
            )}
          >
            <ListBulletIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 项目列表 */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-48 rounded-xl bg-gray-800/50 animate-pulse"
            />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={<FolderIcon className="w-16 h-16 text-gray-600" />}
          title={searchQuery ? '没有找到匹配的项目' : '还没有创建项目'}
          description={searchQuery ? '尝试调整搜索条件' : '点击"新建项目"开始你的创作之旅'}
          action={
            !searchQuery ? (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white"
              >
                <PlusIcon className="w-5 h-5" />
                新建项目
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -2 }}
                className="group relative rounded-xl bg-gray-800/50 border border-gray-700/50 hover:border-gray-600/50 overflow-hidden cursor-pointer transition-all"
                onClick={() => navigate(`/projects/${project.id}/write`)}
              >
                {/* 封面区域 */}
                <div className="h-32 bg-gradient-to-br from-purple-900/50 to-blue-900/50 relative">
                  {project.coverImageUrl ? (
                    <img
                      src={project.coverImageUrl}
                      alt={project.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <BookOpenIcon className="w-12 h-12 text-purple-400/30" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-xs',
                      STATUS_MAP[project.status]?.color || 'bg-gray-500/20 text-gray-400'
                    )}>
                      {STATUS_MAP[project.status]?.label || project.status}
                    </span>
                  </div>
                </div>

                {/* 项目信息 */}
                <div className="p-4">
                  <h3 className="font-semibold text-gray-200 truncate group-hover:text-purple-400 transition-colors">
                    {project.title}
                  </h3>
                  
                  {project.description && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                      {project.description}
                    </p>
                  )}

                  <div className="flex items-center gap-3 mt-3 text-xs text-gray-500">
                    <span>{project.totalWords.toLocaleString()} 字</span>
                    <span>·</span>
                    <span>{project.totalChapters} 章</span>
                    {project.genre && (
                      <>
                        <span>·</span>
                        <span>{project.genre}</span>
                      </>
                    )}
                  </div>

                  {/* 进度条 */}
                  {project.completionPercentage > 0 && (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>完成度</span>
                        <span>{Math.round(project.completionPercentage)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-700 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${project.completionPercentage}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-500"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 text-xs text-gray-600">
                    <span className="flex items-center gap-1">
                      <ClockIcon className="w-3 h-3" />
                      {project.lastWrittenAt
                        ? formatDistanceToNow(new Date(project.lastWrittenAt), { addSuffix: true, locale: zhCN })
                        : formatDistanceToNow(new Date(project.createdAt), { addSuffix: true, locale: zhCN })}
                    </span>
                  </div>
                </div>

                {/* 悬浮操作按钮 */}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget({ id: project.id, title: project.title });
                    }}
                    className="p-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="rounded-xl bg-gray-800/50 border border-gray-700/50 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">项目名称</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400 hidden md:table-cell">状态</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400 hidden md:table-cell">字数</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400 hidden lg:table-cell">章节</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400 hidden lg:table-cell">最近更新</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-400">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredProjects.map((project) => (
                <tr
                  key={project.id}
                  className="border-b border-gray-700/50 hover:bg-gray-800/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/projects/${project.id}/write`)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600/30 to-blue-600/30 flex items-center justify-center">
                        <BookOpenIcon className="w-4 h-4 text-purple-400" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-200">{project.title}</p>
                        {project.genre && (
                          <p className="text-xs text-gray-500">{project.genre}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-xs',
                      STATUS_MAP[project.status]?.color
                    )}>
                      {STATUS_MAP[project.status]?.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-400 hidden md:table-cell">
                    {project.totalWords.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-400 hidden lg:table-cell">
                    {project.totalChapters}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500 hidden lg:table-cell">
                    {formatDistanceToNow(new Date(project.lastWrittenAt || project.updatedAt), {
                      addSuffix: true,
                      locale: zhCN,
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/projects/${project.id}/write`);
                        }}
                        className="p-1.5 rounded-lg hover:bg-gray-700 text-gray-400 hover:text-gray-200"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({ id: project.id, title: project.title });
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-gray-400 hover:text-red-400"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 创建项目模态框 */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateProject}
      />

      {/* 删除确认对话框 */}
      <DeleteConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProject}
        title="删除项目"
        description={`确定要删除"${deleteTarget?.title}"吗？此操作可以撤销（软删除），但项目将不再显示在列表中。`}
      />
    </div>
  );
};