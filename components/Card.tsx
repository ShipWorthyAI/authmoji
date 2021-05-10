import * as React from 'react';

export const Card: React.FC<{ emoji: string; title: string; subtitle?: string }> = ({
  emoji,
  title,
  subtitle,
  children,
}) => {
  return (
    <div
      className="rounded-xl shadow-md bg-white p-16 flex flex-col items-center"
      style={{ maxWidth: 475, minWidth: 375 }}
    >
      <div
        className="rounded-full h-24 w-24 flex items-center justify-center text-5xl"
        style={{ background: '#EFF4F8' }}
      >
        {emoji}
      </div>

      <div className="mt-6 font-semibold text-xl">{title}</div>
      {subtitle && <div className="mt-2 text-muted text-gray-400 text-center w-2/3">{subtitle}</div>}

      {children}
    </div>
  );
};
