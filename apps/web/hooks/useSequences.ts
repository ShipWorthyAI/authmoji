"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchWithToken } from "@/lib/fetchWithToken";
import type { SequenceListItem } from "@/types/sequences";

export type EmojiSequencesResponse = SequenceListItem[];

export function useSequences(accountId: string, token: string) {
  const isServer = typeof window === "undefined";

  const { data, isError, isLoading } = useQuery<
    EmojiSequencesResponse,
    Error,
    EmojiSequencesResponse,
    [string, string]
  >({
    queryKey: [`/api/accounts/${accountId}/sequences`, token],
    queryFn: (ctx) => fetchWithToken<EmojiSequencesResponse>(ctx),
    enabled: Boolean(!isServer && token && accountId),
    refetchInterval: 1000 * 30,
  });

  return {
    emojiSequences: data ?? [],
    isError,
    isLoading,
  };
}
