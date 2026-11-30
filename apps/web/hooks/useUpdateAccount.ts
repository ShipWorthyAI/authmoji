"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useCurrentAccountId } from "@/components/AccountIdContext";

export type UpdateAccountData = {
  name?: string;
  domain?: string;
  callbackUrl?: string;
};

export type UpdateAccountVariables = {
  data: UpdateAccountData;
  accountId: string;
};

export type UpdateAccountResponse = {
  message: string;
  status: string;
  code?: string;
};

export const useUpdateAccount = () => {
  const currentAccountId = useCurrentAccountId();
  const queryClient = useQueryClient();
  const queryKey = [`/api/accounts/${currentAccountId}`] as const;

  return useMutation({
    mutationKey: queryKey,
    mutationFn: updateAccount,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["/api/accounts"] }),
      ]);
    },
  });
};

const updateAccount = async ({
  data,
  accountId,
}: UpdateAccountVariables): Promise<UpdateAccountResponse> => {
  const res = await fetch(`/api/accounts/${accountId}`, {
    method: "PUT",
    credentials: "same-origin",
    body: JSON.stringify(data),
    headers: {
      "content-type": "application/json",
    },
  });

  const body = (await res.json()) as UpdateAccountResponse;
  if (!res.ok) {
    throw new Error(body.message || "Failed to update account.");
  }

  return body;
};
