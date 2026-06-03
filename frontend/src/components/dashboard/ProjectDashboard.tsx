// frontend/src/components/dashboard/ProjectDashboard.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { formatWordCount } from '@/lib/utils';
import type { Project } from '@/types';
import {
  DocumentTextIcon,
  UserGroupIcon,
  ClockIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';

interface ProjectDashboardProps {
  project: Project;
  className?: string;
}

export const ProjectDashboard: React.FC<ProjectDashboardProps> = ({
  project,
  className,
}) => {
  const stats = [
    {
      label: '总字数',
      value: formatWordCount(project.totalWords),
      icon: DocumentTextIcon,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: '章节数',
      value: project.totalChapters.toString(),
      icon: ChartBarIcon,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10',
    },
    {
      label: '角色数',
      value: project.totalCharacters.toString(),
      icon: UserGroupIcon,
      color: 'text-pink-400',
      bg: 'bg-pink-500/10',
    },
    {
      label: '上次写作',
      value: project.lastWrittenAt
        ? new Date(project.lastWrittenAt).toLocaleDateString('zh-CN')
        : '暂无',
      icon: ClockIcon,
      color: 'text-green-400',
      bg: 'bg-green-500/10',
    },
  ];

  return (
    <div className={cn('space-y-6', className)}>
      {/* 统计卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="rounded-xl border border-gray-800 bg-gray-900/60 p-4"
            >
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mb-3', stat.bg)}>
                <Icon className={cn('w-4 h-4', stat.color)} />
              </div>
              <div className="text-2xl font-bold text-gray-200">{stat.value}</div>
              <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
            </motion.div>
          );
        })}
      </div>

      {/* 进度条 */}
      <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-300">完成进度</span>
          <span className="text-sm text-purple-400">{project.completionPercentage}%</span>
        </div>
        <div className="h-2 rounded-full bg-gray-800 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${project.completionPercentage}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className="h-full rounded-full bg-gradient-to-r from-purple-600 to-blue-500"
          />
        </div>
      </div>
    </div>
  );
};
