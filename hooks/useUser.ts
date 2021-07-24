import { User } from '@prisma/client';
import { useQuery } from 'react-query';

import { useToken } from '../components/TokenContext';
import { fetchWithToken } from '../lib/fetchWithToken';

export function useUser() {
  const token = useToken();

  const { data, isError, isLoading } = useQuery<UserResponse>([`/api/user`, token], fetchWithToken, {
    enabled: Boolean(token),
  });

  return {
    user: data,
    isError,
    isLoading,
  };
}

type UserResponse = Pick<User, 'id' | 'email' | 'emailVerified' | 'name' | 'tel'>;
