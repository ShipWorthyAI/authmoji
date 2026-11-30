import type { AuthmojiMethod } from "@authmoji/better-auth/client";
import type { Metadata } from "next";

import { VerifyAuthmojiClient } from "./VerifyAuthmojiClient";

export const metadata: Metadata = {
  title: "Verify Authmoji | Authmoji",
};

function parseMethods(raw: string | string[] | undefined): AuthmojiMethod[] {
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const methods = value
    .split(",")
    .map((item) => item.trim())
    .filter(
      (item): item is AuthmojiMethod => item === "totp" || item === "otp"
    );

  return methods.length > 0 ? methods : ["totp", "otp"];
}

export default async function VerifyAuthmojiPage({
  searchParams,
}: {
  searchParams: Promise<{ methods?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const methods = parseMethods(resolved.methods);

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 font-sans antialiased select-none">
      <VerifyAuthmojiClient availableMethods={methods} />
    </main>
  );
}
