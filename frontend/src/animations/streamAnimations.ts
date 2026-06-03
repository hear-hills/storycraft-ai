// frontend/src/animations/streamAnimations.ts

import { Variants } from 'framer-motion';

// 消息入场动画
export const messageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
    scale: 0.98,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      damping: 25,
      stiffness: 300,
    },
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.98,
    transition: {
      duration: 0.2,
    },
  },
};

// 打字机光标动画
export const cursorVariants: Variants = {
  blink: {
    opacity: [1, 0],
    transition: {
      duration: 0.8,
      repeat: Infinity,
      repeatType: 'reverse',
    },
  },
};

// 思考动画
export const thinkingVariants: Variants = {
  container: {
    animate: {
      transition: {
        staggerChildren: 0.2,
      },
    },
  },
  dot: {
    initial: { opacity: 0.3, y: 0 },
    animate: {
      opacity: [0.3, 1, 0.3],
      y: [0, -6, 0],
      transition: {
        duration: 1.2,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
  },
};

// 卡片入场动画
export const cardVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.95,
    y: 10,
    rotateX: 5,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    rotateX: 0,
    transition: {
      type: 'spring',
      damping: 20,
      stiffness: 250,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -10,
    transition: {
      duration: 0.15,
    },
  },
};

// 采纳动效
export const adoptAnimation = {
  initial: { borderColor: 'rgba(139, 92, 246, 0.3)' },
  animate: {
    borderColor: ['rgba(139, 92, 246, 0.3)', 'rgba(34, 197, 94, 0.8)', 'rgba(139, 92, 246, 0.3)'],
    transition: { duration: 0.6 },
  },
};

// 幽灵文本动效
export const ghostTextVariants: Variants = {
  initial: {
    opacity: 0,
    borderStyle: 'dashed',
  },
  animate: {
    opacity: 1,
    transition: { duration: 0.3 },
  },
  adopt: {
    borderStyle: 'solid',
    borderColor: 'rgba(34, 197, 94, 0.5)',
    transition: { duration: 0.3 },
  },
  discard: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: 0.2 },
  },
};