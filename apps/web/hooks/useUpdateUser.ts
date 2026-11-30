"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

export type UpdateUserData = {
  name?: string;
  email?: string;
  tel?: string;
};

export type UpdateUserVariables = {
  data: UpdateUserData;
  userId: string;
};

export type UpdateUserResponse = {
  message: string;
  status: string;
  code?: string;
};

export const useUpdateUser = (userId?: string) => {
  const queryClient = useQueryClient();
  const mutationKey = [`/api/users/${userId}`] as const;

  return useMutation({
    mutationKey,
    mutationFn: updateUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
  });
};

const updateUser = async ({
  data,
  userId,
}: UpdateUserVariables): Promise<UpdateUserResponse> => {
  const res = await fetch(`/api/users/${userId}`, {
    method: "PUT",
    credentials: "same-origin",
    body: JSON.stringify(data),
    headers: {
      "content-type": "application/json",
    },
  });

  const body = (await res.json()) as UpdateUserResponse;
  if (!res.ok) {
    throw new Error(body.message || "Failed to update user.");
  }

  return body;
};
