import React from 'react';

interface ElementRadarProps {
  chapterContent?: string;
  compact?: boolean;
}

export const ElementRadar: React.FC<ElementRadarProps> = ({ chapterContent = '', compact = false }) => {
  const metrics = [
    { label: '人物', value: Math.min(100, Math.max(20, chapterContent.length % 100)) },
    { label: '情节', value: 72 },
    { label: '世界', value: 68 },
    { label: '主题', value: 64 },
    { label: '情感', value: 70 },
  ];

  return (
    <div className={compact ? 'space-y-1' : 'space-y-2'}>
      {metrics.map((item) => (
        <div key={item.label} className="flex items-center gap-2 text-xs text-gray-400">
          <span className="w-10 shrink-0">{item.label}</span>
          <div className="h-1.5 flex-1 rounded bg-gray-800 overflow-hidden">
            <div className="h-full rounded bg-gradient-to-r from-cyan-500 to-purple-500" style={{ width: `${item.value}%` }} />
          </div>
          <span className="w-8 text-right">{item.value}</span>
        </div>
      ))}
    </div>
  );
};
