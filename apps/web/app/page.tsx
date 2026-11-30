import { redirect } from "next/navigation";

import { getAuthSession } from "@/lib/auth";

import { HomeForm } from "./HomeForm";

export default async function HomePage() {
  const session = await getAuthSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 font-sans antialiased select-none">
      <HomeForm />
    </main>
  );
}
