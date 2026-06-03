// frontend/src/components/agents/sub-components/GuardianAvatar.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface GuardianAvatarProps {
  guardian?: {
    name: string;
    element: string;
    emoji: string;
    color: string;
  };
  phase: string;
}

export const GuardianAvatar: React.FC<GuardianAvatarProps> = ({ guardian, phase }) => {
  const isThinking = ['analyzing', 'routing', 'guardian_thinking'].includes(phase);
  
  return (
    <motion.div
      className={cn(
        'flex-shrink-0 w-10 h-10 rounded-full',
        'flex items-center justify-center',
        'text-lg'
      )}
      style={{ backgroundColor: `${guardian?.color || '#8E44AD'}20` }}
      animate={isThinking ? {
        scale: [1, 1.1, 1],
        rotate: [0, 5, -5, 0],
      } : {}}
      transition={{
        duration: 2,
        repeat: isThinking ? Infinity : 0,
        ease: 'easeInOut',
      }}
    >
      {/* 思考动画 */}
      {isThinking && (
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ borderColor: guardian?.color }}
          animate={{
            borderWidth: [2, 3, 2],
            opacity: [0.5, 0.8, 0.5],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      )}
      
      <span className="relative z-10">
        {guardian?.emoji || '🐱'}
      </span>
    </motion.div>
  );
};

