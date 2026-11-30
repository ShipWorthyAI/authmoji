"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchWithToken } from "@/lib/fetchWithToken";
import type { AccountSummary } from "@/types/sequences";

export type AccountsResponse = AccountSummary[];

export function useAccounts() {
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    AccountsResponse,
    Error,
    AccountsResponse,
    readonly [string]
  >({
    queryKey: ["/api/accounts"] as const,
    queryFn: (ctx) => fetchWithToken<AccountsResponse>(ctx),
    enabled: !isServer,
  });

  return {
    accounts: data ?? [],
    isError,
    isLoading,
  };
}
