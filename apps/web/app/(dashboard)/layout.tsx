import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { SidebarLayout } from "@/layouts/SidebarLayout";
import { getAccountsByOwner } from "@/lib/accounts";
import { getAuthSession, getOwnerAccount, getOwnerUser } from "@/lib/auth";
import type { AccountSummary, UserProfile } from "@/types/sequences";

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
    getOwnerAccount(session.user.id),
    getAccountsByOwner(session.user.id),
    getOwnerUser(session.user.id),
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
    [`/api/accounts/${account.id}`],
    accountSummary
  );
  queryClient.setQueryData<AccountSummary[]>(
    ["/api/accounts"],
    userAccounts.length > 0 ? userAccounts : [accountSummary]
  );
  if (userProfile) {
    queryClient.setQueryData<UserProfile>(["/api/user"], userProfile);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SidebarLayout accountId={account.id}>{children}</SidebarLayout>
    </HydrationBoundary>
  );
}
