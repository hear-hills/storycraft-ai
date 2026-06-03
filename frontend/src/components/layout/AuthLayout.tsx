// frontend/src/components/layout/AuthLayout.tsx

import React from 'react';
import { Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';

export const AuthLayout: React.FC = () => {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-0)', display: 'flex', flexDirection: 'column' }}>
      {/* 背景装饰 */}
      <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: '25%', left: '25%', width: 384, height: 384, background: 'rgba(25, 183, 165, 0.04)', borderRadius: '50%', filter: 'blur(80px)' }} />
        <div style={{ position: 'absolute', bottom: '25%', right: '25%', width: 384, height: 384, background: 'rgba(240, 179, 95, 0.04)', borderRadius: '50%', filter: 'blur(80px)' }} />
      </div>

      {/* 内容 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Outlet />
      </motion.div>

      {/* 底部 */}
      <footer style={{ position: 'relative', padding: '16px 0', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
        © 2024 故事工坊 · AI辅助创作平台
      </footer>
    </div>
  );
};
