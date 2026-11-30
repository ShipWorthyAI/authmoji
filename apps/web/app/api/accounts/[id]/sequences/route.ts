import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { accounts, emojiSequences } from "@/db/schema";
import { getRequestSession } from "@/lib/auth";
import { ACCOUNT_NOT_FOUND, NOT_AUTHORIZED } from "@/lib/errors";
import type { SequenceListItem } from "@/types/sequences";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getRequestSession(request);
  if (!session) {
    return NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  }

  const { id } = await context.params;
  const [account] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.id, id))
    .limit(1);

  if (!account || account.ownerId !== session.user.id) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, { status: 404 });
  }

  const rows = await db
    .select({
      id: emojiSequences.id,
      tel: emojiSequences.tel,
      attempts: emojiSequences.attempts,
      status: emojiSequences.status,
      updatedAt: emojiSequences.updatedAt,
    })
    .from(emojiSequences)
    .where(eq(emojiSequences.accountId, account.id))
    .orderBy(desc(emojiSequences.updatedAt));

  const payload: SequenceListItem[] = rows.map((row) => ({
    id: row.id,
    tel: row.tel,
    attempts: row.attempts,
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  }));

  return NextResponse.json(payload, { status: 200 });
}
