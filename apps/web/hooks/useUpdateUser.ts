"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToken } from "@/components/TokenContext";

export type UpdateUserData = {
  name?: string;
  email?: string;
};

export type UpdateUserVariables = {
  data: UpdateUserData;
  userId: number;
  token: string;
};

export type UpdateUserResponse = {
  message: string;
  status: string;
  code?: string;
};

export const useUpdateUser = (userId?: number) => {
  const token = useToken();
  const queryClient = useQueryClient();
  const mutationKey = [`/api/users/${userId}`, token] as const;

  return useMutation({
    mutationKey,
    mutationFn: updateUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/user", token] });
    },
  });
};

const updateUser = async ({
  data,
  userId,
  token,
}: UpdateUserVariables): Promise<UpdateUserResponse> => {
  const res = await fetch(`/api/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(data),
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
  });

  const body = (await res.json()) as UpdateUserResponse;
  if (!res.ok) {
    throw new Error(body.message || "Failed to update user.");
  }

  return body;
};
