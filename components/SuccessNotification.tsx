'use client';

import { useEffect } from 'react';
import { CheckCircle, X } from 'lucide-react';

interface SuccessNotificationProps {
  message: string;
  onClose: () => void;
  type?: 'success' | 'error';
}

export default function SuccessNotification({ message, onClose, type = 'success' }: SuccessNotificationProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 5000); // Auto-close after 5 seconds

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div 
      className="fixed top-4 right-4 z-50"
      style={{
        animation: 'slide-in 0.3s ease-out'
      }}
    >
      <div
        className={`flex items-center space-x-3 px-6 py-4 rounded-lg shadow-xl min-w-[300px] max-w-md ${
          type === 'success'
            ? 'bg-green-50 border-2 border-green-200'
            : 'bg-red-50 border-2 border-red-200'
        }`}
      >
        {type === 'success' ? (
          <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
        ) : (
          <X className="w-6 h-6 text-red-600 flex-shrink-0" />
        )}
        <p
          className={`font-medium flex-1 ${
            type === 'success' ? 'text-green-800' : 'text-red-800'
          }`}
        >
          {message}
        </p>
        <button
          onClick={onClose}
          className={`ml-4 flex-shrink-0 ${
            type === 'success' ? 'text-green-600 hover:text-green-800' : 'text-red-600 hover:text-red-800'
          } transition-colors`}
          aria-label="Close notification"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

