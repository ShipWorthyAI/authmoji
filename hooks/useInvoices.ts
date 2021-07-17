import useSWR from 'swr';

export function useInvoices(accountId: string, token: string) {
  const isServer = typeof window === 'undefined';

  const { data, error } = useSWR<Invoice[]>(
    !isServer && token && accountId ? ['/api/stripe/invoices', token, accountId] : null,
    () =>
      fetch(`/api/accounts/${accountId}/invoices`, {
        method: 'GET',
        headers: { authorization: `Bearer ${token}` },
      }).then(r => r.json()),
  );

  return {
    invoices: data || [],
    isLoading: !error && !data,
    isError: error,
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
