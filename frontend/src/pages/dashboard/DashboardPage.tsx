// frontend/src/pages/dashboard/DashboardPage.tsx

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

import {
  BookOpenIcon,
  PencilIcon,
  ChartBarIcon,
  FireIcon,
  PlusIcon,
  ArrowRightIcon,
  SparklesIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { projects, fetchProjects, getProjectStats } = useProjects();
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [isGeneratingDailyStory, setIsGeneratingDailyStory] = useState(false);
  const [dailyStory, setDailyStory] = useState('');
  const [dailyStorySaveStatus, setDailyStorySaveStatus] = useState<'idle' | 'saving' | 'saved_new' | 'saved_existing' | 'failed'>('idle');
  const [dailyStorySaveMessage, setDailyStorySaveMessage] = useState('');
  const [isContinuingWrite, setIsContinuingWrite] = useState(false);

  const buildDailyInspiration = () => {
    const now = new Date();
    const dayKey = Number(`${now.getFullYear()}${now.getMonth() + 1}${now.getDate()}`);

    const identities = ['失忆的死神', '退役的星舰领航员', '被流放的宫廷乐师', '不会说谎的骗子', '能看见未来三秒的人'];
    const places = ['24小时便利店', '停运地铁终点站', '海边旧灯塔', '雨夜长途巴士', '山城深夜书店'];
    const conflicts = ['必须在天亮前找回被偷走的名字', '每完成一次善意就会遗忘一段记忆', '有人正在伪造他的过去', '他救下的人可能是未来的凶手', '唯一的线索来自一封写给昨天的信'];

    const identity = identities[dayKey % identities.length];
    const place = places[(dayKey * 3) % places.length];
    const conflict = conflicts[(dayKey * 7) % conflicts.length];

    return `从“${identity}”与“${place}”的组合开始：主角${conflict}。`;
  };

  const dailyInspirationText = buildDailyInspiration();

  useEffect(() => {
    fetchProjects({ page_size: 5 });
  }, [fetchProjects]);

  const recentProjects = projects.slice(0, 5);
  const inProgressProjects = projects.filter(p => p.status === 'in_progress');

  const handleExpandDailyInspiration = async () => {
    if (isGeneratingDailyStory) return;

    setIsGeneratingDailyStory(true);
    setDailyStorySaveStatus('idle');
    setDailyStorySaveMessage('');
    try {
      const contextProject = inProgressProjects[0] || recentProjects[0];
      const contextProjectId = contextProject?.id || '';
      const contextProjectTitle = contextProject?.title || '当前项目';
      if (!contextProjectId) {
        throw new Error('暂无可用项目，请先创建一个项目后再展开灵感');
      }

      // 第一步：生成故事文本
      const response = await api.post('/inspiration/chat/message', {
        project_id: contextProjectId,
        message: `请基于以下每日灵感，直接生成一段 300-500 字、可继续扩写的小说开场：${dailyInspirationText}`,
        conversation_history: [],
      });

      const storyText =
        response.data?.reply
        || response.data?.content
        || response.data?.message
        || '';

      if (!storyText.trim()) {
        throw new Error('未返回可展示内容');
      }

      setDailyStory(storyText.trim());
      setDailyStorySaveStatus('saving');
      setDailyStorySaveMessage('正在自动创建项目并写入第1章...');

      // 第二步：自动创建新项目并写入新章节（保证不覆盖旧内容）
      try {
        const now = new Date();
        const dateLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const keywordMatch = dailyInspirationText.match(/“([^”]+)”/);
        const firstKeyword = keywordMatch?.[1] || '灵感';
        const projectTitle = `${firstKeyword}_扩写_${dateLabel}`;

        const projectResp = await api.post('/projects', {
          title: projectTitle,
          description: `由每日灵感自动生成：${dailyInspirationText}`,
          genre: '未分类',
          tags: ['今日灵感', '自动扩写'],
        });

        const targetProjectId = projectResp.data?.id || '';
        const targetProjectTitle = projectResp.data?.title || projectTitle;

        if (!targetProjectId) {
          throw new Error('创建新项目失败');
        }

        // 写入新章节（新项目从第1章开始）
        const saveResp = await api.post('/editor/chapter/save', {
          project_id: targetProjectId,
          title: `第1章 每日灵感扩写草稿`,
          content: storyText.trim(),
          chapter_number: 1,
          sort_order: 1,
          volume_number: 1,
          notes: dailyInspirationText,
        });
        const savedChapterId = saveResp.data?.chapter_id || '';
        if (savedChapterId) {
          localStorage.setItem(`storycraft:lastSavedChapter:${targetProjectId}`, savedChapterId);
        }

        toast.success(`已创建新项目《${targetProjectTitle}》并写入第1章`);
        setDailyStorySaveStatus('saved_new');
        setDailyStorySaveMessage('已自动创建新项目并写入第1章，不会覆盖任何已有内容。');
        navigate(`/projects/${targetProjectId}/write`, {
          state: { preferredChapterId: savedChapterId },
        });
      } catch (persistError: any) {
        try {
          const chaptersResp = await api.get(`/editor/project/${contextProjectId}/chapters`);
          const chapterList = Array.isArray(chaptersResp.data?.chapters) ? chaptersResp.data.chapters : [];
          const maxChapterNumber = chapterList.reduce((max: number, chapter: any) => {
            const current = Number(chapter?.chapter_number || 0);
            return Number.isFinite(current) ? Math.max(max, current) : max;
          }, 0);
          const nextChapterNumber = maxChapterNumber + 1;

          const saveResp = await api.post('/editor/chapter/save', {
            project_id: contextProjectId,
            title: `第${nextChapterNumber}章 每日灵感扩写草稿`,
            content: storyText.trim(),
            chapter_number: nextChapterNumber,
            sort_order: nextChapterNumber,
            volume_number: 1,
            notes: dailyInspirationText,
          });
          const savedChapterId = saveResp.data?.chapter_id || '';
          if (savedChapterId) {
            localStorage.setItem(`storycraft:lastSavedChapter:${contextProjectId}`, savedChapterId);
          }

          setDailyStorySaveStatus('saved_existing');
          setDailyStorySaveMessage(`新项目创建失败，已改为写入《${contextProjectTitle}》第${nextChapterNumber}章。`);
          toast.success(`新项目创建失败，已写入《${contextProjectTitle}》第${nextChapterNumber}章`);
          navigate(`/projects/${contextProjectId}/write`, {
            state: { preferredChapterId: savedChapterId },
          });
        } catch (fallbackError: any) {
          const detail = fallbackError?.response?.data?.detail;
          const messageText = detail?.message || detail || '故事已生成，但自动保存失败';
          const hintText = detail?.hint;
          setDailyStorySaveStatus('failed');
          setDailyStorySaveMessage(hintText ? `${messageText}（${hintText}）` : String(messageText));
          toast.error(hintText ? `${messageText}（${hintText}）` : String(messageText));
        }
      }
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || detail || '生成故事失败';
      const hintText = detail?.hint;
      setDailyStorySaveStatus('failed');
      setDailyStorySaveMessage(hintText ? `${messageText}（${hintText}）` : String(messageText));
      toast.error(hintText ? `${messageText}（${hintText}）` : String(messageText));
    } finally {
      setIsGeneratingDailyStory(false);
    }
  };

  const handleContinueWriting = async () => {
    if (!dailyStory.trim() || isContinuingWrite) return;

    setIsContinuingWrite(true);
    try {
      const now = new Date();
      const dateLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const keywordMatch = dailyInspirationText.match(/“([^”]+)”/);
      const firstKeyword = keywordMatch?.[1] || '灵感';
      const projectTitle = `${firstKeyword}_扩写_${dateLabel}`;

      let targetProjectId = '';
      let targetProjectTitle = '';
      let nextChapterNumber = 1;

      try {
        const projectResp = await api.post('/projects', {
          title: projectTitle,
          description: `由每日灵感自动生成：${dailyInspirationText}`,
          genre: '未分类',
          tags: ['今日灵感', '自动扩写'],
        });
        targetProjectId = projectResp.data?.id || '';
        targetProjectTitle = projectResp.data?.title || projectTitle;
      } catch {
        const fallbackProject = inProgressProjects[0] || recentProjects[0];
        if (!fallbackProject?.id) {
          throw new Error('创建新项目失败，且没有可回退的已有项目');
        }
        targetProjectId = fallbackProject.id;
        targetProjectTitle = fallbackProject.title;

        const chaptersResp = await api.get(`/editor/project/${targetProjectId}/chapters`);
        const chapterList = Array.isArray(chaptersResp.data?.chapters) ? chaptersResp.data.chapters : [];
        const maxChapterNumber = chapterList.reduce((max: number, chapter: any) => {
          const current = Number(chapter?.chapter_number || 0);
          return Number.isFinite(current) ? Math.max(max, current) : max;
        }, 0);
        nextChapterNumber = maxChapterNumber + 1;
      }

      await api.post('/editor/chapter/save', {
        project_id: targetProjectId,
        title: `第${nextChapterNumber}章 每日灵感扩写草稿`,
        content: dailyStory,
        chapter_number: nextChapterNumber,
        sort_order: nextChapterNumber,
        volume_number: 1,
        notes: dailyInspirationText,
      });

      toast.success(`已写入《${targetProjectTitle}》新章节`);
      navigate(`/projects/${targetProjectId}/write`);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || detail || error?.message || '写入扩写章节失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : String(messageText));
    } finally {
      setIsContinuingWrite(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 欢迎区域 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-900/50 to-blue-900/50 border border-purple-500/20 p-8"
      >
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-gray-200">
            欢迎回来，{user?.displayName || '创作者'}
          </h1>
          <p className="text-gray-400 mt-2 max-w-lg">
            准备好继续你的创作了吗？AI助手随时待命，帮你突破创作瓶颈。
          </p>
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => navigate('/projects')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors"
            >
              <BookOpenIcon className="w-5 h-5" />
              我的项目
            </button>
            <button
              onClick={() => navigate('/projects?create=true')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-medium transition-colors"
            >
              <PlusIcon className="w-5 h-5" />
              新建项目
            </button>
          </div>
        </div>
        
        {/* 装饰 */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/2 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
      </motion.div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '总项目', value: projects.length, icon: BookOpenIcon, color: 'text-blue-400', bg: 'bg-blue-500/10' },
          { label: '进行中', value: inProgressProjects.length, icon: PencilIcon, color: 'text-purple-400', bg: 'bg-purple-500/10' },
          { label: '总字数', value: projects.reduce((sum, p) => sum + p.totalWords, 0).toLocaleString(), icon: ChartBarIcon, color: 'text-green-400', bg: 'bg-green-500/10' },
          { label: '连续天数', value: '7', icon: FireIcon, color: 'text-orange-400', bg: 'bg-orange-500/10' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="rounded-xl bg-gray-800/50 border border-gray-700/50 p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-200 mt-1">{stat.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* 最近项目 */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-200">最近项目</h2>
          <button
            onClick={() => navigate('/projects')}
            className="flex items-center gap-1 text-sm text-purple-400 hover:text-purple-300"
          >
            查看全部
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="text-center py-12 rounded-xl bg-gray-800/30 border border-gray-700/30">
            <BookOpenIcon className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500">还没有项目，开始你的第一个故事吧</p>
            <button
              onClick={() => navigate('/projects?create=true')}
              className="mt-4 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm"
            >
              创建项目
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentProjects.map((project, i) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                whileHover={{ y: -2 }}
                onClick={() => navigate(`/projects/${project.id}/write`)}
                className="rounded-xl bg-gray-800/50 border border-gray-700/50 p-5 cursor-pointer hover:border-gray-600/50 transition-all"
              >
                <h3 className="font-semibold text-gray-200 truncate">{project.title}</h3>
                {project.description && (
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">{project.description}</p>
                )}
                <div className="flex items-center gap-3 mt-3 text-xs text-gray-600">
                  <span>{project.totalWords.toLocaleString()} 字</span>
                  <span>·</span>
                  <span>{project.totalChapters} 章</span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <ClockIcon className="w-3 h-3" />
                    {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true, locale: zhCN })}
                  </span>
                </div>
                {project.completionPercentage > 0 && (
                  <div className="mt-3 h-1 rounded-full bg-gray-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-500"
                      style={{ width: `${project.completionPercentage}%` }}
                    />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* 每日灵感 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="rounded-xl bg-gray-800/50 border border-gray-700/50 p-6"
      >
        <div className="flex items-center gap-2 mb-3">
          <SparklesIcon className="w-5 h-5 text-yellow-400" />
          <h2 className="text-lg font-semibold text-gray-200">每日灵感</h2>
        </div>
        <p className="text-gray-400">
          {dailyInspirationText}
        </p>
        <button
          onClick={handleExpandDailyInspiration}
          disabled={isGeneratingDailyStory}
          className="mt-3 text-sm text-purple-400 hover:text-purple-300 disabled:opacity-50"
        >
          {isGeneratingDailyStory ? '正在创建新项目并写入...' : '展开这个灵感 →'}
        </button>
        {dailyStory && (
          <div className="mt-4 p-4 rounded-lg bg-gray-900/60 border border-gray-700">
            <p className="text-xs text-gray-500 mb-2">灵感孵化师 · 今日故事片段</p>
            <p className="text-sm text-gray-200 whitespace-pre-wrap leading-7">{dailyStory}</p>
            <div className="mt-3 p-3 rounded border border-gray-700 bg-gray-900/70 space-y-2">
              <p className="text-xs text-gray-400">保存目标</p>
              <p className={`text-[11px] ${dailyStorySaveStatus === 'failed' ? 'text-amber-300' : 'text-gray-500'}`}>
                {
                  dailyStorySaveMessage
                  || (dailyStorySaveStatus === 'saving'
                    ? '正在自动创建项目并写入第1章...'
                    : '尚未开始保存')
                }
              </p>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                onClick={handleContinueWriting}
                disabled={isContinuingWrite}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs disabled:opacity-50"
              >
                {isContinuingWrite ? '创建中...' : '继续扩写（追加新章节）'}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};