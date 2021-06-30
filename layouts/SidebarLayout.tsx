import * as React from 'react';

import { DesktopSidebar } from '../components/Sidebar/Desktop';

export const SidebarLayout = ({ children, accounts }) => {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      <DesktopSidebar accounts={accounts} />

      <main className="relative z-0 flex-1 overflow-y-auto focus:outline-none">
        <div className="py-6">{children}</div>
      </main>
    </div>
  );
};

export const getLayout = (page, layoutProps) => <SidebarLayout {...layoutProps}>{page}</SidebarLayout>;
