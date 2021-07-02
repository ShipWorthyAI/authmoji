import * as React from 'react';

import { DesktopSidebar } from '../components/Sidebar/Desktop';
import { TokenContextProvider } from '../components/TokenContext';

export const SidebarLayout = ({ children, accounts, token }) => {
  return (
    <TokenContextProvider token={token}>
      <div className="flex h-screen overflow-hidden bg-gray-100">
        <DesktopSidebar accounts={accounts} />

        <main className="relative z-0 flex-1 focus:outline-none">
          <div className="h-full py-6 overflow-y-auto">{children}</div>
        </main>
      </div>
    </TokenContextProvider>
  );
};

export const getLayout = (page, layoutProps) => <SidebarLayout {...layoutProps}>{page}</SidebarLayout>;
