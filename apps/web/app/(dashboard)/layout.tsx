import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { db } from "@/db";
import { users } from "@/db/schema";
import { SidebarLayout } from "@/layouts/SidebarLayout";
import { getAccountsByOwner } from "@/lib/accounts";
import { getAuthSession, getOwnerAccount } from "@/lib/auth";
import type { AccountSummary, UserProfile } from "@/types/sequences";

async function getUserProfile(userId: number): Promise<UserProfile | null> {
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
    console.error("getUserProfile", error);
    return null;
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const [account, userAccounts, userProfile] = await Promise.all([
    getOwnerAccount(session.payload.userId),
    getAccountsByOwner(session.payload.userId),
    getUserProfile(session.payload.userId),
  ]);

  if (!account) {
    redirect("/setup");
  }

  const accountSummary: AccountSummary = {
    id: account.id,
    name: account.name,
    domain: account.domain,
    callbackUrl: account.callbackUrl,
  };

  const queryClient = new QueryClient();
  queryClient.setQueryData<AccountSummary>(
    [`/api/accounts/${account.id}`, session.token],
    accountSummary
  );
  queryClient.setQueryData<AccountSummary[]>(
    ["/api/accounts", session.token],
    userAccounts.length > 0 ? userAccounts : [accountSummary]
  );
  if (userProfile) {
    queryClient.setQueryData<UserProfile>(
      ["/api/user", session.token],
      userProfile
    );
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SidebarLayout token={session.token} accountId={account.id}>
        {children}
      </SidebarLayout>
    </HydrationBoundary>
  );
}
