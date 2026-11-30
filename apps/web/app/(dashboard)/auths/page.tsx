import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAuthSession, getOwnerAccount } from "@/lib/auth";

import { AuthsClient } from "./AuthsClient";

export const metadata: Metadata = {
  title: "Auths | Authmoji",
};

export default async function AuthsPage() {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const account = await getOwnerAccount(session.payload.userId);
  if (!account) {
    redirect("/setup");
  }

  return <AuthsClient accountId={account.id} token={session.token} />;
}
