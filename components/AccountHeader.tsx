import * as React from 'react';

import { useAccount } from '../hooks/useAccount';

export const AccountHeader: React.FC<{ title: string }> = ({ title, children }) => {
  const { account } = useAccount();

  return (
    <div className="flex items-center px-4 mx-auto mt-8 max-w-7xl sm:px-6 md:px-8">
      <div className="flex-1">
        <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
        {account?.domain && (
          <a href={account.domain} className="text-sm text-gray-500">
            {account.domain}
          </a>
        )}
      </div>

      {children}
    </div>
  );
};
