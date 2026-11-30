import { eq } from "drizzle-orm";
import { isValidPhoneNumber, parseDigits } from "libphonenumber-js/mobile";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getRequestSession } from "@/lib/auth";
import { isEmailValid } from "@/lib/email";
import {
  BAD_REQUEST,
  INTERNAL_ERROR,
  NOT_AUTHORIZED,
  SEQUENCE_NOT_FOUND,
  SUCCESS,
} from "@/lib/errors";

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === "23505" || err.cause?.code === "23505";
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getRequestSession(request);
  if (!session) {
    return NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  }

  const { id } = await context.params;
  if (session.user.id !== id) {
    return NextResponse.json(SEQUENCE_NOT_FOUND, { status: 404 });
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!user) {
    return NextResponse.json(SEQUENCE_NOT_FOUND, { status: 404 });
  }

  let body: { name?: unknown; email?: unknown; tel?: unknown };
  try {
    body = (await request.json()) as {
      name?: unknown;
      email?: unknown;
      tel?: unknown;
    };
  } catch {
    return NextResponse.json(BAD_REQUEST, { status: 400 });
  }

  const data: Partial<
    Pick<typeof users.$inferInsert, "name" | "email" | "tel">
  > = {};

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }

  if (typeof body.email === "string" && body.email.trim()) {
    const trimmedEmail = body.email.trim();
    if (!isEmailValid(trimmedEmail)) {
      return NextResponse.json(
        { ...BAD_REQUEST, message: "Please provide a valid email address." },
        { status: 400 }
      );
    }
    data.email = trimmedEmail;
  }

  if (typeof body.tel === "string") {
    const trimmedTel = body.tel.trim();
    if (!trimmedTel) {
      data.tel = null;
    } else {
      const digits = parseDigits(trimmedTel);
      if (!digits || !isValidPhoneNumber(`+${digits}`)) {
        return NextResponse.json(
          {
            ...BAD_REQUEST,
            message:
              "Please provide a valid mobile number including country code (e.g. +12015550123).",
          },
          { status: 400 }
        );
      }
      data.tel = digits;
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(SUCCESS, { status: 200 });
  }

  try {
    await db.update(users).set(data).where(eq(users.id, user.id));
    return NextResponse.json(SUCCESS, { status: 200 });
  } catch (error) {
    console.error("Error updating user", user.id, error);

    if (isUniqueViolation(error)) {
      return NextResponse.json(
        {
          ...BAD_REQUEST,
          message: "This email or phone number has already been claimed.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
