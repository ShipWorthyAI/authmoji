import { Account } from '@prisma/client';
import { useQuery } from 'react-query';

import { useToken } from '../components/TokenContext';
import { fetchWithToken } from '../lib/fetchWithToken';

export function useAccounts() {
  const token = useToken();
  const isServer = typeof window === 'undefined';

  const { data, isError, isLoading } = useQuery<AccountsResponse>([`/api/accounts`, token], fetchWithToken, {
    enabled: Boolean(!isServer && token),
  });

  return {
    accounts: data || [],
    isError,
    isLoading,
  };
}

type AccountsResponse = Array<Pick<Account, 'id' | 'name' | 'domain' | 'callbackUrl'>>;
