"use client";

import { useQuery } from "@tanstack/react-query";

import { useToken } from "@/components/TokenContext";
import { fetchWithToken } from "@/lib/fetchWithToken";
import type { UserProfile } from "@/types/sequences";

export type UserResponse = UserProfile;

export function useUser() {
  const token = useToken();

  const { data, isError, isLoading } = useQuery<
    UserResponse,
    Error,
    UserResponse,
    [string, string]
  >({
    queryKey: ["/api/user", token],
    queryFn: (ctx) => fetchWithToken<UserResponse>(ctx),
    enabled: Boolean(token),
  });

  return {
    user: data,
    isError,
    isLoading,
  };
}
