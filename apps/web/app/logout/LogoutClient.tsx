"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Card } from "@/components/Card";
import { authClient } from "@/lib/auth-client";

export function LogoutClient() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const logout = async () => {
      try {
        await authClient.signOut();
      } catch {
        // Redirect to home even if the request fails
      } finally {
        queryClient.clear();
        if (active) {
          timeoutId = setTimeout(() => {
            router.replace("/");
          }, 1500);
        }
      }
    };

    void logout();

    return () => {
      active = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [queryClient, router]);

  return (
    <Card
      emoji="👋"
      title="Logging Out"
      subtitle=""
      emojiClassname="animate-bounce"
    >
      <p className="text-muted-foreground mt-8 w-72 text-center">
        See you again soon!
      </p>
    </Card>
  );
}
