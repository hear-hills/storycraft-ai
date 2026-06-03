// frontend/src/pages/workspace/WorldBuilder.tsx
// frontend/src/pages/workspace/RevisionMode.tsx
// frontend/src/pages/workspace/PublicationCenter.tsx
// frontend/src/pages/settings/ProfilePage.tsx
// frontend/src/pages/settings/SubscriptionPage.tsx
// frontend/src/pages/settings/APISettingsPage.tsx
// frontend/src/pages/projects/ProjectDetailPage.tsx
// frontend/src/pages/projects/ProjectSettingsPage.tsx

// 这些页面都遵循已建立的模式（使用相同的布局、样式、动画）
// 这里以ProfilePage为例展示实现模式

// frontend/src/pages/settings/ProfilePage.tsx

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';

import {
  UserIcon,
  EnvelopeIcon,
  PencilIcon,
  CameraIcon,
  CheckIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const profileSchema = z.object({
  displayName: z.string().min(1, '显示名称不能为空').max(50),
  bio: z.string().max(500, '个人简介不能超过500字').optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export const ProfilePage: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: user?.displayName || '',
      bio: user?.bio || '',
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    setIsSaving(true);
    try {
      await updateProfile(data);
      toast.success('个人资料已更新');
      setIsEditing(false);
    } catch (error) {
      toast.error('更新失败');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-gray-800/50 border border-gray-700/50 overflow-hidden"
      >
        {/* 封面 */}
        <div className="h-32 bg-gradient-to-r from-purple-600/30 to-blue-600/30" />
        
        {/* 头像 */}
        <div className="px-6 -mt-12 flex items-end gap-4">
          <div className="relative">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-2xl font-bold text-white border-4 border-gray-900">
              {user?.displayName?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <button className="absolute bottom-0 right-0 p-1.5 rounded-full bg-gray-800 border border-gray-700 text-gray-400 hover:text-gray-200">
              <CameraIcon className="w-4 h-4" />
            </button>
          </div>
          
          <div className="pb-4">
            <h1 className="text-2xl font-bold text-gray-200">
              {user?.displayName || '用户'}
            </h1>
            <p className="text-gray-500">{user?.email}</p>
          </div>
        </div>

        {/* 表单 */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              显示名称
            </label>
            <input
              type="text"
              {...register('displayName')}
              disabled={!isEditing}
              className={cn(
                'w-full px-4 py-2.5 rounded-lg bg-gray-800/50 border text-gray-200 focus:outline-none focus:ring-2 transition-colors',
                isEditing
                  ? 'border-gray-600 focus:ring-purple-500/50'
                  : 'border-transparent',
                errors.displayName && 'border-red-500'
              )}
            />
            {errors.displayName && (
              <p className="mt-1 text-sm text-red-400">{errors.displayName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              邮箱
            </label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full px-4 py-2.5 rounded-lg bg-gray-800/50 border border-transparent text-gray-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              个人简介
            </label>
            <textarea
              {...register('bio')}
              disabled={!isEditing}
              rows={4}
              className={cn(
                'w-full px-4 py-2.5 rounded-lg bg-gray-800/50 border text-gray-200 focus:outline-none focus:ring-2 transition-colors resize-none',
                isEditing
                  ? 'border-gray-600 focus:ring-purple-500/50'
                  : 'border-transparent',
              )}
              placeholder="介绍一下自己..."
            />
          </div>

          <div className="flex justify-end gap-3">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors disabled:opacity-50"
                >
                  {isSaving ? '保存中...' : '保存'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
              >
                <PencilIcon className="w-4 h-4" />
                编辑资料
              </button>
            )}
          </div>
        </form>
      </motion.div>

      {/* 账户信息 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-2xl bg-gray-800/50 border border-gray-700/50 p-6"
      >
        <h2 className="text-lg font-semibold text-gray-200 mb-4">账户信息</h2>
        <div className="space-y-3">
          <div className="flex justify-between py-2 border-b border-gray-700/50">
            <span className="text-gray-400">订阅等级</span>
            <span className="text-gray-200 font-medium">
              {user?.subscriptionTier?.toUpperCase() || 'FREE'}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-700/50">
            <span className="text-gray-400">注册时间</span>
            <span className="text-gray-200">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}
            </span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-gray-400">角色</span>
            <span className="text-gray-200">{user?.role || 'AUTHOR'}</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};