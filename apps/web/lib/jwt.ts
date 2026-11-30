import { SignJWT } from "jose";

import type { Account } from "@/db/schema";

import { getAppUrl } from "./url";

const encoder = new TextEncoder();

export const signSequenceToken = async (
  account: Pick<Account, "id" | "secret">,
  sequence: { status: string; sequence_id: string; tel: string }
): Promise<string> => {
  return new SignJWT({
    status: sequence.status,
    sequence_id: sequence.sequence_id,
    tel: sequence.tel,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(getAppUrl())
    .setAudience(account.id)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(encoder.encode(account.secret));
};

export function getAPIKey(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (authorization && !authorization.startsWith("Bearer")) {
    return authorization;
  }

  return null;
}
