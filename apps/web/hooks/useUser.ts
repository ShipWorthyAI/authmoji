"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchWithToken } from "@/lib/fetchWithToken";
import type { UserProfile } from "@/types/sequences";

export type UserResponse = UserProfile;

export function useUser() {
  const { data, isError, isLoading } = useQuery<
    UserResponse,
    Error,
    UserResponse,
    readonly [string]
  >({
    queryKey: ["/api/user"] as const,
    queryFn: (ctx) => fetchWithToken<UserResponse>(ctx),
  });

  return {
    user: data,
    isError,
    isLoading,
  };
}
