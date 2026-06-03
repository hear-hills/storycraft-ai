import React from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';

interface SearchCommandProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SearchCommand: React.FC<SearchCommandProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-auto mt-24 w-full max-w-2xl rounded-xl border border-gray-800 bg-gray-900 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-gray-200">快速搜索</h3>
          <button className="p-1 text-gray-500 hover:text-gray-300" onClick={onClose}>
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
        <input
          autoFocus
          placeholder="搜索项目、章节、人物..."
          className="w-full rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-gray-200 placeholder-gray-500 focus:outline-none"
        />
      </div>
    </div>
  );
};
