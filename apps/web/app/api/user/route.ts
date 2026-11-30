import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getRequestSession } from "@/lib/auth";
import { NOT_AUTHORIZED } from "@/lib/errors";
import type { UserProfile } from "@/types/sequences";

export async function GET(request: Request) {
  const session = await getRequestSession(request);
  if (!session) {
    return NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      emailVerified: users.emailVerified,
      tel: users.tel,
      authmojiEnabled: users.authmojiEnabled,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!user) {
    return NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  }

  const profile: UserProfile = user;

  return NextResponse.json(profile, { status: 200 });
}
