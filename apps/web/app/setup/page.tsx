import { redirect } from "next/navigation";

import { getAuthSession, getOwnerAccount } from "@/lib/auth";

import { SetupForm } from "./SetupForm";

export default async function SetupPage() {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const account = await getOwnerAccount(session.user.id);
  if (account) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 font-sans antialiased select-none">
      <SetupForm defaultEmail={session.user.email} />
    </main>
  );
}
