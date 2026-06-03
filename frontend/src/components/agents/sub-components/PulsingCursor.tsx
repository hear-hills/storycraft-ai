import React from 'react';
import { motion } from 'framer-motion';

interface PulsingCursorProps {
  color: string;
}

export const PulsingCursor: React.FC<PulsingCursorProps> = ({ color }) => {
  return (
    <motion.span
      className="inline-block w-0.5 h-5 ml-0.5 align-middle rounded-full"
      style={{ backgroundColor: color }}
      animate={{
        opacity: [1, 0, 1],
      }}
      transition={{
        duration: 0.8,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    />
  );
};

