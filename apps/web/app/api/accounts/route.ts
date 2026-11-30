import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { accounts, users } from "@/db/schema";
import { getAccountsByOwner } from "@/lib/accounts";
import { isEmailValid } from "@/lib/email";
import {
  BAD_REQUEST,
  INTERNAL_ERROR,
  NOT_AUTHORIZED,
  SUCCESS,
} from "@/lib/errors";
import { clearAuthCookie, verifyTokenHeader } from "@/lib/jwt";

function unauthorizedResponse() {
  const response = NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  clearAuthCookie(response);
  return response;
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === "23505" || err.cause?.code === "23505";
}

export async function GET(request: Request) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    return unauthorizedResponse();
  }

  const userAccounts = await getAccountsByOwner(decodedToken.userId);
  return NextResponse.json(userAccounts, { status: 200 });
}

export async function POST(request: Request) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    return unauthorizedResponse();
  }

  let body: { email?: unknown; name?: unknown; domain?: unknown };
  try {
    body = (await request.json()) as {
      email?: unknown;
      name?: unknown;
      domain?: unknown;
    };
  } catch {
    return NextResponse.json(BAD_REQUEST, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const domain = typeof body.domain === "string" ? body.domain.trim() : "";

  if (!email) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Email is required." },
      { status: 400 }
    );
  }

  if (!isEmailValid(email)) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  if (!name) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Account name is required." },
      { status: 400 }
    );
  }

  if (!domain) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Website domain is required." },
      { status: 400 }
    );
  }

  let parsedHost: string;
  try {
    const normalized = domain.includes("://") ? domain : `https://${domain}`;
    parsedHost = new URL(normalized).host;
  } catch {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Website domain must be a valid hostname." },
      { status: 400 }
    );
  }

  if (!parsedHost) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Website domain is required." },
      { status: 400 }
    );
  }

  try {
    await db
      .update(users)
      .set({ email })
      .where(eq(users.id, decodedToken.userId));
  } catch (error) {
    console.error("Error updating user email when creating account", error);

    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { ...BAD_REQUEST, message: "This email has already been claimed." },
        { status: 400 }
      );
    }

    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }

  try {
    const [account] = await db
      .insert(accounts)
      .values({
        name,
        domain: parsedHost,
        ownerId: decodedToken.userId,
      })
      .returning();

    console.log("Successfully created an account", {
      user: decodedToken.userId,
      email,
      accountId: account?.id,
    });

    return NextResponse.json(SUCCESS, { status: 201 });
  } catch (error) {
    console.error("Error creating account", error);

    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { ...BAD_REQUEST, message: "This domain has already been claimed." },
        { status: 400 }
      );
    }

    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
