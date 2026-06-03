import React from 'react';
import { BellIcon } from '@heroicons/react/24/outline';

export const NotificationBell: React.FC = () => {
  return (
    <button className="p-2 rounded-lg hover:bg-gray-800 text-gray-400" title="通知">
      <BellIcon className="w-5 h-5" />
    </button>
  );
};
