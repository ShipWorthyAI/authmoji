"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useCurrentAccountId } from "@/components/AccountIdContext";
import { useToken } from "@/components/TokenContext";

export type UpdateAccountData = {
  name?: string;
  domain?: string;
  callbackUrl?: string;
};

export type UpdateAccountVariables = {
  data: UpdateAccountData;
  accountId: string;
  token: string;
};

export type UpdateAccountResponse = {
  message: string;
  status: string;
  code?: string;
};

export const useUpdateAccount = () => {
  const token = useToken();
  const currentAccountId = useCurrentAccountId();
  const queryClient = useQueryClient();
  const queryKey = [`/api/accounts/${currentAccountId}`, token] as const;

  return useMutation({
    mutationKey: queryKey,
    mutationFn: updateAccount,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["/api/accounts", token] }),
      ]);
    },
  });
};

const updateAccount = async ({
  data,
  accountId,
  token,
}: UpdateAccountVariables): Promise<UpdateAccountResponse> => {
  const res = await fetch(`/api/accounts/${accountId}`, {
    method: "PUT",
    body: JSON.stringify(data),
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
  });

  const body = (await res.json()) as UpdateAccountResponse;
  if (!res.ok) {
    throw new Error(body.message || "Failed to update account.");
  }

  return body;
};
