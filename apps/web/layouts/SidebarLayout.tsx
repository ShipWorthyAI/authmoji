"use client";

import { Button } from "@shipworthy/ui/components/button";
import { Menu } from "lucide-react";
import { type ReactNode, useCallback, useState } from "react";

import { AccountIdContextProvider } from "@/components/AccountIdContext";
import { DesktopSidebar } from "@/components/Sidebar/Desktop";
import { MobileSidebar } from "@/components/Sidebar/Mobile";
import { TokenContextProvider } from "@/components/TokenContext";

const OPEN_SIDEBAR_CONTENT = (
  <>
    <span className="sr-only">Open sidebar</span>
    <Menu aria-hidden="true" />
  </>
);

export interface SidebarLayoutProps {
  children: ReactNode;
  accountId: string;
  token: string;
}

export function SidebarLayout({
  children,
  accountId,
  token,
}: SidebarLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);

  return (
    <TokenContextProvider token={token}>
      <AccountIdContextProvider accountId={accountId}>
        <div className="bg-muted/40 flex h-screen overflow-hidden">
          <DesktopSidebar />
          <MobileSidebar
            sidebarOpen={sidebarOpen}
            setSidebarOpen={setSidebarOpen}
          />

          <div className="flex w-0 flex-1 flex-col overflow-hidden">
            <div className="px-2 py-2 sm:pt-3 sm:pl-3 md:hidden">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={openSidebar}
              >
                {OPEN_SIDEBAR_CONTENT}
              </Button>
            </div>

            <main className="relative z-0 flex-1 overflow-y-auto focus:outline-none">
              <div className="py-6">{children}</div>
            </main>
          </div>
        </div>
      </AccountIdContextProvider>
    </TokenContextProvider>
  );
}
