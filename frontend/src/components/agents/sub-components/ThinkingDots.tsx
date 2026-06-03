import React from 'react';
import { motion } from 'framer-motion';

interface ThinkingDotsProps {
  color?: string;
}

export const ThinkingDots: React.FC<ThinkingDotsProps> = ({ color = '#8E44AD' }) => {
  const dotVariants = {
    initial: { opacity: 0.3, y: 0 },
    animate: (i: number) => ({
      opacity: [0.3, 1, 0.3],
      y: [0, -4, 0],
      transition: {
        delay: i * 0.2,
        duration: 1.2,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    }),
  };

  return (
    <div className="flex items-center gap-1.5 py-3">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          custom={i}
          variants={dotVariants}
          initial="initial"
          animate="animate"
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      ))}
      <span className="ml-2 text-xs text-gray-400">
        正在思考...
      </span>
    </div>
  );
};