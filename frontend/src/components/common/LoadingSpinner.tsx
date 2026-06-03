// frontend/src/components/common/LoadingSpinner.tsx

import React from 'react';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  text?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  className,
  text,
}) => {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <div className={cn('flex flex-col items-center justify-center gap-3', className)}>
      <div
        className={cn(
          sizes[size],
          'rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin'
        )}
      />
      {text && <p className="text-sm text-gray-400">{text}</p>}
    </div>
  );
};