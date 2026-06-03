// frontend/src/components/layout/UserMenu.tsx

import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

import {
  UserCircleIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  ArrowRightOnRectangleIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';

interface User {
  displayName?: string;
  avatarUrl?: string;
  email?: string;
  subscriptionTier?: string;
}

interface UserMenuProps {
  user: User | null;
  onLogout: () => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({ user, onLogout }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-800 transition-colors"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white text-sm font-medium">
          {user?.displayName?.charAt(0)?.toUpperCase() || 'U'}
        </div>
        <span className="hidden sm:block text-sm text-gray-300">
          {user?.displayName || '用户'}
        </span>
        <ChevronDownIcon className="hidden sm:block w-4 h-4 text-gray-500" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -5 }}
            className="absolute right-0 mt-2 w-56 rounded-xl bg-gray-800 border border-gray-700 shadow-xl overflow-hidden"
          >
            {/* 用户信息 */}
            <div className="px-4 py-3 border-b border-gray-700">
              <p className="font-medium text-gray-200">{user?.displayName}</p>
              <p className="text-sm text-gray-500">{user?.email}</p>
              {user?.subscriptionTier && (
                <span className={cn(
                  'inline-block mt-1 px-2 py-0.5 rounded-full text-xs',
                  user.subscriptionTier === 'premium' ? 'bg-yellow-500/20 text-yellow-400' :
                  user.subscriptionTier === 'pro' ? 'bg-purple-500/20 text-purple-400' :
                  'bg-gray-700 text-gray-400'
                )}>
                  {user.subscriptionTier.toUpperCase()}
                </span>
              )}
            </div>

            {/* 菜单项 */}
            <div className="py-1">
              <button
                onClick={() => { navigate('/profile'); setIsOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
              >
                <UserCircleIcon className="w-5 h-5" />
                个人资料
              </button>
              <button
                onClick={() => { navigate('/subscription'); setIsOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
              >
                <CreditCardIcon className="w-5 h-5" />
                订阅管理
              </button>
              <button
                onClick={() => { navigate('/api-settings'); setIsOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
              >
                <Cog6ToothIcon className="w-5 h-5" />
                API设置
              </button>
            </div>

            {/* 退出 */}
            <div className="border-t border-gray-700 py-1">
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <ArrowRightOnRectangleIcon className="w-5 h-5" />
                退出登录
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};