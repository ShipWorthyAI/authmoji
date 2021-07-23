import MenuIcon from '@heroicons/react/solid/MenuIcon';
import * as React from 'react';

import { AccountIdContextProvider } from '../components/AccountIdContext';
import { DesktopSidebar } from '../components/Sidebar/Desktop';
import { MobileSidebar } from '../components/Sidebar/Mobile';
import { TokenContextProvider } from '../components/TokenContext';

export const SidebarLayout = ({ children, accountId, token }) => {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <TokenContextProvider token={token}>
      <AccountIdContextProvider accountId={accountId}>
        <div className="flex h-screen overflow-hidden bg-gray-100">
          <DesktopSidebar />
          <MobileSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

          <div className="flex flex-col flex-1 w-0 overflow-hidden">
            <div className="px-1 py-2 md:hidden sm:pl-3 sm:pt-3">
              <button
                className="-ml-0.5 -mt-0.5 h-12 w-12 inline-flex items-center justify-center rounded-md text-gray-500 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500"
                onClick={() => setSidebarOpen(true)}
              >
                <span className="sr-only">Open sidebar</span>
                <MenuIcon className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>

            <main className="relative z-0 flex-1 overflow-y-auto focus:outline-none">
              <div className="py-6">{children}</div>
            </main>
          </div>
        </div>
      </AccountIdContextProvider>
    </TokenContextProvider>
  );
};

export const getLayout = (page, layoutProps) => <SidebarLayout {...layoutProps}>{page}</SidebarLayout>;
