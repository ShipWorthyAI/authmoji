import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAuthSession, getOwnerAccount } from "@/lib/auth";

import { DashboardClient } from "./DashboardClient";

export const metadata: Metadata = {
  title: "Dashboard | Authmoji",
};

export default async function DashboardPage() {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const account = await getOwnerAccount(session.payload.userId);
  if (!account) {
    redirect("/setup");
  }

  return (
    <DashboardClient
      accountId={account.id}
      token={session.token}
      secret={account.secret}
    />
  );
}
