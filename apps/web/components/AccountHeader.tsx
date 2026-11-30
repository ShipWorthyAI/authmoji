"use client";

import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { memo, type ReactNode } from "react";

import { useAccount } from "@/hooks/useAccount";

const DOMAIN_SKELETON = <Skeleton className="h-4 w-40" />;

export interface AccountHeaderProps {
  title: string;
  children?: ReactNode;
}

function getDomainHref(domain: string): string {
  if (domain.startsWith("http://") || domain.startsWith("https://")) {
    return domain;
  }
  return `https://${domain}`;
}

export const AccountHeader = memo(function AccountHeader({
  title,
  children,
}: AccountHeaderProps) {
  const { account, isLoading } = useAccount();

  return (
    <div className="mx-auto mt-8 flex max-w-7xl items-center gap-4 px-4 sm:px-6 md:px-8">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold">{title}</h1>
        {isLoading ? (
          DOMAIN_SKELETON
        ) : account?.domain ? (
          <a
            href={getDomainHref(account.domain)}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground w-fit truncate text-sm hover:underline"
          >
            {account.domain}
          </a>
        ) : null}
      </div>

      {children}
    </div>
  );
});
