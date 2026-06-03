// frontend/src/components/editor/ElementPerspective.tsx

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { CORE_GUARDIAN_ORDER, GUARDIANS, type GuardianElement } from '@/types';

interface ElementPerspectiveProps {
  activeElement?: GuardianElement;
  onElementChange?: (element: GuardianElement) => void;
  className?: string;
}

export const ElementPerspective: React.FC<ElementPerspectiveProps> = ({
  activeElement,
  onElementChange,
  className,
}) => {
  const [hoveredElement, setHoveredElement] = useState<GuardianElement | null>(null);

  const elements = CORE_GUARDIAN_ORDER.map((element) => GUARDIANS[element]);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wider px-1 mb-1">
        元素视角
      </div>
      <div className="flex flex-wrap gap-1.5">
        {elements.map((guardian) => {
          const isActive = activeElement === guardian.element;
          const isHovered = hoveredElement === guardian.element;

          return (
            <motion.button
              key={guardian.element}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
              onMouseEnter={() => setHoveredElement(guardian.element)}
              onMouseLeave={() => setHoveredElement(null)}
              onClick={() => onElementChange?.(guardian.element)}
              className={cn(
                'relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border',
                isActive
                  ? 'border-current shadow-lg shadow-current/20 text-white'
                  : 'border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200'
              )}
              style={isActive ? { borderColor: guardian.color, color: guardian.color, backgroundColor: `${guardian.color}18` } : undefined}
            >
              <span>{guardian.emoji}</span>
              <span>{guardian.name}</span>
            </motion.button>
          );
        })}
      </div>

      {/* 描述提示 */}
      <AnimatePresence>
        {hoveredElement && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-xs text-gray-500 px-1"
          >
            {GUARDIANS[hoveredElement].description}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
