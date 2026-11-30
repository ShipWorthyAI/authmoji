import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  type Account,
  accounts,
  type Subscription,
  subscriptions,
} from "@/db/schema";
import type { AccountSummary } from "@/types/sequences";

export type AccountWithSubscription = Account & {
  subscription: Subscription | null;
};

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["active", "trialing"]);

export function isActiveSubscription(
  subscription: Subscription | null | undefined
): subscription is Subscription {
  return Boolean(
    subscription && ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status)
  );
}

export async function getActiveSubscriptionForAccount(
  accountId: string
): Promise<Subscription | null> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.referenceId, accountId));

  return (
    rows.find((row) => ACTIVE_SUBSCRIPTION_STATUSES.has(row.status)) ?? null
  );
}

export const getAccountBySecret = async (
  secret: string
): Promise<AccountWithSubscription | null> => {
  try {
    const account = await db.query.accounts.findFirst({
      where: { secret },
    });

    if (!account) {
      return null;
    }

    const subscription = await getActiveSubscriptionForAccount(account.id);
    return { ...account, subscription };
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
    });

    if (!account) {
      return null;
    }

    const subscription = await getActiveSubscriptionForAccount(account.id);
    return { ...account, subscription };
  } catch (error) {
    console.error("getAccountById", error);
    return null;
  }
};

export const getAccountByOwner = async (
  ownerId: string
): Promise<AccountWithSubscription | null> => {
  if (!ownerId) return null;

  try {
    const account = await db.query.accounts.findFirst({
      where: { ownerId },
      orderBy: { name: "asc" },
    });

    if (!account) {
      return null;
    }

    const subscription = await getActiveSubscriptionForAccount(account.id);
    return { ...account, subscription };
  } catch (error) {
    console.error("getAccountByOwner", error);
    return null;
  }
};

export const getAccountsByOwner = async (
  ownerId: string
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
  if (isActiveSubscription(account.subscription)) {
    return false;
  }

  const maxFreeSequences = Number(process.env.MAX_FREE_SEQUENCES);
  if (Number.isNaN(maxFreeSequences)) {
    return false;
  }

  return account.totalSequences >= maxFreeSequences;
}
