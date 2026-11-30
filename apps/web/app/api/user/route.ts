import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { NOT_AUTHORIZED } from "@/lib/errors";
import { clearAuthCookie, verifyTokenHeader } from "@/lib/jwt";
import type { UserProfile } from "@/types/sequences";

function unauthorizedResponse() {
  const response = NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  clearAuthCookie(response);
  return response;
}

export async function GET(request: Request) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken || !decodedToken.userId) {
    return unauthorizedResponse();
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      emailVerified: users.emailVerified,
      tel: users.tel,
    })
    .from(users)
    .where(eq(users.id, decodedToken.userId))
    .limit(1);

  if (!user) {
    return unauthorizedResponse();
  }

  const profile: UserProfile = user;

  return NextResponse.json(profile, { status: 200 });
}
