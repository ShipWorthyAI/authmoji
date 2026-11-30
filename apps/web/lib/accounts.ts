import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { type Account, accounts, type Subscription } from "@/db/schema";
import type { AccountSummary } from "@/types/sequences";

export type AccountWithSubscription = Account & {
  subscription: Subscription | null;
};

export const getAccountBySecret = async (
  secret: string
): Promise<AccountWithSubscription | null> => {
  try {
    const account = await db.query.accounts.findFirst({
      where: { secret },
      with: { subscription: true },
    });

    return account ?? null;
  } catch (error) {
    console.error("getAccountBySecret", error);
    return null;
  }
};

export const getAccountById = async (
  id: string
): Promise<AccountWithSubscription | null> => {
  try {
    const account = await db.query.accounts.findFirst({
      where: { id },
      with: { subscription: true },
    });

    return account ?? null;
  } catch (error) {
    console.error("getAccountById", error);
    return null;
  }
};

export const getAccountByOwner = async (
  ownerId: number
): Promise<AccountWithSubscription | null> => {
  if (!ownerId) return null;

  try {
    const account = await db.query.accounts.findFirst({
      where: { ownerId },
      with: { subscription: true },
      orderBy: { name: "asc" },
    });

    return account ?? null;
  } catch (error) {
    console.error("getAccountByOwner", error);
    return null;
  }
};

export const getAccountsByOwner = async (
  ownerId: number
): Promise<AccountSummary[]> => {
  if (!ownerId) return [];

  try {
    return await db
      .select({
        id: accounts.id,
        name: accounts.name,
        domain: accounts.domain,
        callbackUrl: accounts.callbackUrl,
      })
      .from(accounts)
      .where(eq(accounts.ownerId, ownerId))
      .orderBy(asc(accounts.name));
  } catch (error) {
    console.error("getAccountsByOwner", error);
    return [];
  }
};

export function isAccountOverFreeLimit(
  account: AccountWithSubscription
): boolean {
  if (account.stripeCustomerId && account.subscription?.status !== "canceled") {
    return false;
  }

  const maxFreeSequences = Number(process.env.MAX_FREE_SEQUENCES);
  if (Number.isNaN(maxFreeSequences)) {
    return false;
  }

  return account.totalSequences >= maxFreeSequences;
}
