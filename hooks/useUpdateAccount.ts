import { useMutation, useQueryClient } from 'react-query';

import { useCurrentAccountId } from '../components/AccountIdContext';
import { useToken } from '../components/TokenContext';

export const useUpdateAccount = () => {
  const token = useToken();
  const currentAccountId = useCurrentAccountId();
  const queryClient = useQueryClient();
  const queryKey = [`/api/accounts/${currentAccountId}`, token];

  return useMutation(queryKey, updateAccount, {
    onSuccess: () => {
      queryClient.invalidateQueries(queryKey);
      queryClient.invalidateQueries([`/api/accounts`, token]);
    },
  });
};

const updateAccount = async ({
  data,
  accountId,
  token,
}: {
  data: { name: string; domain: string; callbackUrl: string };
  accountId: string;
  token: string;
}): Promise<{ message: string; status: string }> => {
  return fetch(`/api/accounts/${accountId}`, {
    method: 'put',
    body: JSON.stringify(data),
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
  }).then(r => r.json());
};
