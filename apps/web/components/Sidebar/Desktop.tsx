"use client";

import { Button } from "@shipworthy/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@shipworthy/ui/components/dropdown-menu";
import { Separator } from "@shipworthy/ui/components/separator";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { cn } from "@shipworthy/ui/lib/utils";
import { ChevronRight, CreditCard, Home, Settings, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo } from "react";

import { AccountSelect } from "@/components/AccountSelect";
import { useUser } from "@/hooks/useUser";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "Auths", href: "/auths", icon: Users },
  { name: "Billing", href: "/billing", icon: CreditCard },
  { name: "Settings", href: "/settings", icon: Settings },
] as const;

const SIDEBAR_LOGO = (
  <div className="flex shrink-0 items-center px-4">
    <Link href="/dashboard" className="flex items-center">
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
);

const USER_MENU_SKELETON = (
  <div className="flex w-full items-center gap-3 p-4">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <div className="flex flex-1 flex-col gap-1.5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="h-3 w-32" />
    </div>
  </div>
);

const USER_MENU_DROPDOWN_CONTENT = (
  <DropdownMenuContent side="right" align="end" sideOffset={8} className="w-56">
    <DropdownMenuGroup>
      <DropdownMenuItem asChild>
        <Link href="/settings">Account settings</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <a href="mailto:feedback@authmoji.com">Feedback</a>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <a href="mailto:support@authmoji.com">Support</a>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <a href="https://docs.authmoji.com" target="_blank" rel="noreferrer">
          Documentation
        </a>
      </DropdownMenuItem>
    </DropdownMenuGroup>

    <DropdownMenuSeparator />

    <DropdownMenuGroup>
      <DropdownMenuItem asChild>
        <Link href="/logout">Sign out</Link>
      </DropdownMenuItem>
    </DropdownMenuGroup>
  </DropdownMenuContent>
);

export const DesktopSidebar = memo(function DesktopSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:shrink-0">
      <div className="flex w-64 flex-col">
        <div className="border-border bg-background flex h-0 flex-1 flex-col border-r">
          <div className="flex flex-1 flex-col overflow-y-auto pt-5 pb-4">
            {SIDEBAR_LOGO}

            <nav className="bg-background mt-5 flex flex-1 flex-col gap-1 px-2">
              <div className="mb-4">
                <AccountSelect />
              </div>

              {navigation.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname?.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-md px-4 py-2 text-sm font-medium transition-colors",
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
          </div>

          <Separator />
          <div className="flex shrink-0">
            <UserMenu />
          </div>
        </div>
      </div>
    </aside>
  );
});

function UserMenu() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return USER_MENU_SKELETON;
  }

  if (!user) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="group h-auto w-full justify-start gap-3 rounded-none p-4 text-left font-normal"
        >
          <span className="shrink-0 text-2xl leading-none" aria-hidden="true">
            😄
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-foreground truncate text-sm font-medium">
              {user.name || user.email}
            </span>
            {user.name ? (
              <span className="text-muted-foreground truncate text-xs">
                {user.email}
              </span>
            ) : null}
          </span>
          <ChevronRight
            className="text-muted-foreground group-hover:text-foreground shrink-0"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>

      {USER_MENU_DROPDOWN_CONTENT}
    </DropdownMenu>
  );
}
