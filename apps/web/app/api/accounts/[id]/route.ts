import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { accounts } from "@/db/schema";
import {
  ACCOUNT_NOT_FOUND,
  BAD_REQUEST,
  INTERNAL_ERROR,
  NOT_AUTHORIZED,
  SUCCESS,
} from "@/lib/errors";
import { clearAuthCookie, verifyTokenHeader } from "@/lib/jwt";
import type { AccountSummary } from "@/types/sequences";

function unauthorizedResponse() {
  const response = NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  clearAuthCookie(response);
  return response;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    return unauthorizedResponse();
  }

  const { id } = await context.params;
  const [account] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.id, id))
    .limit(1);

  if (!account || decodedToken.userId !== account.ownerId) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, { status: 404 });
  }

  const summary: AccountSummary = {
    id: account.id,
    name: account.name,
    domain: account.domain,
    callbackUrl: account.callbackUrl,
  };

  return NextResponse.json(summary, { status: 200 });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    return unauthorizedResponse();
  }

  const { id } = await context.params;
  const [account] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.id, id))
    .limit(1);

  if (!account || decodedToken.userId !== account.ownerId) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, { status: 404 });
  }

  let body: { name?: unknown; callbackUrl?: unknown };
  try {
    body = (await request.json()) as { name?: unknown; callbackUrl?: unknown };
  } catch {
    return NextResponse.json(BAD_REQUEST, { status: 400 });
  }

  const data: Partial<
    Pick<typeof accounts.$inferInsert, "name" | "callbackUrl">
  > = {};

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }

  if (typeof body.callbackUrl === "string" && body.callbackUrl.trim()) {
    try {
      data.callbackUrl = new URL(
        body.callbackUrl.trim(),
        "https://placeholder.invalid"
      ).pathname;
    } catch {
      return NextResponse.json(
        { ...BAD_REQUEST, message: "Callback URL must be a valid path." },
        { status: 400 }
      );
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(SUCCESS, { status: 200 });
  }

  try {
    await db.update(accounts).set(data).where(eq(accounts.id, account.id));
    return NextResponse.json(SUCCESS, { status: 200 });
  } catch (error) {
    console.error("Error updating account", account.id, error);
    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
