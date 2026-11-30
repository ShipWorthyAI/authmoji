"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchWithToken } from "@/lib/fetchWithToken";
import type { InvoiceItem } from "@/types/sequences";

export type Invoice = InvoiceItem;

export function useInvoices(accountId: string) {
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    Invoice[],
    Error,
    Invoice[],
    readonly [string]
  >({
    queryKey: [`/api/accounts/${accountId}/invoices`] as const,
    queryFn: (ctx) => fetchWithToken<Invoice[]>(ctx),
    enabled: Boolean(!isServer && accountId),
  });

  return {
    invoices: data ?? [],
    isError,
    isLoading,
  };
}
