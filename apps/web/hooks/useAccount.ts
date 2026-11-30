"use client";

import { useQuery } from "@tanstack/react-query";

import { useCurrentAccountId } from "@/components/AccountIdContext";
import { useToken } from "@/components/TokenContext";
import { fetchWithToken } from "@/lib/fetchWithToken";
import type { AccountSummary } from "@/types/sequences";

export type AccountResponse = AccountSummary;

export function useAccount() {
  const token = useToken();
  const currentAccountId = useCurrentAccountId();
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    AccountResponse,
    Error,
    AccountResponse,
    [string, string]
  >({
    queryKey: [`/api/accounts/${currentAccountId}`, token],
    queryFn: (ctx) => fetchWithToken<AccountResponse>(ctx),
    enabled: Boolean(!isServer && token && currentAccountId),
  });

  return {
    account: data,
    isLoading,
    isError,
  };
}
