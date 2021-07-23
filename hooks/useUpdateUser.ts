import { useMutation, useQueryClient } from 'react-query';

import { useToken } from '../components/TokenContext';

export const useUpdateUser = (userId?: number) => {
  const token = useToken();
  const queryClient = useQueryClient();
  const queryKey = [`/api/users/${userId}`, token];

  return useMutation(queryKey, updateUser, {
    onSuccess: () => {
      queryClient.invalidateQueries([`/api/user`, token]);
    },
  });
};

const updateUser = async ({
  data,
  userId,
  token,
}: {
  data: { name: string; domain: string; callbackUrl: string };
  userId: number;
  token: string;
}): Promise<{ message: string; status: string }> => {
  return fetch(`/api/users/${userId}`, {
    method: 'put',
    body: JSON.stringify(data),
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
  }).then(r => r.json());
};
