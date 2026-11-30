"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  CreateSequenceParams,
  CreateSequenceResponse,
  GetSequenceParams,
  GetSequenceResponse,
  VerifySequenceParams,
  VerifySequenceResponse,
} from "@/types/sequences";

export function useGetSequence({ sequence_id }: GetSequenceParams) {
  const isServer = typeof window === "undefined";

  return useQuery<GetSequenceResponse, Error>({
    queryKey: ["sequences", sequence_id],
    queryFn: async () => {
      const res = await fetch(`/api/sequences/${sequence_id}`);
      const data = (await res.json()) as GetSequenceResponse & {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.message ?? "Failed to fetch sequence.");
      }
      return data;
    },
    enabled: Boolean(!isServer && sequence_id),
  });
}

const createSequence = async ({
  tel,
}: CreateSequenceParams): Promise<CreateSequenceResponse> => {
  const res = await fetch("/api/sequences", {
    method: "POST",
    body: JSON.stringify({ tel }),
    headers: {
      "content-type": "application/json",
    },
  });
  const data = (await res.json()) as CreateSequenceResponse & {
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message ?? "Failed to create sequence.");
  }

  return data;
};

export function useCreateSequence() {
  const queryClient = useQueryClient();

  return useMutation<CreateSequenceResponse, Error, CreateSequenceParams>({
    mutationFn: createSequence,
    onSuccess: (data) => {
      queryClient.setQueryData<GetSequenceResponse>(
        ["sequences", data.sequence_id],
        data
      );
    },
  });
}

const verifySequence = async ({
  sequence_id,
  emojis,
}: VerifySequenceParams): Promise<VerifySequenceResponse> => {
  const res = await fetch(`/api/sequences/${sequence_id}/verify`, {
    method: "PUT",
    body: JSON.stringify({ emojis }),
    headers: {
      "content-type": "application/json",
    },
  });
  const data = (await res.json()) as VerifySequenceResponse & {
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message ?? "Failed to verify sequence.");
  }

  return data;
};

export function useVerifySequence() {
  const queryClient = useQueryClient();

  return useMutation<VerifySequenceResponse, Error, VerifySequenceParams>({
    mutationFn: verifySequence,
    onError: (_err, { sequence_id }) => {
      const emojiSequence = queryClient.getQueryData<GetSequenceResponse>([
        "sequences",
        sequence_id,
      ]);
      if (!emojiSequence) {
        return;
      }

      queryClient.setQueryData<GetSequenceResponse>(
        ["sequences", sequence_id],
        {
          ...emojiSequence,
          attempts: emojiSequence.attempts + 1,
          attempts_remaining: Math.max(0, emojiSequence.attempts_remaining - 1),
        }
      );
    },
  });
}
