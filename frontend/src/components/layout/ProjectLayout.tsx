// frontend/src/components/layout/ProjectLayout.tsx
// 项目布局 - 支持移动端响应式

import React, { useState, useEffect } from 'react';
import { Outlet, useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useProjects } from '@/hooks/useProjects';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'react-hot-toast';

import {
  PencilIcon,
  HomeIcon,
  LightBulbIcon,
  ListBulletIcon,
  UserGroupIcon,
  GlobeAltIcon,
  RectangleGroupIcon,
  MagnifyingGlassIcon,
  ArrowUpTrayIcon,
  Cog6ToothIcon,
  ChevronLeftIcon,
  ShareIcon,
  EllipsisHorizontalIcon,
  PlayIcon,
  ClockIcon,
  ChartBarIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';

interface StageItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  path: string;
  description: string;
}

export const ProjectLayout: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentProject, fetchProject, isLoading } = useProjects();
  const { user } = useAuth();
  const [isStageMenuOpen, setIsStageMenuOpen] = useState(false);
  const [showProjectActions, setShowProjectActions] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // 检测移动端
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const stages: StageItem[] = [
    {
      id: 'inspiration',
      name: '灵感',
      icon: <LightBulbIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/inspiration`,
      description: '捕捉和孵化创意灵感',
    },
    {
      id: 'outline',
      name: '大纲',
      icon: <ListBulletIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/outline`,
      description: '规划故事结构',
    },
    {
      id: 'characters',
      name: '人物',
      icon: <UserGroupIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/characters`,
      description: '设计和管理角色',
    },
    {
      id: 'world',
      name: '世界',
      icon: <GlobeAltIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/world`,
      description: '构建世界观设定',
    },
    {
      id: 'overview',
      name: '全览',
      icon: <RectangleGroupIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/overview`,
      description: '时空、关系与事件总览',
    },
    {
      id: 'write',
      name: '写作',
      icon: <PencilIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/write`,
      description: '沉浸式写作',
    },
    {
      id: 'revision',
      name: '修订',
      icon: <MagnifyingGlassIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/revision`,
      description: '审查和打磨作品',
    },
    {
      id: 'publication',
      name: '完稿',
      icon: <ArrowUpTrayIcon className="w-5 h-5" />,
      path: `/projects/${projectId}/publication`,
      description: '导出和发布',
    },
  ];

  useEffect(() => {
    if (projectId) {
      fetchProject(projectId);
    }
  }, [projectId, fetchProject]);

  const currentStage = stages.find(stage =>
    location.pathname.includes(stage.path)
  );

  const isOwner = currentProject?.ownerId === user?.id;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
          <p className="text-gray-400">加载项目中...</p>
        </div>
      </div>
    );
  }

  if (!currentProject) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400 mb-4">项目不存在或无权访问</p>
          <button
            onClick={() => navigate('/projects')}
            className="text-purple-400 hover:text-purple-300"
          >
            返回项目列表
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {/* 项目顶部栏 */}
      <header className="sticky top-0 z-40 bg-gray-900/95 backdrop-blur-sm border-b border-gray-800">
        <div className="px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-12 sm:h-14">
            {/* 左侧：返回 + 项目信息 */}
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-gray-100 transition-colors flex-shrink-0"
              >
                <HomeIcon className="w-4 h-4" />
                {!isMobile && <span className="text-xs">主页</span>}
              </button>

              <button
                onClick={() => navigate('/projects')}
                className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-400 flex-shrink-0"
              >
                <ChevronLeftIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-semibold text-gray-200 truncate">
                  {currentProject.title}
                </h1>
                {/* 桌面端显示项目元信息 */}
                {!isMobile && (
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span>{currentProject.genre}</span>
                    <span>·</span>
                    <span>{currentProject.totalWords.toLocaleString()} 字</span>
                    <span>·</span>
                    <span>{currentProject.totalChapters} 章</span>
                    {currentProject.status && (
                      <>
                        <span>·</span>
                        <span className={cn(
                          'px-1.5 py-0.5 rounded-full text-xs',
                          currentProject.status === 'completed' ? 'bg-green-900/50 text-green-400' :
                          currentProject.status === 'in_progress' ? 'bg-blue-900/50 text-blue-400' :
                          'bg-gray-800 text-gray-400'
                        )}>
                          {currentProject.status === 'completed' ? '已完成' :
                           currentProject.status === 'in_progress' ? '写作中' :
                           currentProject.status === 'revision' ? '修订中' : '草稿'}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 右侧：操作按钮 */}
            <div className="flex items-center gap-1">
              {/* 移动端：继续写作按钮（小尺寸） */}
              {isMobile ? (
                <button
                  onClick={() => navigate(`/projects/${projectId}/write`)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors"
                >
                  <PlayIcon className="w-3.5 h-3.5" />
                  写作
                </button>
              ) : (
                <button
                  onClick={() => navigate(`/projects/${projectId}/write`)}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
                >
                  <PlayIcon className="w-4 h-4" />
                  继续写作
                </button>
              )}

              {isOwner && (
                <button
                  onClick={() => navigate(`/projects/${projectId}/settings`)}
                  className="p-1.5 sm:p-2 rounded-lg hover:bg-gray-800 text-gray-400"
                >
                  <Cog6ToothIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              )}

              <div className="relative">
                <button
                  onClick={() => setShowProjectActions(!showProjectActions)}
                  className="p-1.5 sm:p-2 rounded-lg hover:bg-gray-800 text-gray-400"
                >
                  <EllipsisHorizontalIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>

                <AnimatePresence>
                  {showProjectActions && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-48 rounded-lg bg-gray-800 border border-gray-700 shadow-xl py-1 z-50"
                    >
                      <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700">
                        <ShareIcon className="w-4 h-4" />
                        分享项目
                      </button>
                      <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700">
                        <ClockIcon className="w-4 h-4" />
                        版本历史
                      </button>
                      <button className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700">
                        <ChartBarIcon className="w-4 h-4" />
                        写作统计
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 阶段导航 - 桌面端：水平滚动；移动端：下拉选择 */}
      {isMobile ? (
        <nav className="bg-gray-900/50 border-b border-gray-800">
          <div className="px-3 py-2">
            <button
              onClick={() => setIsStageMenuOpen(!isStageMenuOpen)}
              className="flex items-center justify-between w-full px-3 py-2 rounded-lg bg-gray-800 text-sm text-gray-200"
            >
              <div className="flex items-center gap-2">
                {currentStage?.icon}
                <span>{currentStage?.name || '选择阶段'}</span>
              </div>
              <ChevronDownIcon className={cn(
                'w-4 h-4 transition-transform',
                isStageMenuOpen && 'rotate-180'
              )} />
            </button>
            <AnimatePresence>
              {isStageMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-1 rounded-lg bg-gray-800 border border-gray-700 overflow-hidden"
                >
                  {stages.map((stage) => (
                    <button
                      key={stage.id}
                      onClick={() => {
                        navigate(stage.path);
                        setIsStageMenuOpen(false);
                      }}
                      className={cn(
                        'flex items-center gap-3 w-full px-3 py-2.5 text-sm transition-colors',
                        location.pathname.includes(stage.path)
                          ? 'bg-purple-600/20 text-purple-400'
                          : 'text-gray-400 hover:text-gray-200 hover:bg-gray-700'
                      )}
                    >
                      {stage.icon}
                      <div className="text-left">
                        <div>{stage.name}</div>
                        <div className="text-[10px] text-gray-500">{stage.description}</div>
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>
      ) : (
        <nav className="bg-gray-900/50 border-b border-gray-800 overflow-x-auto">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-1 py-2">
              {stages.map((stage) => (
                <button
                  key={stage.id}
                  onClick={() => navigate(stage.path)}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                    location.pathname.includes(stage.path)
                      ? 'bg-purple-600/20 text-purple-400'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                  )}
                >
                  {stage.icon}
                  {stage.name}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      {/* 项目内容区 */}
      <div className="h-[calc(100vh-8rem)] sm:h-[calc(100vh-8.5rem)]">
        <Outlet context={{ projectId, project: currentProject }} />
      </div>
    </div>
  );
};
