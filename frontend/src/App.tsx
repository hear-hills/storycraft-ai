// frontend/src/App.tsx

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ProjectProvider } from './contexts/ProjectContext';
import { WebSocketProvider } from './contexts/WebSocketContext';

// 布局
import { MainLayout } from './components/layout/MainLayout';
import { AuthLayout } from './components/layout/AuthLayout';
import { ProjectLayout } from './components/layout/ProjectLayout';

// 页面
import { WelcomePage } from './pages/welcome/WelcomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

import { DashboardPage } from './pages/dashboard/DashboardPage';
import { ProjectListPage } from './pages/projects/ProjectListPage';
import { ProjectDetailPage } from './pages/projects/ProjectDetailPage';
import { ProjectSettingsPage } from './pages/projects/ProjectSettingsPage';

import { WritingWorkspace } from './pages/workspace/WritingWorkspace';
import { InspirationBoard } from './pages/workspace/InspirationBoard';
import { OutlineEditor } from './pages/workspace/OutlineEditor';
import { CharacterWorkshop } from './pages/workspace/CharacterWorkshop';
import { WorldBuilder } from './pages/workspace/WorldBuilder';
import { OverviewPage } from './pages/workspace/OverviewPage';
import { RevisionMode } from './pages/workspace/RevisionMode';
import { PublicationCenter } from './pages/workspace/PublicationCenter';

import { ProfilePage } from './pages/settings/ProfilePage';
import { SubscriptionPage } from './pages/settings/SubscriptionPage';
import { APISettingsPage } from './pages/settings/APISettingsPage';
import { ActivationPage } from './pages/settings/ActivationPage';
import { useAuth } from '@/hooks/useAuth';

// 守卫
import { ProtectedRoute } from './components/auth/ProtectedRoute';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const RootRoute: React.FC = () => {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <WelcomePage />;
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="always">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <ProjectProvider>
              <WebSocketProvider>
                <Router>
                  <Routes>
                  {/* 认证路由 */}
                  <Route element={<AuthLayout />}>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                  </Route>

                  {/* 主应用路由 */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<MainLayout />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/projects" element={<ProjectListPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/subscription" element={<SubscriptionPage />} />
                      <Route path="/api-settings" element={<APISettingsPage />} />
                      <Route path="/activation" element={<ActivationPage />} />
                    </Route>

                    {/* 项目路由 */}
                    <Route path="/projects/:projectId" element={<ProjectLayout />}>
                      <Route index element={<ProjectDetailPage />} />
                      <Route path="settings" element={<ProjectSettingsPage />} />
                      <Route path="write" element={<WritingWorkspace />} />
                      <Route path="inspiration" element={<InspirationBoard />} />
                      <Route path="outline" element={<OutlineEditor />} />
                      <Route path="characters" element={<CharacterWorkshop />} />
                      <Route path="world" element={<WorldBuilder />} />
                      <Route path="overview" element={<OverviewPage />} />
                      <Route path="revision" element={<RevisionMode />} />
                      <Route path="publication" element={<PublicationCenter />} />
                    </Route>
                  </Route>

                  {/* 欢迎页（根路径） */}
                  <Route path="/" element={<RootRoute />} />

                  {/* 默认重定向 */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Router>
                <Toaster
                  position="top-right"
                  toastOptions={{
                    duration: 4000,
                    style: {
                      background: '#1f2937',
                      color: '#f3f4f6',
                      border: '1px solid #374151',
                    },
                  }}
                />
              </WebSocketProvider>
            </ProjectProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
};