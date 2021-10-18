import { EmojiSequence } from '@prisma/client';
import { useQuery } from 'react-query';

import { fetchWithToken } from '../lib/fetchWithToken';

export function useSequences(accountId: string, token: string) {
  const isServer = typeof window === 'undefined';

  const { data, isError, isLoading } = useQuery<EmojiSequencesResponse>(
    [`/api/accounts/${accountId}/sequences`, token],
    fetchWithToken,
    {
      enabled: Boolean(!isServer && token && accountId),
      refetchInterval: 1000 * 30,
    },
  );

  return {
    emojiSequences: data || [],
    isError,
    isLoading,
  };
}

type EmojiSequencesResponse = Array<Pick<EmojiSequence, 'id' | 'tel' | 'attempts' | 'status' | 'updatedAt'>>;
