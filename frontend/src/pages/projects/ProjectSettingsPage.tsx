// frontend/src/pages/projects/ProjectSettingsPage.tsx

import React, { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useProjects } from '@/hooks/useProjects';
import { toast } from 'react-hot-toast';
import {
  Cog6ToothIcon,
  TrashIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  EyeSlashIcon,
  TagIcon,
} from '@heroicons/react/24/outline';

interface LayoutContext {
  projectId: string;
  project: any;
}

const genreOptions = ['玄幻', '科幻', '都市', '历史', '武侠', '悬疑', '言情', '恐怖', '奇幻', '军事', '其他'];
const visibilityOptions = [
  { value: 'private', label: '仅自己可见', icon: EyeSlashIcon, desc: '只有你可以看到此项目' },
  { value: 'shared', label: '指定共享', icon: EyeIcon, desc: '仅与特定协作者共享' },
  { value: 'public', label: '公开', icon: EyeIcon, desc: '所有人可以看到此项目' },
];

export const ProjectSettingsPage: React.FC = () => {
  const { projectId, project } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const { updateProject, deleteProject } = useProjects();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [visibility, setVisibility] = useState('private');
  const [tags, setTags] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');

  useEffect(() => {
    if (project) {
      setTitle(project.title || '');
      setSubtitle(project.subtitle || '');
      setDescription(project.description || '');
      setGenre(project.genre || '');
      setVisibility(project.visibility || 'private');
      setTags((project.tags || []).join(', '));
    }
  }, [project]);

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('项目标题不能为空');
      return;
    }
    setIsSaving(true);
    try {
      await updateProject(projectId, {
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        description: description.trim() || undefined,
        genre: genre || undefined,
        visibility,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      });
      toast.success('设置已保存');
    } catch (err) {
      toast.error('保存失败');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteInput !== project?.title) return;
    try {
      await deleteProject(projectId);
      toast.success('项目已删除');
      navigate('/projects');
    } catch (err) {
      toast.error('删除失败');
    }
  };

  if (!project) return null;

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-8 overflow-y-auto h-full">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
          <Cog6ToothIcon className="w-5 h-5 text-gray-500" />
          项目设置
        </h1>
        <p className="text-sm text-gray-500 mt-1">管理项目的基本信息和访问权限</p>
      </motion.div>

      {/* ── 基本信息 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-5"
      >
        <h2 className="text-sm font-semibold text-gray-300">基本信息</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">项目标题 *</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">副标题</label>
            <input
              type="text"
              value={subtitle}
              onChange={e => setSubtitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">简介</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors resize-none"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">类型</label>
            <select
              value={genre}
              onChange={e => setGenre(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors"
            >
              <option value="">选择类型</option>
              {genreOptions.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs text-gray-400 mb-1.5">
              <TagIcon className="w-3.5 h-3.5" />
              标签（逗号分隔）
            </label>
            <input
              type="text"
              value={tags}
              onChange={e => setTags(e.target.value)}
              placeholder="如：修真, 热血, 升级流"
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors"
            />
          </div>
        </div>
      </motion.div>

      {/* ── 可见性 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-gray-300">访问权限</h2>
        <div className="space-y-2">
          {visibilityOptions.map(opt => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                onClick={() => setVisibility(opt.value)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors border',
                  visibility === opt.value
                    ? 'border-purple-500/50 bg-purple-500/10'
                    : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                )}
              >
                <Icon className={cn('w-4 h-4', visibility === opt.value ? 'text-purple-400' : 'text-gray-500')} />
                <div>
                  <div className={cn('text-sm font-medium', visibility === opt.value ? 'text-purple-300' : 'text-gray-300')}>
                    {opt.label}
                  </div>
                  <div className="text-xs text-gray-500">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* ── 保存按钮 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20"
        >
          {isSaving ? '保存中...' : '保存设置'}
        </button>
      </motion.div>

      {/* ── 危险区域 ──────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="rounded-xl border border-red-500/20 bg-red-500/5 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-red-400 flex items-center gap-2">
          <ExclamationTriangleIcon className="w-4 h-4" />
          危险操作
        </h2>
        <p className="text-xs text-gray-500">删除项目后所有数据将永久丢失，此操作不可撤销。</p>

        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-500/30 text-red-400 text-sm hover:bg-red-500/10 transition-colors"
          >
            <TrashIcon className="w-4 h-4" />
            删除项目
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-red-400">
              请输入项目名 <span className="font-mono font-bold">"{project.title}"</span> 以确认删除
            </p>
            <input
              type="text"
              value={deleteInput}
              onChange={e => setDeleteInput(e.target.value)}
              placeholder="输入项目名确认"
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-red-500/30 text-gray-200 text-sm outline-none focus:border-red-500 transition-colors"
            />
            <div className="flex gap-2">
              <button
                onClick={handleDelete}
                disabled={deleteInput !== project.title}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium disabled:opacity-30 transition-colors"
              >
                确认删除
              </button>
              <button
                onClick={() => { setShowDeleteConfirm(false); setDeleteInput(''); }}
                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 text-sm transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
