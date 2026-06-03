import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const phaseConfig = {
  analyzing: { icon: '🔍', text: '分析意图中...' },
  routing: { icon: '🔄', text: '路由到守护者...' },
  guardian_thinking: { icon: '💭', text: '守护者思考中...' },
  streaming: { icon: '✍️', text: '生成回复中...' },
  generating_card: { icon: '🎨', text: '生成建议卡片...' },
  complete: { icon: '✅', text: '已完成' },
  error: { icon: '❌', text: '生成失败' },
};

export const StreamPhaseIndicator: React.FC<{
  phase: string;
  guardian?: { name: string; emoji: string };
}> = ({ phase, guardian }) => {
  const config = phaseConfig[phase as keyof typeof phaseConfig];
  
  if (phase === 'complete' || phase === 'idle') return null;
  
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        className="flex items-center gap-2 mb-2 text-xs text-gray-400"
      >
        <span>{config?.icon}</span>
        <span>{config?.text}</span>
        {guardian && (
          <span className="px-1.5 py-0.5 rounded-full bg-white/10">
            {guardian.emoji} {guardian.name}
          </span>
        )}
        
        {/* 进度条 */}
        {['analyzing', 'routing', 'guardian_thinking'].includes(phase) && (
          <motion.div
            className="h-0.5 bg-gradient-to-r from-transparent via-current to-transparent rounded-full flex-1 max-w-[100px]"
            animate={{
              x: ['-100%', '100%'],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
};