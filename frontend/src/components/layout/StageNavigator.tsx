// frontend/src/components/layout/StageNavigator.tsx

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  LightBulbIcon,
  ListBulletIcon,
  UserGroupIcon,
  GlobeAltIcon,
  PencilIcon,
  MagnifyingGlassIcon,
  ArrowUpTrayIcon,
} from '@heroicons/react/24/outline';

interface StageNavigatorProps {
  projectId: string;
  currentStage?: string;
}

const stages = [
  { id: 'inspiration', name: '灵感', icon: LightBulbIcon, color: 'from-amber-500 to-orange-500' },
  { id: 'outline',     name: '大纲', icon: ListBulletIcon, color: 'from-blue-500 to-cyan-500' },
  { id: 'characters',  name: '人物', icon: UserGroupIcon, color: 'from-pink-500 to-rose-500' },
  { id: 'world',       name: '世界', icon: GlobeAltIcon, color: 'from-green-500 to-emerald-500' },
  { id: 'write',       name: '写作', icon: PencilIcon, color: 'from-purple-500 to-violet-500' },
  { id: 'revision',    name: '修订', icon: MagnifyingGlassIcon, color: 'from-teal-500 to-cyan-500' },
  { id: 'publication', name: '完稿', icon: ArrowUpTrayIcon, color: 'from-indigo-500 to-blue-500' },
];

export const StageNavigator: React.FC<StageNavigatorProps> = ({ projectId, currentStage }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const getPath = (stageId: string) => `/projects/${projectId}/${stageId}`;
  const isActive = (stageId: string) => location.pathname.includes(`/${stageId}`);

  return (
    <nav className="flex items-center gap-1 overflow-x-auto py-2 px-4">
      {stages.map((stage, index) => {
        const Icon = stage.icon;
        const active = isActive(stage.id);

        return (
          <React.Fragment key={stage.id}>
            {index > 0 && (
              <div className="w-6 h-px bg-gray-700 flex-shrink-0" />
            )}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate(getPath(stage.id))}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex-shrink-0',
                active
                  ? 'bg-gradient-to-r text-white shadow-lg ' + stage.color
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
              )}
            >
              <Icon className="w-4 h-4" />
              {stage.name}
            </motion.button>
          </React.Fragment>
        );
      })}
    </nav>
  );
};
