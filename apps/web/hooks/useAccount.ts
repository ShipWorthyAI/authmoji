"use client";

import { useQuery } from "@tanstack/react-query";

import { useCurrentAccountId } from "@/components/AccountIdContext";
import { fetchWithToken } from "@/lib/fetchWithToken";
import type { AccountSummary } from "@/types/sequences";

export type AccountResponse = AccountSummary;

export function useAccount() {
  const currentAccountId = useCurrentAccountId();
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    AccountResponse,
    Error,
    AccountResponse,
    readonly [string]
  >({
    queryKey: [`/api/accounts/${currentAccountId}`] as const,
    queryFn: (ctx) => fetchWithToken<AccountResponse>(ctx),
    enabled: Boolean(!isServer && currentAccountId),
  });

  return {
    account: data,
    isLoading,
    isError,
  };
}
