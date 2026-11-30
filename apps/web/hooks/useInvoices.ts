"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchWithToken } from "@/lib/fetchWithToken";
import type { InvoiceItem } from "@/types/sequences";

export type Invoice = InvoiceItem;

export function useInvoices(accountId: string, token: string) {
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    Invoice[],
    Error,
    Invoice[],
    [string, string]
  >({
    queryKey: [`/api/accounts/${accountId}/invoices`, token],
    queryFn: (ctx) => fetchWithToken<Invoice[]>(ctx),
    enabled: Boolean(!isServer && token && accountId),
  });

  return {
    invoices: data ?? [],
    isError,
    isLoading,
  };
}
