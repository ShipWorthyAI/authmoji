import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAuthSession, getOwnerAccount } from "@/lib/auth";

import { SettingsClient } from "./SettingsClient";

export const metadata: Metadata = {
  title: "Settings | Authmoji",
};

export default async function SettingsPage() {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const account = await getOwnerAccount(session.payload.userId);
  if (!account) {
    redirect("/setup");
  }

  return <SettingsClient secret={account.secret} />;
}
