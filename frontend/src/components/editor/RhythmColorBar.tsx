import React from 'react';

interface RhythmColorBarProps {
  content: string;
}

export const RhythmColorBar: React.FC<RhythmColorBarProps> = ({ content }) => {
  const intensity = Math.min(100, Math.max(5, Math.floor(content.length / 120)));

  return (
    <div className="absolute top-0 left-0 h-1 w-full bg-gray-800/70 z-10">
      <div
        className="h-full bg-gradient-to-r from-cyan-500 via-amber-500 to-rose-500 transition-all"
        style={{ width: `${intensity}%` }}
      />
    </div>
  );
};
