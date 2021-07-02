import { User } from '@prisma/client';
import useSWR from 'swr';

import { useToken } from '../components/TokenContext';

const fetchWithToken = (url, token) => {
  return fetch(url, { headers: { authorization: `Bearer ${token}` } }).then(r => r.json());
};

export function useUser() {
  const token = useToken();
  const { data, error } = useSWR<Pick<User, 'id' | 'email' | 'emailVerified' | 'name'>>(
    ['/api/user', token],
    fetchWithToken,
  );

  return {
    user: data,
    isLoading: !error && !data,
    isError: error,
  };
}
