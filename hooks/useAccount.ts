import { Account } from '@prisma/client';
import { useQuery } from 'react-query';

import { useCurrentAccountId } from '../components/AccountIdContext';
import { useToken } from '../components/TokenContext';
import { fetchWithToken } from '../lib/fetchWithToken';

export function useAccount() {
  const token = useToken();
  const currentAccountId = useCurrentAccountId();
  const isServer = typeof window === 'undefined';

  const { data, isError, isLoading } = useQuery<AccountResponse>(
    [`/api/accounts/${currentAccountId}`, token],
    fetchWithToken,
    {
      enabled: Boolean(!isServer && token),
    },
  );

  return {
    account: data,
    isLoading,
    isError,
  };
}

export type AccountResponse = Pick<Account, 'id' | 'name' | 'domain' | 'callbackUrl'>;
