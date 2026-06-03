import React from 'react';

interface GhostTextBlockProps {
  text: string;
  onAdopt: () => void;
  onDiscard: () => void;
}

export const GhostTextBlock: React.FC<GhostTextBlockProps> = ({ text, onAdopt, onDiscard }) => {
  return (
    <div className="absolute bottom-6 left-6 right-6 rounded-lg border border-purple-500/30 bg-gray-900/95 p-3 text-sm text-gray-300 shadow-lg">
      <p className="mb-3 whitespace-pre-wrap text-gray-400">{text}</p>
      <div className="flex items-center gap-2">
        <button
          onClick={onAdopt}
          className="px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs"
        >
          采纳
        </button>
        <button
          onClick={onDiscard}
          className="px-3 py-1.5 rounded bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs"
        >
          丢弃
        </button>
      </div>
    </div>
  );
};
