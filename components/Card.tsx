import * as React from 'react';

export const Card = React.memo<{ emoji: string; title: string; subtitle?: string; children: React.ReactNode }>(
  ({ emoji, title, subtitle, children }) => {
    return (
      <div
        className="flex flex-col items-center p-16 bg-white shadow-md rounded-xl"
        style={{ maxWidth: 475, minWidth: 375 }}
      >
        <div
          className="flex items-center justify-center w-24 h-24 text-5xl rounded-full"
          style={{ background: '#EFF4F8' }}
        >
          {emoji}
        </div>

        <div className="mt-6 text-xl font-semibold text-center">{title}</div>
        {subtitle && <div className="w-full mt-2 text-center text-gray-400 sm:w-2/3 text-muted">{subtitle}</div>}

        {children}
      </div>
    );
  },
);
