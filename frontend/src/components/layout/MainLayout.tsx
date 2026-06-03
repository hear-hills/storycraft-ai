// frontend/src/components/layout/MainLayout.tsx
// 主布局 - 增强移动端体验（手势操作、底部导航）

import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchLicenseStatus, LicenseStatus } from '@/services/licenseApi';

// 图标
import {
  HomeIcon,
  FolderIcon,
  UserIcon,
  CreditCardIcon,
  KeyIcon,
  SunIcon,
  MoonIcon,
  Bars3Icon,
  XMarkIcon,
  ArrowRightOnRectangleIcon,
  SparklesIcon,
  PencilIcon,
  ShieldExclamationIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

// 子组件
import { UserMenu } from './UserMenu';
import { NotificationBell } from '../notifications/NotificationBell';
import { SearchCommand } from '../search/SearchCommand';

interface NavItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  mobileIcon?: React.ReactNode;
}

export const MainLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [touchStartY, setTouchStartY] = useState(0);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);

  // 获取授权状态
  useEffect(() => {
    fetchLicenseStatus()
      .then(setLicenseStatus)
      .catch(() => { /* 静默失败，不影响主功能 */ });
  }, [location.pathname]);

  // 检测移动端
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const navItems: NavItem[] = [
    { name: '仪表盘', path: '/dashboard', icon: <HomeIcon className="w-5 h-5" /> },
    { name: '项目', path: '/projects', icon: <FolderIcon className="w-5 h-5" /> },
    { name: '写作', path: '/write', icon: <PencilIcon className="w-5 h-5" /> },
    { name: '个人资料', path: '/profile', icon: <UserIcon className="w-5 h-5" /> },
    { name: '订阅', path: '/subscription', icon: <CreditCardIcon className="w-5 h-5" /> },
    { name: 'API设置', path: '/api-settings', icon: <KeyIcon className="w-5 h-5" /> },
  ];

  // 移动端底部导航项（精简）
  const mobileNavItems: NavItem[] = [
    { name: '首页', path: '/dashboard', icon: <HomeIcon className="w-5 h-5" /> },
    { name: '项目', path: '/projects', icon: <FolderIcon className="w-5 h-5" /> },
    { name: '写作', path: '/write', icon: <PencilIcon className="w-5 h-5" /> },
    { name: '我的', path: '/profile', icon: <UserIcon className="w-5 h-5" /> },
  ];

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  // 手势关闭菜单
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchStartY(e.touches[0].clientY);
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    const deltaY = e.changedTouches[0].clientY - touchStartY;
    if (deltaY > 80 && isMobileMenuOpen) {
      setIsMobileMenuOpen(false);
    }
  }, [touchStartY, isMobileMenuOpen]);

  return (
    <div className="min-h-screen bg-gray-950">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-50 bg-gray-900/95 backdrop-blur-sm border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16">
            {/* Logo */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* 移动端汉堡菜单 */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 rounded-lg hover:bg-gray-800 text-gray-400"
                aria-label="菜单"
              >
                {isMobileMenuOpen ? (
                  <XMarkIcon className="w-5 h-5" />
                ) : (
                  <Bars3Icon className="w-5 h-5" />
                )}
              </button>
              
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="flex items-center gap-2 cursor-pointer"
                onClick={() => navigate('/dashboard')}
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                  <SparklesIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <span className="text-base sm:text-lg font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent hidden sm:block">
                  故事工坊
                </span>
              </motion.div>

              {/* 桌面导航 */}
              <nav className="hidden lg:flex items-center gap-1 ml-8">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive(item.path)
                        ? 'bg-purple-600/20 text-purple-400'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    )}
                  >
                    {item.icon}
                    {item.name}
                  </button>
                ))}
              </nav>
            </div>

            {/* 右侧操作 */}
            <div className="flex items-center gap-1 sm:gap-2">
              {/* 搜索按钮 */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-400"
              >
                <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-800 border border-gray-700 text-xs text-gray-500">
                  <span>⌘</span>K
                </kbd>
                {/* 移动端搜索图标 */}
                <svg className="sm:hidden w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>

              {/* 通知（桌面端显示） */}
              {!isMobile && <NotificationBell />}

              {/* 主题切换 */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-400"
              >
                {theme === 'dark' ? (
                  <SunIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <MoonIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>

              {/* 用户菜单（桌面端显示） */}
              {!isMobile && <UserMenu user={user} onLogout={logout} />}
            </div>
          </div>
        </div>
      </header>

      {/* 授权状态 Banner */}
      {licenseStatus && !licenseStatus.is_activated && (
        <div className={cn(
          'w-full text-center text-sm py-2 px-4 flex items-center justify-center gap-2',
          licenseStatus.is_expired
            ? 'bg-red-900/80 text-red-200 border-b border-red-700'
            : 'bg-yellow-900/60 text-yellow-200 border-b border-yellow-700/50'
        )}>
          {licenseStatus.is_expired ? (
            <ShieldExclamationIcon className="w-4 h-4 flex-shrink-0" />
          ) : (
            <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
          )}
          <span>
            {licenseStatus.is_expired
              ? '试用期已结束，部分功能已被锁定。'
              : `试用版 — 剩余 ${licenseStatus.trial_days_left} 天。`}
          </span>
          <button
            onClick={() => navigate('/activation')}
            className={cn(
              'underline font-medium hover:opacity-80 transition-opacity',
              licenseStatus.is_expired ? 'text-red-100' : 'text-yellow-100'
            )}
          >
            立即激活
          </button>
        </div>
      )}

      {/* 移动端导航抽屉 */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            {/* 遮罩层 */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            />
            
            {/* 抽屉菜单 */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="fixed left-0 top-14 bottom-0 w-72 bg-gray-900 border-r border-gray-800 z-50 lg:hidden overflow-y-auto"
            >
              <nav className="px-3 py-4 space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => {
                      navigate(item.path);
                      setIsMobileMenuOpen(false);
                    }}
                    className={cn(
                      'flex items-center gap-3 w-full px-3 py-3 rounded-lg text-sm transition-colors',
                      isActive(item.path)
                        ? 'bg-purple-600/20 text-purple-400'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    )}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </button>
                ))}
              </nav>

              {/* 用户信息 */}
              <div className="border-t border-gray-800 px-3 py-4 mt-4">
                <div className="flex items-center gap-3 px-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-purple-600/30 flex items-center justify-center text-purple-400 font-medium">
                    {user?.username?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <p className="text-sm text-gray-200 font-medium">{user?.username || '用户'}</p>
                    <p className="text-xs text-gray-500">{user?.email || ''}</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    logout();
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-3 py-3 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <ArrowRightOnRectangleIcon className="w-5 h-5" />
                  退出登录
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* 主内容区 */}
      <main className={cn(
        'max-w-7xl mx-auto',
        isMobile ? 'px-3 py-4 pb-20' : 'px-4 sm:px-6 lg:px-8 py-8'
      )}>
        <Outlet />
      </main>

      {/* 移动端底部导航栏 */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900/95 backdrop-blur-sm border-t border-gray-800">
          <div className="flex items-center justify-around py-1">
            {mobileNavItems.map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg text-[10px] transition-colors',
                  isActive(item.path)
                    ? 'text-purple-400'
                    : 'text-gray-500 hover:text-gray-300'
                )}
              >
                {item.icon}
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* 搜索命令面板 */}
      <SearchCommand isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  );
};
