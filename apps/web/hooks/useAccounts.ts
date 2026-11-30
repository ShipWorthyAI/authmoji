"use client";

import { useQuery } from "@tanstack/react-query";

import { useToken } from "@/components/TokenContext";
import { fetchWithToken } from "@/lib/fetchWithToken";
import type { AccountSummary } from "@/types/sequences";

export type AccountsResponse = AccountSummary[];

export function useAccounts() {
  const token = useToken();
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    AccountsResponse,
    Error,
    AccountsResponse,
    [string, string]
  >({
    queryKey: ["/api/accounts", token],
    queryFn: (ctx) => fetchWithToken<AccountsResponse>(ctx),
    enabled: Boolean(!isServer && token),
  });

  return {
    accounts: data ?? [],
    isError,
    isLoading,
  };
}
