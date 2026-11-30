"use client";

import { Button } from "@shipworthy/ui/components/button";
import { Separator } from "@shipworthy/ui/components/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@shipworthy/ui/components/sheet";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { cn } from "@shipworthy/ui/lib/utils";
import {
  BookOpen,
  CreditCard,
  Home,
  LifeBuoy,
  Lightbulb,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useCallback } from "react";

import { AccountSelect } from "@/components/AccountSelect";
import { useUser } from "@/hooks/useUser";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "Auths", href: "/auths", icon: Users },
  { name: "Billing", href: "/billing", icon: CreditCard },
  { name: "Settings", href: "/settings", icon: Settings },
] as const;

const secondaryLinks = [
  {
    name: "Feedback",
    href: "mailto:feedback@authmoji.com",
    icon: Lightbulb,
    external: false,
  },
  {
    name: "Support",
    href: "mailto:support@authmoji.com",
    icon: LifeBuoy,
    external: false,
  },
  {
    name: "Documentation",
    href: "https://docs.authmoji.com",
    icon: BookOpen,
    external: true,
  },
] as const;

const SHEET_HEADER = (
  <SheetHeader className="sr-only">
    <SheetTitle>Navigation</SheetTitle>
    <SheetDescription>Authmoji dashboard navigation menu</SheetDescription>
  </SheetHeader>
);

const USER_INFO_SKELETON = (
  <div className="flex items-center gap-3 p-4">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <div className="flex flex-1 flex-col gap-1.5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-3 w-32" />
    </div>
  </div>
);

export interface MobileSidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (sidebarOpen: boolean) => void;
}

export const MobileSidebar = memo(function MobileSidebar({
  sidebarOpen,
  setSidebarOpen,
}: MobileSidebarProps) {
  const pathname = usePathname();
  const closeSidebar = useCallback(
    () => setSidebarOpen(false),
    [setSidebarOpen]
  );

  return (
    <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
      <SheetContent
        side="left"
        className="flex w-72 flex-col gap-0 p-0 md:hidden"
      >
        {SHEET_HEADER}

        <div className="flex flex-1 flex-col overflow-y-auto pt-5 pb-4">
          <div className="flex shrink-0 items-center px-4">
            <Link
              href="/dashboard"
              onClick={closeSidebar}
              className="flex items-center"
            >
              <Image
                src="/authmoji.png"
                alt="Authmoji"
                width={246}
                height={68}
                className="h-9 w-auto object-contain"
                priority
              />
            </Link>
          </div>

          <nav className="mt-5 flex flex-1 flex-col gap-1 px-2">
            <div className="mb-4">
              <AccountSelect />
            </div>

            {navigation.map((item) => {
              const isActive =
                pathname === item.href || pathname?.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={closeSidebar}
                  className={cn(
                    "group flex items-center gap-3 rounded-md px-3 py-2 text-base font-medium transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-5 shrink-0",
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                    aria-hidden="true"
                  />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-col gap-1 px-2 py-2">
            {secondaryLinks.map((item) => (
              <a
                key={item.name}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noreferrer" : undefined}
                onClick={closeSidebar}
                className="group text-muted-foreground hover:bg-accent/60 hover:text-foreground flex items-center gap-3 rounded-md px-3 py-2 text-base font-medium transition-colors"
              >
                <item.icon
                  className="text-muted-foreground group-hover:text-foreground size-5 shrink-0"
                  aria-hidden="true"
                />
                {item.name}
              </a>
            ))}
          </div>
        </div>

        <Separator />
        <div className="shrink-0">
          <UserInfo onNavigate={closeSidebar} />
        </div>
      </SheetContent>
    </Sheet>
  );
});

function UserInfo({ onNavigate }: { onNavigate: () => void }) {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return USER_INFO_SKELETON;
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex items-center gap-3 p-4 text-left">
      <span className="shrink-0 text-2xl leading-none" aria-hidden="true">
        😄
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-foreground truncate text-sm font-medium">
          {user.name || user.email}
        </p>
        {user.name ? (
          <p className="text-muted-foreground truncate text-xs">{user.email}</p>
        ) : null}
      </div>

      <Button variant="ghost" size="icon" asChild>
        <Link href="/logout" onClick={onNavigate} aria-label="Sign out">
          <LogOut aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
