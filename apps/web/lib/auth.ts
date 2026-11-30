import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { users } from "@/db/schema";
import type { UserProfile } from "@/types/sequences";

import { getAccountByOwner } from "./accounts";
import { verifyTokenCookie } from "./jwt";

export const getAuthSession = cache(async () => verifyTokenCookie());

export const getOwnerAccount = cache(async (ownerId: number) =>
  getAccountByOwner(ownerId)
);

export const getOwnerUser = cache(
  async (userId: number): Promise<UserProfile | null> => {
    if (!userId) return null;

    try {
      const [user] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          emailVerified: users.emailVerified,
          tel: users.tel,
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
