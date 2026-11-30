import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { cache } from "react";

import { db } from "@/db";
import { users } from "@/db/schema";
import type { UserProfile } from "@/types/sequences";

import { getAccountByOwner } from "./accounts";
import { auth } from "./better-auth";

export const getAuthSession = cache(async () =>
  auth.api.getSession({
    headers: await headers(),
  })
);

export async function getRequestSession(request: Request) {
  return auth.api.getSession({
    headers: request.headers,
  });
}

export const getOwnerAccount = cache(async (ownerId: string) =>
  getAccountByOwner(ownerId)
);

export const getOwnerUser = cache(
  async (userId: string): Promise<UserProfile | null> => {
    if (!userId) return null;

    try {
      const [user] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          emailVerified: users.emailVerified,
          tel: users.tel,
          authmojiEnabled: users.authmojiEnabled,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      return user ?? null;
    } catch (error) {
      console.error("getOwnerUser", error);
      return null;
    }
  }
);
