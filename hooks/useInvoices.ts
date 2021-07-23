import { useQuery } from 'react-query';

import { fetchWithToken } from '../lib/fetchWithToken';

export function useInvoices(accountId: string, token: string) {
  const isServer = typeof window === 'undefined';

  const { data, isError, isLoading } = useQuery<Invoice[]>(
    [`/api/accounts/${accountId}/invoices`, token],
    fetchWithToken,
    {
      enabled: Boolean(!isServer && token && accountId),
    },
  );

  return {
    invoices: data || [],
    isError,
    isLoading,
  };
}

export type Invoice = {
  id: string;
  amountDue: number;
  amountPaid: number;
  periodStart: number;
  periodEnd: number;
  status: string;
  hostedInvoiceUrl: string;

  quantity: number;
  description: string;
};
